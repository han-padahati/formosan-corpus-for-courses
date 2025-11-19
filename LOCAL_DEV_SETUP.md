# 本地開發設定說明

## 🚀 快速開始

### 1. 安裝依賴

```bash
npm install
```

### 2. 設定環境變數

建立 `.env.local` 檔案（在專案根目錄）：

```env
# Google Sheets 設定
GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4
GOOGLE_SHEETS_API_KEY=AIzaSyBZxffZUzVBOMs_P6jHJaH0o0qcyxyo1Is

# Cloudflare R2 設定
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY=your-access-key
R2_SECRET_KEY=your-secret-key
R2_BUCKET=your-bucket-name

# CORS 設定（可選）
ALLOWED_ORIGIN=http://localhost:3000

# API 基礎 URL（前端使用）
VITE_API_BASE_URL=http://localhost:3001
```

### 3. 啟動開發伺服器

**選項 A：分別啟動（推薦）**

開啟兩個終端視窗：

終端 1 - 啟動後端伺服器：
```bash
npm run dev:server
```

終端 2 - 啟動前端開發伺服器：
```bash
npm run dev
```

**選項 B：同時啟動（需要安裝 concurrently）**

```bash
npm run dev:all
```

這會同時啟動前端（http://localhost:3000）和後端（http://localhost:3001）。

### 4. 測試 API

開啟瀏覽器訪問：
- 前端：http://localhost:3000
- 後端健康檢查：http://localhost:3001/health
- API 端點：http://localhost:3001/api/sheets

## 📝 API 端點

後端伺服器提供以下端點：

- `GET /api/sheets` - 獲取所有 sheet 資訊
- `POST /api/sheets` - Append 資料到 Google Sheets
- `POST /api/r2-upload` - 上傳音檔到 Cloudflare R2
- `GET /health` - 健康檢查

## 🔧 設定說明

### 環境變數

所有敏感資訊都應該放在 `.env.local` 檔案中：

1. **Google Sheets API Key**：
   - 從 Google Cloud Console 取得
   - 設定在 `GOOGLE_SHEETS_API_KEY`

2. **Cloudflare R2 認證**：
   - 從 Cloudflare Dashboard 取得
   - 設定 `R2_ACCOUNT_ID`、`R2_ACCESS_KEY`、`R2_SECRET_KEY`、`R2_BUCKET`

3. **前端 API URL**：
   - `VITE_API_BASE_URL=http://localhost:3001`
   - 這讓前端知道後端 API 的位置

### 端口設定

- 前端：`3000`（在 `vite.config.js` 中設定）
- 後端：`3001`（在 `server.js` 中設定）

如果需要更改端口，可以：

1. 修改 `server.js` 中的 `PORT` 變數
2. 或在 `.env.local` 中設定 `PORT=3001`

## 🐛 常見問題

### Q: 後端伺服器無法啟動？

A: 檢查：
1. 端口 3001 是否被佔用
2. 是否安裝了所有依賴（`npm install`）
3. 環境變數是否正確設定

### Q: 前端無法連接到後端？

A: 檢查：
1. `.env.local` 中的 `VITE_API_BASE_URL` 是否設定為 `http://localhost:3001`
2. 後端伺服器是否正在運行
3. 瀏覽器控制台是否有 CORS 錯誤

### Q: 需要重新載入環境變數？

A: 修改 `.env.local` 後，需要：
1. 停止後端伺服器（Ctrl+C）
2. 重新啟動（`npm run dev:server`）

## 📦 部署到生產環境

當部署到 Vercel 時：

1. **不需要 `server.js`**：Vercel 會自動處理 `api/` 資料夾中的檔案
2. **環境變數**：在 Vercel Dashboard 中設定（不是 `.env.local`）
3. **`VITE_API_BASE_URL`**：在生產環境中不需要設定（會使用相對路徑）

## 🔒 安全提醒

1. **不要提交 `.env.local`**：已在 `.gitignore` 中
2. **不要將 API Key 提交到 Git**
3. **生產環境使用 Vercel 環境變數**：不要在前端暴露敏感資訊


