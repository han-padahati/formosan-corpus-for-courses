# Google Service Account 設定說明

## ⚠️ 為什麼需要 Service Account？

Google Sheets API 的**寫入操作**（POST）需要使用 OAuth2 認證，不能只使用 API Key。API Key 只能用於讀取操作（GET）。

Service Account 是一種服務帳號，可以代表應用程式存取 Google Sheets，無需用戶登入。

## 📋 設定步驟

### 步驟 1：建立 Google Service Account

1. 前往 [Google Cloud Console](https://console.cloud.google.com/)
2. 選擇或建立一個專案
3. 啟用 **Google Sheets API** 和 **Google Drive API**：
   - 前往「API 和服務」→「程式庫」
   - 搜尋「Google Sheets API」並啟用
   - 搜尋「Google Drive API」並啟用

### 步驟 2：建立 Service Account

1. 前往「API 和服務」→「憑證」
2. 點擊「建立憑證」→「服務帳號」
3. 填寫服務帳號資訊：
   - **服務帳號名稱**：例如 `formosan-corpus-uploader`
   - **服務帳號 ID**：自動生成
   - **說明**：可選
4. 點擊「建立並繼續」
5. 跳過「授予此服務帳號存取專案的權限」（可選）
6. 點擊「完成」

### 步驟 3：建立並下載金鑰

1. 在「憑證」頁面，找到剛建立的服務帳號
2. 點擊服務帳號的 Email
3. 前往「金鑰」標籤
4. 點擊「新增金鑰」→「建立新金鑰」
5. 選擇「JSON」格式
6. 點擊「建立」
7. **重要**：JSON 檔案會自動下載，請妥善保管

### 步驟 4：分享 Google Sheets 給 Service Account

1. 開啟你的 Google Sheets 檔案
2. 點擊右上角的「共用」按鈕
3. 在「新增使用者和群組」欄位中，貼上 Service Account 的 Email（在 JSON 檔案中的 `client_email` 欄位）
4. 設定權限為「編輯者」
5. 點擊「傳送」（不需要通知）

### 步驟 5：設定環境變數

從下載的 JSON 檔案中，你需要以下資訊：

```json
{
  "type": "service_account",
  "project_id": "your-project-id",
  "private_key_id": "...",
  "private_key": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n",
  "client_email": "your-service-account@your-project.iam.gserviceaccount.com",
  "client_id": "...",
  ...
}
```

#### 本地開發（`.env.local`）

```env
# Google Sheets 設定
GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4

# Service Account 設定（用於所有操作：讀取和寫入）
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

**注意**：如果 Google Sheets 不是公開的（只有 Service Account 有權限），則不需要 `GOOGLE_SHEETS_API_KEY`。所有操作（讀取和寫入）都使用 Service Account 認證。

**重要**：
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` 必須包含完整的私鑰，包括 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----`
- 在環境變數中，換行符 `\n` 會被保留，程式碼會自動處理

#### Vercel 部署

1. 前往 Vercel Dashboard → 專案 → Settings → Environment Variables
2. 添加以下環境變數：

```
GOOGLE_SPREADSHEET_ID=1xGUul4xNUdFa4_KRM778RVnW0S6wAeabfRYfhgQk7T4
GOOGLE_SERVICE_ACCOUNT_EMAIL=your-service-account@your-project.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC...\n-----END PRIVATE KEY-----\n"
```

**注意**：如果 Google Sheets 不是公開的，則不需要 `GOOGLE_SHEETS_API_KEY`。所有操作都使用 Service Account 認證。

**在 Vercel 中設定私鑰的注意事項**：
- 直接貼上完整的私鑰（包括 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----`）
- Vercel 會自動處理換行符
- 如果遇到問題，可以將私鑰中的 `\n` 替換為實際的換行符

### 步驟 6：安裝依賴

```bash
npm install googleapis
```

## 🔍 驗證設定

### 測試讀取和寫入操作

所有操作（讀取和寫入）都使用 Service Account 進行認證。上傳功能和搜尋功能會自動使用 Service Account。

## 📝 安全注意事項

1. **絕對不要**將 Service Account JSON 檔案提交到 Git
2. **絕對不要**在前端程式碼中使用 Service Account 私鑰
3. 只在後端環境變數中儲存私鑰
4. 定期輪換 Service Account 金鑰
5. 使用最小權限原則：只給 Service Account 必要的權限

## 🐛 常見問題

### 問題 1：`API keys are not supported by this API` 或 `The caller does not have permission`

**原因**：
- 嘗試使用 API Key 進行寫入操作，或
- Google Sheets 不是公開的，但嘗試使用 API Key 讀取

**解決方案**：
- 確保已設定 `GOOGLE_SERVICE_ACCOUNT_EMAIL` 和 `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`
- 如果 Google Sheets 不是公開的，所有操作（讀取和寫入）都必須使用 Service Account
- 確認已將 Service Account Email 加入 Google Sheets 的共用設定


### 問題 3：`Invalid JWT: Token must be a short-lived token`

**原因**：私鑰格式不正確。

**解決方案**：
1. 確認私鑰包含完整的 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----`
2. 確認換行符正確處理（程式碼會自動處理 `\n`）

## 📚 參考資源

- [Google Service Accounts 文件](https://cloud.google.com/iam/docs/service-accounts)
- [Google Sheets API 文件](https://developers.google.com/sheets/api)
- [googleapis Node.js 套件](https://github.com/googleapis/google-api-nodejs-client)

