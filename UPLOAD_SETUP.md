# 上傳功能設定說明

## 已實現的功能

✅ Excel 檔案上傳和預覽
✅ 音檔上傳和匹配驗證
✅ 資料預覽表格
✅ 語言選擇功能
✅ Google Sheets append 功能

## 需要設定的部分

### 1. Cloudflare R2 設定

在 `src/views/Upload.vue` 中需要設定 Cloudflare R2 的認證資訊：

```javascript
const R2_ENDPOINT = 'https://your-account-id.r2.cloudflarestorage.com'
const R2_BUCKET = 'your-bucket-name'
const R2_ACCESS_KEY = 'your-access-key'
const R2_SECRET_KEY = 'your-secret-key'
const R2_ACCOUNT_ID = 'your-account-id'
```

**建議做法：**

1. **使用環境變數**（推薦）：
   - 建立 `.env` 檔案（不要提交到 Git）
   - 在 `.env` 中設定：
     ```
     VITE_R2_ENDPOINT=...
     VITE_R2_BUCKET=...
     VITE_R2_ACCESS_KEY=...
     VITE_R2_SECRET_KEY=...
     VITE_R2_ACCOUNT_ID=...
     ```
   - 在程式碼中使用：`import.meta.env.VITE_R2_ENDPOINT`

2. **使用後端 API**（最安全）：
   - 建立後端 API 處理 R2 上傳
   - 前端通過 API 上傳，後端處理認證
   - 可以使用預簽名 URL（presigned URL）

### 2. Cloudflare R2 上傳方式

目前程式碼使用直接上傳的方式，但實際使用時建議：

1. **預簽名 URL 方式**（推薦）：
   ```javascript
   // 從後端獲取預簽名 URL
   const presignedUrl = await fetch('/api/r2/presigned-url', {
     method: 'POST',
     body: JSON.stringify({ fileName })
   })
   
   // 使用預簽名 URL 上傳
   await fetch(presignedUrl, {
     method: 'PUT',
     body: file
   })
   ```

2. **通過後端 API 上傳**：
   ```javascript
   const formData = new FormData()
   formData.append('file', file)
   formData.append('fileName', fileName)
   
   await fetch('/api/r2/upload', {
     method: 'POST',
     body: formData
   })
   ```

### 3. CORS 設定

在 Cloudflare R2 中需要設定 CORS，允許你的網域上傳檔案：

```json
[
  {
    "AllowedOrigins": ["https://your-domain.com"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

### 4. 安裝依賴

執行以下命令安裝 `xlsx` 套件：

```bash
npm install
```

## 使用流程

1. **選擇目標語言**：從下拉選單選擇要上傳到的語言（sheet）
2. **上傳 Excel 檔案**：選擇包含語料資料的 .xlsx 檔案
3. **上傳音檔**：選擇對應的音檔（可多選）
4. **預覽和驗證**：
   - 查看 Excel 資料預覽
   - 確認每個條目是否都有對應的音檔
   - 缺少音檔的條目會以黃色標示
5. **確認上傳**：所有音檔都匹配後，點擊「確認上傳」
   - 資料會 append 到 Google Sheets 對應的 sheet
   - 音檔會上傳到 Cloudflare R2

## Excel 檔案格式

Excel 檔案應該包含以下欄位（與現有資料格式一致）：
- 音檔名稱
- 中文
- 族語
- 筆記（可選）
- 時間（可選）

## 音檔檔名格式

音檔檔名應該遵循以下格式（與搜尋頁面一致）：
```
[音檔名稱]_[中文]_[族語]_[筆記].wav
```

例如：
```
240913_4CH000I_1_大家好。_acʉhʉ 'aveoveoyʉ._.wav
```

注意：單引號 `'` 會被替換為底線 `_`


