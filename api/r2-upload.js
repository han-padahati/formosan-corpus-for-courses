// Vercel Serverless Function for Cloudflare R2 upload
// 此檔案需要部署到 Vercel 的 api/ 資料夾
// 需要安裝：npm install @aws-sdk/client-s3

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { authMiddleware, checkUploadPassword } from './auth.js'

let s3Client = null

function getS3Client() {
  if (!s3Client) {
    // 在函數內部讀取環境變數（確保已載入）
    // 注意：在 server.js 中應該已經載入了 .env.local
    const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID
    const R2_ACCESS_KEY = process.env.R2_ACCESS_KEY
    const R2_SECRET_KEY = process.env.R2_SECRET_KEY
    const R2_BUCKET = process.env.R2_BUCKET
    
    // 檢查所有必要的環境變數
    const missing = []
    if (!R2_ACCOUNT_ID) missing.push('R2_ACCOUNT_ID')
    if (!R2_ACCESS_KEY) missing.push('R2_ACCESS_KEY')
    if (!R2_SECRET_KEY) missing.push('R2_SECRET_KEY')
    if (!R2_BUCKET) missing.push('R2_BUCKET')
    
    if (missing.length > 0) {
      // 提供更詳細的診斷資訊
      const envInfo = {
        NODE_ENV: process.env.NODE_ENV,
        cwd: process.cwd(),
        hasR2Vars: Object.keys(process.env).filter(k => k.startsWith('R2_')),
        allEnvKeys: Object.keys(process.env).filter(k => k.includes('R2') || k.includes('ENV')).slice(0, 10) // 只顯示前10個相關的
      }
      console.error('R2 環境變數診斷:', envInfo)
      throw new Error(`R2 configuration missing: 缺少以下環境變數 - ${missing.join(', ')}。\n\n請確認：\n1. .env.local 檔案存在於專案根目錄\n2. .env.local 中包含所有四個 R2 變數\n3. 已重新啟動開發伺服器（npm run dev:server）\n\n診斷資訊: ${JSON.stringify(envInfo, null, 2)}`)
    }

    // Cloudflare R2 使用 S3 兼容 API，需要特定配置
    s3Client = new S3Client({
      region: 'auto', // R2 使用 'auto' 作為 region
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY,
        secretAccessKey: R2_SECRET_KEY,
      },
      forcePathStyle: true, // R2 需要使用路徑風格，而不是虛擬主機風格
    })
  }
  return s3Client
}

export default async function handler(req, res) {
  // 身份驗證（上傳功能需要更嚴格的安全）
  // requireApiKey: true - 上傳功能強制要求 API Key（如果已設定）
  if (!authMiddleware(req, res, {
    requireApiKey: false, // 可以改為 true 以強制要求 API Key
    requireOrigin: true,
    allowDirectAccess: false
  })) {
    return // 已經發送錯誤回應
  }

  // 設定 CORS
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
  const origin = req.headers.origin
  const corsOrigin = allowedOrigins.length > 0 && allowedOrigins.includes(origin)
    ? origin
    : (allowedOrigins[0] || '*')
  
  res.setHeader('Access-Control-Allow-Origin', corsOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization, X-Upload-Password')
  res.setHeader('Access-Control-Allow-Credentials', 'true')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST', 'OPTIONS'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // 上傳音檔需要上傳密碼
  if (!(await checkUploadPassword(req, res))) return

  try {
    const { fileName, fileContent } = req.body

    if (!fileName || !fileContent) {
      return res.status(400).json({ error: 'Missing fileName or fileContent' })
    }

    // 讀取 R2_BUCKET（在 handler 中讀取，確保環境變數已載入）
    const R2_BUCKET = process.env.R2_BUCKET
    if (!R2_BUCKET) {
      return res.status(500).json({ 
        error: 'R2_BUCKET environment variable is not set',
        details: {
          requiredEnvVars: ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET'],
          instructions: '請在 .env.local（本地開發）或 Vercel Dashboard（部署環境）中設定 R2_BUCKET'
        }
      })
    }

    // 將 base64 轉換為 Buffer
    const fileBuffer = Buffer.from(fileContent, 'base64')

    // 上傳到 R2
    const client = getS3Client()
    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: `${fileName}`,
      Body: fileBuffer,
      ContentType: 'audio/wav',
    })

    await client.send(command)

    res.json({ 
      success: true,
      message: `File ${fileName} uploaded successfully`
    })
  } catch (error) {
    console.error('R2 upload error:', error)
    
    // 提供更詳細的錯誤訊息
    let errorMessage = error.message || 'Failed to upload file'
    let errorDetails = null
    
    if (errorMessage.includes('R2 configuration missing')) {
      errorDetails = {
        requiredEnvVars: ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET'],
        instructions: '請在環境變數中設定這些值。本地開發請設定在 .env.local，Vercel 部署請在 Dashboard 中設定。'
      }
    } else if (errorMessage.includes('EPROTO') || errorMessage.includes('SSL') || errorMessage.includes('TLS')) {
      // SSL/TLS 錯誤的診斷資訊
      const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID
      errorDetails = {
        errorType: 'SSL/TLS Handshake Failure',
        possibleCauses: [
          'R2_ACCOUNT_ID 格式不正確（應該只是 Account ID，不包含 https:// 或其他前綴）',
          '網路連線問題或防火牆阻擋',
          'Node.js 版本與 Cloudflare R2 的 TLS 配置不兼容',
          'R2 endpoint 配置問題'
        ],
        troubleshooting: [
          `確認 R2_ACCOUNT_ID 格式正確（當前值: ${R2_ACCOUNT_ID ? R2_ACCOUNT_ID.substring(0, 10) + '...' : '未設定'}）`,
          '確認 R2_ACCOUNT_ID 不包含 https:// 或 .r2.cloudflarestorage.com',
          '嘗試更新 Node.js 到最新版本',
          '檢查網路連線和防火牆設定'
        ],
        endpoint: R2_ACCOUNT_ID ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com` : '未設定'
      }
    }
    
    res.status(500).json({ 
      error: errorMessage,
      details: errorDetails
    })
  }
}

