# API 安全性分析報告

## 🔴 目前發現的安全風險

### 1. **沒有身份驗證機制** ⚠️ 高風險

**問題描述：**
- API 端點完全公開，任何人都可以呼叫
- 沒有 API Key、Token、或任何身份驗證
- 惡意用戶可以直接呼叫 API

**風險：**
- ❌ 任何人都可以寫入你的 Google Sheets
- ❌ 任何人都可以上傳檔案到你的 Cloudflare R2
- ❌ 可能造成資源濫用（DDoS、配額耗盡）
- ❌ 資料污染或刪除

**影響範圍：**
```javascript
// 任何人都可以這樣攻擊：
// POST /api/sheets - 寫入垃圾資料
fetch('https://your-domain.vercel.app/api/sheets', {
  method: 'POST',
  body: JSON.stringify({
    sheetName: '鄒語',
    values: [['垃圾資料', '測試', '攻擊', '', '']]
  })
})

// POST /api/r2-upload - 上傳惡意檔案
fetch('https://your-domain.vercel.app/api/r2-upload', {
  method: 'POST',
  body: JSON.stringify({
    fileName: 'malware.exe',
    fileContent: 'base64_encoded_malware'
  })
})
```

### 2. **CORS 設定過於寬鬆** ⚠️ 中風險

**問題描述：**
```javascript
// api/sheets.js:36
res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*')
// api/r2-upload.js:53
res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*')
```

**風險：**
- 如果沒有設定 `ALLOWED_ORIGIN`，預設為 `*`（允許所有來源）
- 任何網站都可以在前端呼叫你的 API
- 可能被惡意網站用於 CSRF 攻擊

### 3. **缺乏速率限制（Rate Limiting）** ⚠️ 中風險

**問題描述：**
- 沒有請求頻率限制
- 攻擊者可以大量請求導致：
  - Google Sheets API 配額耗盡
  - Cloudflare R2 儲存空間被填滿
  - Vercel 函數執行費用飆升

### 4. **輸入驗證不足** ⚠️ 中風險

**問題描述：**

#### `api/sheets.js`:
```javascript
// 只檢查 sheetName 是否存在，沒有驗證：
- sheetName 是否合法（可能包含特殊字元）
- values 陣列的大小限制（可能一次上傳大量資料）
- values 內容是否合法
```

#### `api/r2-upload.js`:
```javascript
// 只檢查檔案名稱和內容是否存在，沒有驗證：
- 檔案名稱是否合法（可能包含路徑遍歷攻擊：../../etc/passwd）
- 檔案大小限制（可能上傳超大檔案）
- 檔案類型驗證（目前只設定 ContentType 為 'audio/wav'，但沒有驗證）
- Base64 解碼後的大小限制
```

**攻擊範例：**
```javascript
// 路徑遍歷攻擊
{
  fileName: '../../../etc/passwd',
  fileContent: 'base64_encoded_content'
}

// 上傳超大檔案
{
  fileName: 'huge.wav',
  fileContent: 'A'.repeat(10000000) // 10MB base64
}
```

### 5. **錯誤訊息洩露敏感資訊** ⚠️ 低風險

**問題描述：**
```javascript
// api/sheets.js:73-79
errorDetails = {
  serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,  // 洩露 Service Account Email
  spreadsheetId: SPREADSHEET_ID,
  sheetName: req.body.sheetName,
  originalError: error.response?.data || error.message
}
```

**風險：**
- 可能洩露 Service Account Email
- 可能洩露 Spreadsheet ID（雖然這個可以公開，但仍需注意）

### 6. **Vercel 平台相關風險**

#### 6.1. 冷啟動延遲
- Serverless Functions 冷啟動可能較慢
- 但這不是安全問題，只是效能問題

#### 6.2. 函數執行時間限制
- Hobby 方案：最多 10 秒
- Pro 方案：最多 60 秒
- 可能被利用進行時間攻擊

#### 6.3. 日誌可能包含敏感資訊
- Vercel 的函數日誌可能包含環境變數或錯誤訊息
- 需確保日誌不會洩露敏感資訊

## ✅ 目前做得好的地方

1. **環境變數保護** ✅
   - 敏感資訊（API Key、Secret Key）都透過環境變數管理
   - 不會暴露在前端程式碼中

2. **使用 Serverless Functions** ✅
   - 自動擴展
   - 不需要維護伺服器
   - Vercel 提供基本的 DDoS 保護

3. **錯誤處理** ✅
   - 有基本的錯誤處理和回傳

## 🛡️ 安全改進建議

### 優先級 1：立即實施（高風險）

#### 1.1 添加 API Key 驗證
```javascript
// api/sheets.js
export default async function handler(req, res) {
  // 驗證 API Key
  const apiKey = req.headers['x-api-key']
  const validApiKey = process.env.API_KEY
  
  if (!apiKey || apiKey !== validApiKey) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  
  // ... 其他程式碼
}
```

**在 Vercel 環境變數中新增：**
```
API_KEY=your-secret-api-key-here
```

**前端呼叫時：**
```javascript
fetch('/api/sheets', {
  headers: {
    'X-API-Key': 'your-secret-api-key-here'  // ⚠️ 這會暴露在前端！
  }
})
```

⚠️ **注意：** 這個方法仍然會暴露在前端！更好的方法是使用 Vercel Edge Middleware 驗證來源。

#### 1.2 設定嚴格的 CORS
```javascript
// 在環境變數中設定
ALLOWED_ORIGIN=https://your-domain.vercel.app

// 程式碼中
const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
const origin = req.headers.origin

if (allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
  return res.status(403).json({ error: 'Forbidden' })
}

res.setHeader('Access-Control-Allow-Origin', origin || allowedOrigins[0] || '*')
```

### 優先級 2：建議實施（中風險）

#### 2.1 添加速率限制
使用 Vercel Edge Middleware 或第三方服務（如 Upstash Redis）：

```javascript
// middleware.js (Vercel Edge Middleware)
import { Ratelimit } from "@upstash/ratelimit"
import { Redis } from "@upstash/redis"

const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, "10 s"), // 10 秒內最多 10 次請求
})

export default async function middleware(request) {
  const ip = request.ip ?? "127.0.0.1"
  const { success } = await ratelimit.limit(ip)
  
  if (!success) {
    return new Response("Too Many Requests", { status: 429 })
  }
}
```

#### 2.2 強化輸入驗證
```javascript
// api/sheets.js
function validateSheetName(sheetName) {
  // 只允許字母、數字、底線、中文字符
  if (!/^[\w\u4e00-\u9fa5]+$/.test(sheetName)) {
    throw new Error('Invalid sheet name')
  }
  if (sheetName.length > 100) {
    throw new Error('Sheet name too long')
  }
}

function validateValues(values) {
  if (!Array.isArray(values)) {
    throw new Error('Values must be an array')
  }
  if (values.length > 1000) {
    throw new Error('Too many rows (max 1000)')
  }
  values.forEach(row => {
    if (!Array.isArray(row)) {
      throw new Error('Each row must be an array')
    }
    if (row.length > 20) {
      throw new Error('Too many columns (max 20)')
    }
    row.forEach(cell => {
      if (typeof cell === 'string' && cell.length > 1000) {
        throw new Error('Cell value too long')
      }
    })
  })
}

// api/r2-upload.js
function validateFileName(fileName) {
  // 防止路徑遍歷攻擊
  if (fileName.includes('..') || fileName.includes('/') || fileName.includes('\\')) {
    throw new Error('Invalid file name')
  }
  // 只允許特定格式
  if (!/^[\w\-\.]+\.(wav|mp3|m4a)$/i.test(fileName)) {
    throw new Error('Invalid file format')
  }
  if (fileName.length > 255) {
    throw new Error('File name too long')
  }
}

function validateFileContent(fileContent) {
  const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
  const fileSize = Buffer.from(fileContent, 'base64').length
  
  if (fileSize > MAX_FILE_SIZE) {
    throw new Error('File too large (max 10MB)')
  }
}
```

#### 2.3 檔案類型驗證
```javascript
// api/r2-upload.js
import { fileTypeFromBuffer } from 'file-type'

const fileBuffer = Buffer.from(fileContent, 'base64')
const fileType = await fileTypeFromBuffer(fileBuffer)

if (!fileType || !['audio/wav', 'audio/mpeg', 'audio/x-m4a'].includes(fileType.mime)) {
  throw new Error('Invalid file type')
}
```

### 優先級 3：額外加強（低風險）

#### 3.1 減少錯誤訊息中的敏感資訊
```javascript
// 生產環境不洩露詳細錯誤
const isProduction = process.env.NODE_ENV === 'production'

if (isProduction) {
  res.status(500).json({ 
    error: 'Internal server error',
    // 不包含 details
  })
} else {
  res.status(500).json({ 
    error: errorMessage,
    details: errorDetails
  })
}
```

#### 3.2 請求日誌記錄
```javascript
// 記錄所有請求（但不包含敏感資訊）
console.log({
  method: req.method,
  path: req.url,
  ip: req.headers['x-forwarded-for'] || req.headers['x-real-ip'],
  userAgent: req.headers['user-agent'],
  timestamp: new Date().toISOString()
})
```

#### 3.3 使用 Vercel Edge Middleware 驗證請求來源
```javascript
// middleware.js
export default async function middleware(request) {
  // 驗證請求來自你的前端域名
  const referer = request.headers.get('referer')
  const allowedDomain = process.env.ALLOWED_ORIGIN
  
  if (referer && !referer.startsWith(allowedDomain)) {
    return new Response('Forbidden', { status: 403 })
  }
}
```

## 📊 風險評估總結

| 風險項目 | 嚴重程度 | 發生可能性 | 優先級 |
|---------|---------|-----------|--------|
| 無身份驗證 | 🔴 高 | 🔴 高 | P0（立即） |
| CORS 過寬 | 🟡 中 | 🟡 中 | P1（建議） |
| 無速率限制 | 🟡 中 | 🟡 中 | P1（建議） |
| 輸入驗證不足 | 🟡 中 | 🟢 低 | P2（可選） |
| 錯誤訊息洩露 | 🟢 低 | 🟢 低 | P3（可選） |

## 🎯 實施建議

### 階段 1（立即）：基礎保護
1. ✅ 設定 `ALLOWED_ORIGIN` 環境變數
2. ✅ 添加簡單的 API Key 驗證（至少能擋住大部分攻擊）

### 階段 2（本週）：強化保護
1. ✅ 添加速率限制
2. ✅ 強化輸入驗證
3. ✅ 檔案大小和類型驗證

### 階段 3（長期）：持續改進
1. ✅ 實施更嚴格的身份驗證（如 JWT）
2. ✅ 添加請求日誌和分析
3. ✅ 定期安全審計

## ⚠️ 特別注意事項

### Vercel 平台限制
- **無內建速率限制**：需要自己實作
- **函數日誌**：需注意不要記錄敏感資訊
- **環境變數**：Vercel 有保護，但仍需謹慎使用

### 目前可以接受的風險（如果這是內部工具）
如果這個應用只是：
- ✅ 內部使用（只有你們團隊使用）
- ✅ 不是公開服務
- ✅ 資料敏感度不高

那麼可以暫時接受較低的安全等級，但**仍建議至少設定 `ALLOWED_ORIGIN` 和添加基本的輸入驗證**。

### 如果要公開使用
必須實施所有 P0 和 P1 級別的安全措施！

