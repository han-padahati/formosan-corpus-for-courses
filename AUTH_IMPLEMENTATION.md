# 身份驗證實作指南

## 🎯 實作方案總覽

我已經實作了**多層次的身份驗證系統**，提供從簡單到進階的保護機制。

## 📁 新增的檔案

1. **`api/auth.js`** - 身份驗證工具函數（統一驗證邏輯）
2. **`middleware.js`** - Vercel Edge Middleware（可選，額外安全層）

## 🔐 驗證方式

### 方案 1：Origin/Referer 驗證（推薦 - 最簡單）

**適用場景：** 單一前端應用，只有你的網站會呼叫 API

**運作方式：**
- 驗證請求的 `Origin` 或 `Referer` header
- 必須來自你允許的域名

**設定步驟：**

1. **在 Vercel 環境變數中設定：**
```
ALLOWED_ORIGIN=https://your-domain.vercel.app
```

2. **如果需要支援多個域名：**
```
ALLOWED_ORIGIN=https://your-domain.vercel.app,https://your-other-domain.com
```

3. **本地開發時（`.env.local`）：**
```
ALLOWED_ORIGIN=http://localhost:3000
```

**優點：**
- ✅ 簡單易用
- ✅ 前端不需要修改
- ✅ 有效防止跨站攻擊
- ✅ 無法被一般使用者直接呼叫（因為瀏覽器的同源政策）

**缺點：**
- ⚠️ Referer 可能被某些瀏覽器或擴充功能移除
- ⚠️ 無法防止有技術背景的使用者直接呼叫 API（但可以配合其他方法）

### 方案 2：API Key 驗證（進階）

**適用場景：** 需要更嚴格的控制，或需要允許直接 API 呼叫

**運作方式：**
- 前端在請求 header 中帶上 API Key
- 後端驗證 API Key 是否正確

**設定步驟：**

1. **生成一個安全的 API Key：**
```bash
# 使用 Node.js 生成隨機字串
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

2. **在 Vercel 環境變數中設定：**
```
API_KEY=your-generated-secret-key-here
```

3. **修改前端程式碼：**

```javascript
// src/store.js 或其他呼叫 API 的地方
const apiKey = import.meta.env.VITE_API_KEY // 從環境變數讀取

async function getSheetsInfo() {
  const response = await fetch(`${apiBaseUrl}/api/sheets`, {
    headers: {
      'X-API-Key': apiKey, // 或使用 'Authorization': `Bearer ${apiKey}`
    }
  })
  // ...
}
```

4. **前端環境變數（`.env.local` 和 Vercel）：**
```
VITE_API_KEY=your-generated-secret-key-here
```

**⚠️ 重要注意事項：**
- API Key 會暴露在前端程式碼中（任何人都可以看到）
- 這只是**基本保護**，不是絕對安全
- 主要用於：
  - 防止一般使用者隨意呼叫
  - 識別請求來源
  - 配合速率限制使用

**優點：**
- ✅ 可以允許直接 API 呼叫（不需要瀏覽器）
- ✅ 可以配合速率限制追蹤請求來源

**缺點：**
- ⚠️ API Key 會暴露在前端
- ⚠️ 如果被洩露需要立即更換

### 方案 3：組合驗證（最安全）

**適用場景：** 需要最高級別的安全保護

**運作方式：**
- 同時要求 Origin 驗證和 API Key
- 雙重保護

**設定：**

1. **設定環境變數：**
```
ALLOWED_ORIGIN=https://your-domain.vercel.app
API_KEY=your-secret-key
```

2. **修改 API 檔案啟用強制 API Key：**

```javascript
// api/sheets.js 和 api/r2-upload.js
if (!authMiddleware(req, res, {
  requireApiKey: true, // 改為 true 以強制要求
  requireOrigin: true,
  allowDirectAccess: false
})) {
  return
}
```

### 方案 4：使用 Edge Middleware（額外保護層）

**適用場景：** 想要在請求到達函數之前就過濾掉無效請求

**設定步驟：**

1. **檔案已建立：** `middleware.js`

2. **Vercel 會自動識別並使用這個檔案**

3. **設定環境變數：**
```
ALLOWED_ORIGIN=https://your-domain.vercel.app
API_KEY=your-secret-key (可選)
```

**優點：**
- ✅ 在 Edge 層級就過濾請求（更快）
- ✅ 減少 Serverless Function 的執行次數（省錢）
- ✅ 額外的安全層

## 🔧 目前的預設設定

### `api/sheets.js`
```javascript
authMiddleware(req, res, {
  requireApiKey: false,  // 如果設定了 API_KEY，會檢查；否則不要求
  requireOrigin: true,   // 要求來自允許的來源
  allowDirectAccess: false // 不允許直接訪問
})
```

### `api/r2-upload.js`
```javascript
authMiddleware(req, res, {
  requireApiKey: false,  // 可以改為 true 以強制要求
  requireOrigin: true,   // 要求來自允許的來源
  allowDirectAccess: false // 不允許直接訪問
})
```

## 📝 建議的配置策略

### 階段 1：基礎保護（立即實施）

**最簡單，先做這個：**

1. **在 Vercel 設定環境變數：**
```
ALLOWED_ORIGIN=https://your-domain.vercel.app
```

2. **本地開發（`.env.local`）：**
```
ALLOWED_ORIGIN=http://localhost:3000
```

這樣就可以阻擋大部分攻擊了！

### 階段 2：增強保護（建議）

如果需要更嚴格的控制：

1. **生成並設定 API Key：**
```bash
# 生成
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 設定到 Vercel
API_KEY=<生成的 key>

# 設定到前端（.env.local 和 Vercel）
VITE_API_KEY=<相同的 key>
```

2. **修改前端程式碼添加 header**

3. **可選：啟用 Edge Middleware**（檔案已準備好）

### 階段 3：最高安全（可選）

1. **強制要求 API Key：**
```javascript
// api/sheets.js 和 api/r2-upload.js
requireApiKey: true
```

2. **啟用 Edge Middleware**

## 🧪 測試驗證

### 測試 1：正常請求（應該成功）
```javascript
// 在瀏覽器控制台（在你的網站上）
fetch('/api/sheets')
  .then(r => r.json())
  .then(console.log)
```

### 測試 2：跨站請求（應該失敗）
```javascript
// 在其他網站的控制台
fetch('https://your-domain.vercel.app/api/sheets')
  .then(r => r.json())
  .then(console.log)
// 應該收到 401 Unauthorized
```

### 測試 3：直接訪問（應該失敗）
```bash
curl https://your-domain.vercel.app/api/sheets
# 應該收到 401 Unauthorized
```

### 測試 4：帶 API Key 的請求（如果有設定）
```bash
curl -H "X-API-Key: your-api-key" https://your-domain.vercel.app/api/sheets
# 應該成功
```

## ⚠️ 常見問題

### Q1: 為什麼 Origin 驗證有時會失敗？

**A:** 某些瀏覽器擴充功能或隱私設定會移除 Referer header。解決方法：
- 使用 API Key 作為備援
- 或設定 `allowDirectAccess: true`（降低安全性）

### Q2: API Key 暴露在前端安全嗎？

**A:** 不完全安全，但：
- ✅ 可以防止一般使用者隨意呼叫
- ✅ 可以配合速率限制追蹤
- ✅ 如果洩露可以立即更換
- ⚠️ 無法防止有技術背景的使用者

### Q3: 如何更換 API Key？

**A:** 
1. 生成新的 API Key
2. 在 Vercel 更新 `API_KEY` 環境變數
3. 在前端更新 `VITE_API_KEY`
4. 重新部署

### Q4: Edge Middleware 是否必要？

**A:** 不是必要的，但建議使用：
- ✅ 可以提前過濾請求（省錢）
- ✅ 額外的安全層
- ✅ 已經實作好，只需設定環境變數

## 🎯 推薦配置

**對於大多數情況（單一前端應用）：**

```env
# Vercel 環境變數
ALLOWED_ORIGIN=https://your-domain.vercel.app

# 本地開發 (.env.local)
ALLOWED_ORIGIN=http://localhost:3000
```

這就足夠了！簡單有效。

**如果需要更嚴格的控制：**

```env
# Vercel 環境變數
ALLOWED_ORIGIN=https://your-domain.vercel.app
API_KEY=<隨機生成的 64 字元字串>

# 前端環境變數
VITE_API_KEY=<相同的 key>
```

然後修改 API 檔案將 `requireApiKey` 設為 `true`。

## ✅ 完成後的檢查清單

- [ ] 設定 `ALLOWED_ORIGIN` 環境變數
- [ ] 測試正常請求是否成功
- [ ] 測試跨站請求是否被阻擋
- [ ] （可選）設定 API Key
- [ ] （可選）啟用 Edge Middleware
- [ ] 重新部署並測試

## 📚 相關檔案

- `api/auth.js` - 驗證邏輯
- `api/sheets.js` - 已更新使用驗證
- `api/r2-upload.js` - 已更新使用驗證
- `middleware.js` - Edge Middleware（可選）

