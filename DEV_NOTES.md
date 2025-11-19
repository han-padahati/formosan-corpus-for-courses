# 開發注意事項

## ⚠️ 後端 API 路由問題

在本地開發環境中，`/api/` 路由不會自動工作，因為：

1. **Vite 開發伺服器**：不會處理 `/api/` 路由，會返回 404 或源碼檔案
2. **Vercel Serverless Functions**：只在部署到 Vercel 後才會工作

## 🔧 解決方案

### 方案 1：部署到 Vercel（推薦）

1. 將專案推送到 GitHub
2. 在 Vercel 連接專案
3. 設定環境變數
4. 部署後，`/api/` 路由會自動工作

### 方案 2：本地開發時使用環境變數

可以在 `.env.local` 中設定後端 API 的 URL：

```env
VITE_API_BASE_URL=http://localhost:3001/api
```

然後修改前端程式碼使用該 URL。

### 方案 3：暫時使用直接 API（僅用於測試）

在開發環境中，可以暫時恢復直接使用 Google Sheets API（僅用於測試，不要提交到 Git）。

## 📝 當前狀態

程式碼已經添加了錯誤處理：
- 如果收到非 JSON 響應（如 JavaScript 源碼），會顯示明確的錯誤訊息
- 提示需要在 Vercel 部署後端 API

## 🚀 部署步驟

1. **確保 API 檔案存在**：
   - `api/sheets.js`
   - `api/r2-upload.js`

2. **推送到 GitHub**

3. **在 Vercel 部署**：
   - 連接 GitHub 專案
   - 設定環境變數（參考 `BACKEND_SETUP.md`）
   - 部署

4. **測試 API**：
   - 部署後，訪問 `https://your-domain.vercel.app/api/sheets` 應該返回 JSON

## ⚡ 快速測試

部署後，可以在瀏覽器控制台測試：

```javascript
// 測試獲取 sheets
fetch('/api/sheets')
  .then(r => r.json())
  .then(console.log)
  .catch(console.error)
```

如果看到 JSON 資料，表示 API 正常運作。


