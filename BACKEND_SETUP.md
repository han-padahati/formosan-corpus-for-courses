# 後端設定說明

## ⚠️ 為什麼需要後端？

目前專案中有以下**敏感資訊暴露在前端**：

### 1. Google Sheets API Key
- **位置**：`src/store.js` 和 `src/views/Upload.vue`
- **風險**：任何人都可以查看原始碼或瀏覽器 Network 面板，取得 API Key
- **後果**：他人可能濫用你的 API 配額，甚至修改你的 Google Sheets

### 2. Cloudflare R2 認證資訊（上傳功能）
- **位置**：`src/views/Upload.vue`
- **風險**：Access Key 和 Secret Key 一旦暴露，他人可以直接存取你的 R2 bucket
- **後果**：可能上傳/刪除你的檔案，造成資料損失

## ✅ 哪些資訊需要保護？

| 資訊 | 是否敏感 | 說明 |
|------|---------|------|
| Google Sheets API Key | ✅ **是** | 必須保護，可限制配額和權限 |
| Google Spreadsheet ID | ❌ 否 | 可以公開（權限由 Google 控制） |
| Cloudflare R2 Access Key | ✅ **是** | 必須保護，等同帳號密碼 |
| Cloudflare R2 Secret Key | ✅ **是** | 必須保護，等同帳號密碼 |

## 🛡️ 解決方案

### 方案 1：使用 Serverless Functions（推薦）

**優點**：
- 無需維護伺服器
- 自動擴展
- 成本低
- 部署簡單

**適用服務**：
- **Vercel Serverless Functions**（最簡單）
- **Cloudflare Workers**（快速、全球分布）
- **Netlify Functions**

#### Vercel Serverless Functions 範例

1. **建立後端 API 檔案** `api/sheets.js`：
```javascript
// api/sheets.js
export default async function handler(req, res) {
  const { method } = req
  
  if (method === 'GET') {
    // 獲取 sheet 資訊
    const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID
    const API_KEY = process.env.GOOGLE_SHEETS_API_KEY
    
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}?fields=sheets.properties(sheetId,title)&key=${API_KEY}`
    
    const response = await fetch(url)
    const data = await response.json()
    
    res.json(data)
  } else if (method === 'POST') {
    // Append 資料到 Google Sheets
    const { sheetName, values } = req.body
    const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID
    const API_KEY = process.env.GOOGLE_SHEETS_API_KEY
    
    const appendUrl = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${encodeURIComponent(sheetName)}:append?valueInputOption=RAW&key=${API_KEY}`
    
    const response = await fetch(appendUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ values })
    })
    
    const data = await response.json()
    res.json(data)
  }
}
```

2. **建立 R2 上傳 API** `api/r2-upload.js`：
```javascript
// api/r2-upload.js
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'

const R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID
const R2_ACCESS_KEY = process.env.R2_ACCESS_KEY
const R2_SECRET_KEY = process.env.R2_SECRET_KEY
const R2_BUCKET = process.env.R2_BUCKET

const s3Client = new S3Client({
  region: 'auto',
  endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: R2_ACCESS_KEY,
    secretAccessKey: R2_SECRET_KEY,
  },
})

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  
  const { fileName, fileContent } = req.body
  
  try {
    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: `audio/${fileName}`,
      Body: Buffer.from(fileContent, 'base64'),
      ContentType: 'audio/wav',
    })
    
    await s3Client.send(command)
    res.json({ success: true })
  } catch (error) {
    console.error('R2 upload error:', error)
    res.status(500).json({ error: error.message })
  }
}
```

3. **設定環境變數** `.env.local`（不要提交到 Git）：
```
GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4
GOOGLE_SHEETS_API_KEY=AIzaSyBZxffZUzVBOMs_P6jHJaH0o0qcyxyo1Is
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY=your-access-key
R2_SECRET_KEY=your-secret-key
R2_BUCKET=your-bucket-name
```

4. **在 Vercel 設定環境變數**：
   - 前往 Vercel Dashboard → 專案 → Settings → Environment Variables
   - 添加上述環境變數

5. **修改前端程式碼**，使用後端 API：
```javascript
// src/store.js - 修改 getSheetsInfo
async function getSheetsInfo() {
  const response = await fetch('/api/sheets')
  const data = await response.json()
  return data.sheets.map(sheet => ({
    sheetId: sheet.properties.sheetId,
    title: sheet.properties.title
  }))
}

// src/views/Upload.vue - 修改上傳功能
async function uploadToGoogleSheets(sheetName) {
  const response = await fetch('/api/sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sheetName,
      values: excelData.value.map(row => [
        row['音檔名稱'] || '',
        row['中文'] || '',
        row['族語'] || '',
        row['筆記'] || '',
        row['時間'] || ''
      ])
    })
  })
  return await response.json()
}

async function uploadToR2(file, fileName) {
  // 轉換為 base64
  const arrayBuffer = await file.arrayBuffer()
  const base64 = Buffer.from(arrayBuffer).toString('base64')
  
  const response = await fetch('/api/r2-upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName,
      fileContent: base64
    })
  })
  return await response.json()
}
```

### 方案 2：使用 Cloudflare Workers

Cloudflare Workers 適合已經使用 Cloudflare 的專案。

**優點**：
- 全球分布，低延遲
- 與 R2 整合良好
- 免費額度足夠小型專案使用

### 方案 3：簡單 Node.js 後端

如果需要更多控制，可以建立簡單的 Express 後端。

## 📝 注意事項

1. **環境變數管理**：
   - 使用 `.env.local`（本地開發）
   - 在部署平台設定環境變數（生產環境）
   - **絕對不要**提交 `.env` 到 Git

2. **API 限制**：
   - 在 Google Cloud Console 設定 API Key 的 HTTP referrer 限制
   - 限制只有你的網域可以使用該 API Key

3. **R2 權限**：
   - 使用最小權限原則
   - 只給上傳權限，不要給刪除權限

4. **CORS 設定**：
   - 在後端 API 設定正確的 CORS headers
   - 只允許你的網域存取

## 🚀 快速開始（Vercel）

1. 在專案根目錄建立 `api/` 資料夾
2. 將上述 API 程式碼放入 `api/` 資料夾
3. 安裝依賴（如果需要）：
   ```bash
   npm install @aws-sdk/client-s3
   ```
4. 在 Vercel 設定環境變數
5. 部署專案

## 📚 參考資源

- [Vercel Serverless Functions](https://vercel.com/docs/functions)
- [Cloudflare Workers](https://workers.cloudflare.com/)
- [AWS SDK for JavaScript v3](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/)


