# Vercel 後端伺服器說明

## ✅ 是的，Vercel 可以架設後端！

Vercel 提供 **Serverless Functions**（無伺服器函數）功能，完全支援後端 API。

## 🎯 工作原理

### 1. **自動識別 API 路由**

Vercel 會自動識別 `api/` 資料夾中的檔案，並將它們部署為 Serverless Functions。

專案結構：
```
your-project/
├── api/
│   ├── sheets.js      → https://your-domain.vercel.app/api/sheets
│   └── r2-upload.js   → https://your-domain.vercel.app/api/r2-upload
├── src/
├── index.html
└── package.json
```

### 2. **API 檔案格式**

你的 `api/sheets.js` 和 `api/r2-upload.js` 已經符合 Vercel 的格式：

```javascript
// api/sheets.js
export default async function handler(req, res) {
  // req: 請求物件
  // res: 回應物件
  res.json({ message: 'Hello' })
}
```

這會被 Vercel 自動部署為 API 端點。

## 🚀 部署流程

### 步驟 1：推送到 GitHub

```bash
git add .
git commit -m "Add API functions"
git push origin main
```

### 步驟 2：在 Vercel 連接專案

1. 前往 [vercel.com](https://vercel.com)
2. 點擊 "Add New Project"
3. 選擇你的 GitHub 專案
4. 點擊 "Import"

### 步驟 3：設定環境變數

在 Vercel Dashboard 中：
1. 進入專案 → Settings → Environment Variables
2. 添加以下變數：

```
GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4
GOOGLE_SHEETS_API_KEY=AIzaSyBZxffZUzVBOMs_P6jHJaH0o0qcyxyo1Is
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY=your-access-key
R2_SECRET_KEY=your-secret-key
R2_BUCKET=your-bucket-name
ALLOWED_ORIGIN=https://your-domain.vercel.app
```

### 步驟 4：部署

Vercel 會自動：
- 識別 `api/` 資料夾
- 將每個檔案部署為獨立的 Serverless Function
- 提供 HTTPS URL

## 📡 API 端點

部署後，你的 API 會自動可用：

- `GET  https://your-domain.vercel.app/api/sheets`
- `POST https://your-domain.vercel.app/api/sheets`
- `POST https://your-domain.vercel.app/api/r2-upload`

## 🔍 Vercel Serverless Functions vs 傳統伺服器

| 特性 | Vercel Serverless Functions | 傳統伺服器 (如 server.js) |
|------|---------------------------|-------------------------|
| **持續運行** | ❌ 按需啟動 | ✅ 持續運行 |
| **擴展性** | ✅ 自動擴展 | ⚠️ 需要手動配置 |
| **成本** | ✅ 按使用量計費 | ⚠️ 固定成本 |
| **維護** | ✅ 零維護 | ⚠️ 需要維護 |
| **冷啟動** | ⚠️ 首次請求較慢 | ✅ 無冷啟動 |
| **適用場景** | API、Webhook | 長時間連接（如 WebSocket） |

## 💡 你的專案結構

目前的設定完全支援兩種模式：

### 模式 1：本地開發（使用 server.js）
```bash
npm run dev:server  # 啟動 Express 伺服器
```

### 模式 2：Vercel 部署（使用 api/ 資料夾）
- 推送到 GitHub
- Vercel 自動部署
- `api/` 資料夾中的檔案自動成為 API 端點

## 🎨 前端如何連接

前端程式碼已經設定好，會自動判斷：

```javascript
// 如果有設定 VITE_API_BASE_URL，使用它（本地開發）
// 否則使用相對路徑（Vercel 部署）
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || ''
fetch(`${apiBaseUrl}/api/sheets`)
```

- **本地開發**：`.env.local` 中設定 `VITE_API_BASE_URL=http://localhost:3001`
- **Vercel 部署**：不需要設定，使用相對路徑 `/api/sheets`

## 📝 重要注意事項

### 1. **不需要 `server.js` 在 Vercel**

`server.js` 只用於本地開發。部署到 Vercel 時：
- ✅ 使用 `api/` 資料夾中的檔案
- ❌ 不需要執行 `server.js`

### 2. **環境變數管理**

- **本地開發**：使用 `.env.local`（已加入 `.gitignore`）
- **Vercel 部署**：在 Vercel Dashboard 中設定環境變數

### 3. **檔案限制**

Vercel Serverless Functions 有大小限制：
- 函數大小：最大 50MB（未壓縮）
- 執行時間：Hobby 方案最多 10 秒，Pro 方案最多 60 秒
- 請求/回應大小：最大 4.5MB

對於大型檔案上傳（如音檔），可能需要：
- 使用預簽名 URL 直接上傳到 R2
- 或通過後端 API 處理（目前的做法）

## ✅ 總結

**是的，Vercel 完全支援後端！**

你的專案已經準備好：
- ✅ `api/sheets.js` - Google Sheets API
- ✅ `api/r2-upload.js` - Cloudflare R2 上傳
- ✅ 格式符合 Vercel Serverless Functions
- ✅ 部署後自動可用

只需推送到 GitHub 並在 Vercel 連接專案即可！


