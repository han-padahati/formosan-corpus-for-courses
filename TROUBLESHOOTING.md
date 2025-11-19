# 疑難排解指南

## 🔴 錯誤：`The caller does not have permission`

### 問題描述

當你看到這個錯誤時，表示 Service Account 沒有存取 Google Sheets 的權限。

### 解決步驟

#### 步驟 1：確認 Service Account Email

1. 檢查你的環境變數中的 `GOOGLE_SERVICE_ACCOUNT_EMAIL`
2. 這個 Email 應該類似：`your-service-account@your-project.iam.gserviceaccount.com`
3. 從下載的 JSON 檔案中找到 `client_email` 欄位，確認 Email 是否正確

#### 步驟 2：將 Service Account 加入 Google Sheets 共用設定

**這是最重要的步驟！**

1. **開啟你的 Google Sheets 檔案**
2. **點擊右上角的「共用」按鈕**（Share 按鈕）
3. **在「新增使用者和群組」欄位中**：
   - 貼上 Service Account 的 Email（從 `GOOGLE_SERVICE_ACCOUNT_EMAIL` 環境變數或 JSON 檔案中的 `client_email`）
   - **重要**：必須完整貼上，包括 `@your-project.iam.gserviceaccount.com` 部分
4. **設定權限為「編輯者」**（Editor）
5. **取消勾選「通知人員」**（不需要通知 Service Account）
6. **點擊「傳送」或「完成」**

#### 步驟 3：確認共用設定

1. 在 Google Sheets 的共用設定中，確認 Service Account Email 出現在共用列表中
2. 確認權限顯示為「編輯者」

#### 步驟 4：等待幾秒鐘

Google Sheets 的權限變更可能需要幾秒鐘才會生效。如果剛設定完，請等待 10-30 秒後再試。

#### 步驟 5：檢查環境變數

確認以下環境變數都已正確設定：

```env
GOOGLE_SPREADSHEET_ID=你的試算表ID
GOOGLE_SERVICE_ACCOUNT_EMAIL=你的服務帳號email@專案.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

**重要檢查點**：
- `GOOGLE_SERVICE_ACCOUNT_EMAIL` 必須與 JSON 檔案中的 `client_email` 完全一致
- `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` 必須包含完整的私鑰，包括 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----`

### 常見錯誤

#### ❌ 錯誤 1：Email 輸入錯誤

**症狀**：權限錯誤持續出現

**解決方案**：
- 從 JSON 檔案中複製 `client_email` 欄位的完整值
- 確認沒有多餘的空格或換行符
- 確認 Email 格式正確（包含 `@` 和 `.iam.gserviceaccount.com`）

#### ❌ 錯誤 2：忘記點擊「傳送」

**症狀**：已輸入 Email 但權限錯誤仍然出現

**解決方案**：
- 確認已點擊「傳送」或「完成」按鈕
- 在共用列表中確認 Service Account Email 已出現

#### ❌ 錯誤 3：權限設定為「檢視者」而非「編輯者」

**症狀**：讀取可能成功，但寫入失敗

**解決方案**：
- 將 Service Account 的權限改為「編輯者」

#### ❌ 錯誤 4：環境變數未正確載入

**症狀**：本地開發正常，但部署後失敗（或相反）

**解決方案**：
- **本地開發**：確認 `.env.local` 檔案存在且格式正確
- **Vercel 部署**：在 Vercel Dashboard → Settings → Environment Variables 中確認所有變數都已設定
- 重新部署專案以載入新的環境變數

### 驗證設定

完成上述步驟後，可以嘗試：

1. **重新載入應用程式**
2. **測試讀取功能**（搜尋頁面）
3. **測試寫入功能**（上傳頁面）

如果仍然出現錯誤，請檢查：

1. Service Account Email 是否正確
2. Google Sheets 共用設定是否正確
3. 環境變數是否正確設定
4. 是否已重新部署（如果使用 Vercel）

## 🔴 其他常見錯誤

### 錯誤：`Missing Google Sheets configuration`

**原因**：環境變數未設定

**解決方案**：
- 確認已設定所有必要的環境變數
- 確認環境變數名稱正確（大小寫敏感）

### 錯誤：`Invalid JWT: Token must be a short-lived token`

**原因**：私鑰格式不正確

**解決方案**：
- 確認私鑰包含完整的 `-----BEGIN PRIVATE KEY-----` 和 `-----END PRIVATE KEY-----`
- 確認換行符正確（程式碼會自動處理 `\n`）

### 錯誤：`API keys are not supported by this API`

**原因**：嘗試使用 API Key 進行寫入操作

**解決方案**：
- 確認已設定 Service Account 相關環境變數
- 確認所有操作都使用 Service Account 認證

## 🔴 錯誤：`R2 configuration missing`

### 問題描述

當你看到這個錯誤時，表示缺少 Cloudflare R2 的環境變數設定。

### 解決步驟

#### 步驟 1：確認需要的環境變數

R2 上傳功能需要以下 4 個環境變數：

1. `R2_ACCOUNT_ID` - Cloudflare 帳號 ID
2. `R2_ACCESS_KEY` - R2 存取金鑰
3. `R2_SECRET_KEY` - R2 秘密金鑰
4. `R2_BUCKET` - R2 儲存桶名稱

#### 步驟 2：取得 Cloudflare R2 認證資訊

1. **登入 Cloudflare Dashboard**
2. **前往 R2 頁面**：在左側選單選擇「R2」
3. **建立或選擇儲存桶**：
   - 如果還沒有儲存桶，點擊「建立儲存桶」
   - 記下儲存桶名稱（這就是 `R2_BUCKET`）
4. **取得認證資訊**：
   - 點擊「管理 R2 API Token」
   - 點擊「建立 API Token」
   - 設定權限（建議只給上傳權限）
   - 記下：
     - **Account ID** → `R2_ACCOUNT_ID`
     - **Access Key ID** → `R2_ACCESS_KEY`
     - **Secret Access Key** → `R2_SECRET_KEY`（只會顯示一次，請妥善保管）

#### 步驟 3：設定環境變數

##### 本地開發（`.env.local`）

在專案根目錄建立或編輯 `.env.local` 檔案：

```env
# Cloudflare R2 設定
R2_ACCOUNT_ID=your-account-id
R2_ACCESS_KEY=your-access-key
R2_SECRET_KEY=your-secret-key
R2_BUCKET=your-bucket-name
```

**重要**：
- 檔案名稱必須是 `.env.local`（不是 `.env`）
- 檔案應該在專案根目錄（與 `package.json` 同一層）
- 不要提交這個檔案到 Git（應該已在 `.gitignore` 中）

##### Vercel 部署

1. 前往 **Vercel Dashboard** → 選擇你的專案
2. 前往 **Settings** → **Environment Variables**
3. 添加以下變數：
   - `R2_ACCOUNT_ID` = 你的 Account ID
   - `R2_ACCESS_KEY` = 你的 Access Key
   - `R2_SECRET_KEY` = 你的 Secret Key
   - `R2_BUCKET` = 你的儲存桶名稱
4. 選擇環境（Production、Preview、Development）
5. 點擊「Save」
6. **重新部署專案**以載入新的環境變數

#### 步驟 4：驗證設定

1. **重新啟動開發伺服器**（如果本地開發）
2. **重新部署專案**（如果使用 Vercel）
3. **測試上傳功能**

### 常見錯誤

#### ❌ 錯誤 1：環境變數名稱錯誤

**症狀**：設定後仍然出現配置缺失錯誤

**解決方案**：
- 確認環境變數名稱完全正確（大小寫敏感）
- 確認沒有多餘的空格或引號
- 確認變數值沒有被截斷

#### ❌ 錯誤 2：`.env.local` 檔案位置錯誤

**症狀**：本地開發時環境變數未載入

**解決方案**：
- 確認 `.env.local` 在專案根目錄
- 確認檔案名稱正確（包含開頭的點）
- 重新啟動開發伺服器

#### ❌ 錯誤 3：Vercel 環境變數未重新部署

**症狀**：在 Vercel 設定環境變數後仍然失敗

**解決方案**：
- 在 Vercel Dashboard 中觸發重新部署
- 或推送新的 commit 觸發自動部署

#### ❌ 錯誤 4：Secret Key 遺失

**症狀**：無法取得 Secret Key

**解決方案**：
- Secret Key 只會顯示一次
- 如果遺失，需要刪除舊的 API Token 並建立新的
- 建立新 Token 後，更新環境變數

## 📞 需要幫助？

如果以上步驟都無法解決問題，請檢查：

1. **Google Sheets**：
   - Google Cloud Console 中的 Service Account 是否已啟用
   - Google Sheets API 和 Google Drive API 是否已啟用
   - Service Account 是否有正確的權限範圍

2. **Cloudflare R2**：
   - R2 儲存桶是否存在
   - API Token 是否有效
   - API Token 是否有正確的權限
   - 環境變數是否正確設定

