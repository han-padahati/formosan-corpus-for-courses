// Vercel Serverless Function：產生 R2 音檔的臨時播放網址（presigned URL）
//
// GET /api/audio-url?name=<檔名1>&name=<檔名2>
//   依序檢查候選檔名，回傳第一個存在於 R2 的音檔的簽章網址。
//   （舊音檔有些檔名保留了欄位前後空白，所以前端會一次送兩種候選檔名。）
//
// 成功：200 { url, name, expiresIn }
// 找不到：404 { error }
//
// 需要的環境變數（和 r2-upload 共用）：R2_ACCOUNT_ID、R2_ACCESS_KEY、R2_SECRET_KEY、R2_BUCKET
// 可選：AUDIO_URL_TTL（網址有效秒數，預設 3600）

import { S3Client, HeadObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { authMiddleware } from './auth.js'

const MAX_CANDIDATES = 4
const MAX_NAME_LENGTH = 500
const ALLOWED_EXT = /\.(wav|mp3|m4a|aac|ogg|oga|opus|flac|webm)$/i

let s3Client = null

function getS3Client() {
  if (!s3Client) {
    const { R2_ACCOUNT_ID, R2_ACCESS_KEY, R2_SECRET_KEY, R2_BUCKET } = process.env
    const missing = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET']
      .filter((k) => !process.env[k])
    if (missing.length > 0) {
      throw new Error(`R2 configuration missing: ${missing.join(', ')}`)
    }
    s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: R2_ACCESS_KEY, secretAccessKey: R2_SECRET_KEY },
      forcePathStyle: true,
    })
  }
  return s3Client
}

// 只接受 bucket 根目錄下的音檔名稱，避免被拿來簽任意物件
function isValidName(name) {
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= MAX_NAME_LENGTH &&
    !name.includes('/') &&
    !name.includes('\\') &&
    ALLOWED_EXT.test(name)
  )
}

async function objectExists(client, bucket, key) {
  try {
    await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return true
  } catch (error) {
    const status = error?.$metadata?.httpStatusCode
    if (status === 404 || error?.name === 'NotFound' || error?.name === 'NoSuchKey') {
      return false
    }
    throw error
  }
}

export default async function handler(req, res) {
  if (!authMiddleware(req, res, {
    requireApiKey: false,
    requireOrigin: true,
    allowDirectAccess: false,
  })) {
    return
  }

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
  const origin = req.headers.origin
  const corsOrigin = allowedOrigins.length > 0 && allowedOrigins.includes(origin)
    ? origin
    : (allowedOrigins[0] || '*')
  res.setHeader('Access-Control-Allow-Origin', corsOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization')
  res.setHeader('Vary', 'Origin')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET', 'OPTIONS'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // ?name=a&name=b 會被解析成陣列；只有一個時是字串
  const raw = req.query?.name
  const names = [...new Set((Array.isArray(raw) ? raw : [raw]).filter((n) => n != null))]

  if (names.length === 0) {
    return res.status(400).json({ error: 'Missing name parameter' })
  }
  if (names.length > MAX_CANDIDATES) {
    return res.status(400).json({ error: `Too many names (max ${MAX_CANDIDATES})` })
  }
  const invalid = names.filter((n) => !isValidName(n))
  if (invalid.length > 0) {
    return res.status(400).json({ error: 'Invalid file name', names: invalid })
  }

  try {
    const client = getS3Client()
    const bucket = process.env.R2_BUCKET
    const ttl = Math.min(Math.max(parseInt(process.env.AUDIO_URL_TTL, 10) || 3600, 60), 7 * 24 * 3600)

    for (const name of names) {
      if (await objectExists(client, bucket, name)) {
        const url = await getSignedUrl(
          client,
          new GetObjectCommand({ Bucket: bucket, Key: name }),
          { expiresIn: ttl }
        )
        // 讓瀏覽器短暫快取這個回應，但不要超過網址本身的有效期
        res.setHeader('Cache-Control', `private, max-age=${Math.floor(ttl / 2)}`)
        return res.status(200).json({ url, name, expiresIn: ttl })
      }
    }

    res.setHeader('Cache-Control', 'no-store')
    return res.status(404).json({ error: 'Audio not found', names })
  } catch (error) {
    console.error('audio-url error:', error)
    return res.status(500).json({ error: error.message || 'Failed to create audio URL' })
  }
}
