# 部署說明

## 建置專案

1. 安裝依賴：
```bash
npm install
```

2. 建置專案：
```bash
npm run build
```

建置完成後，會在 `dist/` 資料夾產生所有需要的檔案。

## 部署選項

### 1. Vercel（推薦）

**優點：** 免費、自動部署、支援 Vue Router、全球 CDN

**步驟：**
1. 註冊 [Vercel](https://vercel.com/) 帳號
2. 連接 GitHub 專案（如果專案在 GitHub）
3. 或直接拖放 `dist/` 資料夾到 Vercel 網站
4. 自動部署完成

**注意：** Vercel 會自動偵測 Vue.js 專案，也可以手動指定建置命令：
- Build Command: `npm run build`
- Output Directory: `dist`

### 2. Netlify

**優點：** 免費、自動部署、支援表單處理

**步驟：**
1. 註冊 [Netlify](https://www.netlify.com/) 帳號
2. 連接 GitHub 專案或拖放 `dist/` 資料夾
3. 設定：
   - Build command: `npm run build`
   - Publish directory: `dist`
4. 部署完成

**處理 Vue Router：**
需要在專案根目錄建立 `public/_redirects` 檔案（或在 `dist/` 建立），內容：
```
/*    /index.html   200
```

### 3. GitHub Pages

**優點：** 完全免費、與 GitHub 整合

**步驟：**
1. 在 GitHub 建立專案
2. 安裝 GitHub Actions 或手動上傳 `dist/` 內容到 `gh-pages` 分支
3. 在 GitHub 設定中啟用 GitHub Pages

**注意：** 需要在 `vite.config.js` 設定 `base` 路徑（如果使用專案名稱作為路徑）

### 4. Cloudflare Pages

**優點：** 免費、極快 CDN、無限制頻寬

**步驟：**
1. 註冊 [Cloudflare Pages](https://pages.cloudflare.com/)
2. 連接 GitHub 專案或上傳 `dist/` 資料夾
3. 設定建置命令和輸出目錄
4. 部署完成

## 重要事項

### 1. 音檔資料夾
確保 `public/audio/` 資料夾中的音檔在建置後會出現在 `dist/audio/` 中。Vite 會自動處理。

### 2. Vue Router 設定
如果使用某些服務（如 GitHub Pages），可能需要：
- 在 `vite.config.js` 設定 `base: '/專案名稱/'`
- 或設定伺服器的重寫規則（所有路徑導向 `index.html`）

### 3. 環境變數
如果有 API Key 等敏感資訊，建議：
- 使用環境變數
- 或使用服務提供的環境變數功能

## 快速測試建置結果

建置完成後，可以本地預覽：
```bash
npm run preview
```

這會在本機啟動一個伺服器，模擬部署後的狀態。


