# API 遷移說明

## ✅ 已完成的修改

### 1. `src/store.js`
- ✅ `getSheetsInfo()` - 改為使用 `/api/sheets` (GET)
- ℹ️ `loadSheetCSV()` - 仍使用公開的 CSV URL（這是安全的，因為 Google Sheets 的 CSV 輸出是公開的）

### 2. `src/views/Upload.vue`
- ✅ `uploadToGoogleSheets()` - 改為使用 `/api/sheets` (POST)
- ✅ `uploadToR2()` - 改為使用 `/api/r2-upload` (POST)
- ✅ 移除了所有 API Key 和敏感資訊

## 🔒 安全性改進

所有敏感資訊現在都透過後端 API 處理：
- Google Sheets API Key → 後端 `/api/sheets`
- Cloudflare R2 認證資訊 → 後端 `/api/r2-upload`

## 📝 後端 API 端點

### GET `/api/sheets`
獲取所有 sheet 資訊

**請求：**
```http
GET /api/sheets
```

**回應：**
```json
{
  "sheets": [
    {
      "properties": {
        "sheetId": 123456,
        "title": "鄒語"
      }
    }
  ]
}
```

### POST `/api/sheets`
Append 資料到 Google Sheets

**請求：**
```http
POST /api/sheets
Content-Type: application/json

{
  "sheetName": "鄒語",
  "values": [
    ["音檔名稱", "中文", "族語", "筆記", "時間"],
    ...
  ]
}
```

**回應：**
```json
{
  "spreadsheetId": "...",
  "updates": { ... }
}
```

### POST `/api/r2-upload`
上傳音檔到 Cloudflare R2

**請求：**
```http
POST /api/r2-upload
Content-Type: application/json

{
  "fileName": "audio_name_chinese_language_note.wav",
  "fileContent": "base64_encoded_file_content"
}
```

**回應：**
```json
{
  "success": true,
  "message": "File uploaded successfully"
}
```

## 🚀 部署步驟

1. **確保後端 API 檔案存在**：
   - `api/sheets.js`
   - `api/r2-upload.js`

2. **設定環境變數**（在 Vercel Dashboard 或 `.env.local`）：
   ```
   GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4
   GOOGLE_SHEETS_API_KEY=AIzaSyBZxffZUzVBOMs_P6jHJaH0o0qcyxyo1Is
   R2_ACCOUNT_ID=your-account-id
   R2_ACCESS_KEY=your-access-key
   R2_SECRET_KEY=your-secret-key
   R2_BUCKET=your-bucket-name
   ALLOWED_ORIGIN=https://your-domain.com
   ```

3. **安裝依賴**（如果還沒有）：
   ```bash
   npm install @aws-sdk/client-s3
   ```

4. **部署到 Vercel**：
   - Vercel 會自動識別 `api/` 資料夾中的檔案
   - 設定環境變數
   - 部署完成後測試 API

## 🧪 測試

部署後，可以在瀏覽器控制台測試：

```javascript
// 測試獲取 sheets
fetch('/api/sheets').then(r => r.json()).then(console.log)
```

## ⚠️ 注意事項

1. **CORS 設定**：後端 API 需要設定 `ALLOWED_ORIGIN` 環境變數，限制允許的來源
2. **錯誤處理**：前端已經處理錯誤，但後端也應該返回適當的錯誤訊息
3. **檔案大小**：Base64 編碼會增加約 33% 的檔案大小，對於大檔案可能需要考慮使用預簽名 URL 或其他方式


