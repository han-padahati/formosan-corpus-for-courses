// 本地開發伺服器
// 運行：node server.js
// 或使用 npm run dev:server

// 載入環境變數（僅在本地開發時需要）
import { config } from 'dotenv'
import { resolve } from 'path'
import { existsSync } from 'fs'

const envPath = resolve(process.cwd(), '.env.local')
const envLoaded = config({ path: envPath })

// 診斷資訊：檢查環境變數是否正確載入
if (!envLoaded.error) {
  console.log('✅ 已載入 .env.local 檔案')
  const r2Vars = ['R2_ACCOUNT_ID', 'R2_ACCESS_KEY', 'R2_SECRET_KEY', 'R2_BUCKET']
  const missingR2 = r2Vars.filter(v => !process.env[v])
  if (missingR2.length > 0) {
    console.warn(`⚠️  缺少 R2 環境變數: ${missingR2.join(', ')}`)
  } else {
    console.log('✅ 所有 R2 環境變數已載入')
  }
} else {
  if (existsSync(envPath)) {
    console.warn('⚠️  .env.local 檔案存在但載入失敗:', envLoaded.error.message)
  } else {
    console.warn(`⚠️  .env.local 檔案不存在於: ${envPath}`)
  }
}

import express from 'express'
import cors from 'cors'
import { fileURLToPath } from 'url'
import { dirname } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const app = express()
const PORT = process.env.PORT || 3001

// 中間件
app.use(cors())
app.use(express.json({ limit: '50mb' })) // 支援大型檔案上傳

// 導入 API 處理函數
import sheetsHandler from './api/sheets.js'
import r2UploadHandler from './api/r2-upload.js'
import audioUrlHandler from './api/audio-url.js'
import uploadAuthHandler from './api/upload-auth.js'

// 將 Vercel Serverless Function 格式轉換為 Express 格式
function adaptHandler(handler) {
  return async (req, res) => {
    // 創建符合 Vercel 格式的 req/res 物件
    const vercelReq = {
      method: req.method,
      body: req.body,
      query: req.query,
      headers: req.headers
    }

    const vercelRes = {
      status: (code) => {
        res.status(code)
        return vercelRes
      },
      json: (data) => res.json(data),
      setHeader: (key, value) => res.setHeader(key, value),
      end: () => res.end(),
      headers: res.headers
    }

    try {
      await handler(vercelReq, vercelRes)
    } catch (error) {
      console.error('Handler error:', error)
      res.status(500).json({ error: error.message })
    }
  }
}

// API 路由
app.get('/api/sheets', adaptHandler(sheetsHandler))
app.post('/api/sheets', adaptHandler(sheetsHandler))
app.options('/api/sheets', (req, res) => {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type')
  res.sendStatus(200)
})

app.post('/api/r2-upload', adaptHandler(r2UploadHandler))
app.options('/api/r2-upload', (req, res) => {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type')
  res.sendStatus(200)
})

app.post('/api/upload-auth', adaptHandler(uploadAuthHandler))
app.get('/api/audio-url', adaptHandler(audioUrlHandler))
app.options('/api/audio-url', (req, res) => {
  res.header('Access-Control-Allow-Origin', '*')
  res.header('Access-Control-Allow-Methods', 'GET, OPTIONS')
  res.header('Access-Control-Allow-Headers', 'Content-Type')
  res.sendStatus(200)
})

// 健康檢查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' })
})

// 啟動伺服器
app.listen(PORT, () => {
  console.log(`🚀 本地開發伺服器運行在 http://localhost:${PORT}`)
  console.log(`📝 API 端點:`)
  console.log(`   GET  /api/sheets - 獲取 sheet 資訊`)
  console.log(`   POST /api/sheets - 上傳資料到 Google Sheets`)
  console.log(`   POST /api/r2-upload - 上傳音檔到 Cloudflare R2`)
  console.log(`   GET  /api/audio-url?name=... - 取得音檔的臨時播放網址`)
  console.log(`   POST /api/upload-auth - 確認上傳密碼`)
  if (!process.env.UPLOAD_PASSWORD) console.warn('⚠️  尚未設定 UPLOAD_PASSWORD，上傳功能會被拒絕')
  console.log(`\n⚠️  請確保已設定環境變數（.env.local）`)
})

