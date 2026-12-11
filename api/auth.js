import { createHash, timingSafeEqual } from 'crypto'

// 身份驗證工具函數
// 提供多種驗證方式的統一介面

/**
 * 驗證 API Key
 * @param {Object} req - 請求物件
 * @returns {boolean} - 是否通過驗證
 */
export function validateApiKey(req) {
  const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '')
  const validApiKey = process.env.API_KEY
  
  if (!validApiKey) {
    // 如果沒有設定 API_KEY，則不啟用 API Key 驗證
    return true
  }
  
  return apiKey === validApiKey
}

/**
 * 驗證請求來源（Referer/Origin）
 * @param {Object} req - 請求物件
 * @returns {boolean} - 是否通過驗證
 */
export function validateOrigin(req) {
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
  
  // 如果沒有設定 ALLOWED_ORIGIN，則允許所有來源（不建議）
  if (allowedOrigins.length === 0) {
    return true
  }
  
  const origin = req.headers.origin
  const referer = req.headers.referer
  
  // 檢查 Origin header
  if (origin) {
    return allowedOrigins.some(allowed => origin.startsWith(allowed))
  }
  
  // 檢查 Referer header
  if (referer) {
    return allowedOrigins.some(allowed => referer.startsWith(allowed))
  }
  
  // 如果都沒有，可能是直接呼叫 API（非瀏覽器請求）
  // 在這種情況下，可以允許或拒絕，這裡選擇允許（但建議設定 API Key）
  return false
}

/**
 * 驗證請求 IP（基本實作，可配合速率限制）
 * @param {Object} req - 請求物件
 * @returns {string} - 客戶端 IP
 */
export function getClientIP(req) {
  return req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
         req.headers['x-real-ip'] ||
         req.headers['cf-connecting-ip'] || // Cloudflare
         'unknown'
}

/**
 * 綜合驗證函數
 * @param {Object} req - 請求物件
 * @param {Object} options - 驗證選項
 * @returns {{valid: boolean, reason?: string}}
 */
export function validateRequest(req, options = {}) {
  const {
    requireApiKey = false,  // 是否要求 API Key
    requireOrigin = true, // 是否要求 Origin 驗證
    allowDirectAccess = false, // 是否允許直接訪問（無 Origin/Referer）
  } = options
  
  // 1. API Key 驗證（如果要求）
  if (requireApiKey) {
    if (!validateApiKey(req)) {
      return { valid: false, reason: 'Invalid or missing API key' }
    }
  }
  
  // 2. Origin 驗證（如果要求）
  if (requireOrigin) {
    const hasValidOrigin = validateOrigin(req)
    
    // 如果沒有 Origin/Referer，檢查是否允許直接訪問
    const hasOrigin = req.headers.origin || req.headers.referer
    if (!hasOrigin && !allowDirectAccess) {
      return { valid: false, reason: 'Direct API access not allowed. Please use from the web application.' }
    }
    
    if (hasOrigin && !hasValidOrigin) {
      return { valid: false, reason: 'Invalid origin. Request not from allowed domain.' }
    }
  }
  
  return { valid: true }
}

/**
 * 驗證中間件（用於 API handlers）
 * @param {Object} req - 請求物件
 * @param {Object} res - 回應物件
 * @param {Object} options - 驗證選項
 * @returns {boolean} - 是否通過驗證（如果 false，已經發送錯誤回應）
 */
export function authMiddleware(req, res, options = {}) {
  // 處理 OPTIONS 請求（CORS preflight）
  if (req.method === 'OPTIONS') {
    return true
  }
  
  const validation = validateRequest(req, options)
  
  if (!validation.valid) {
    res.status(401).json({
      error: 'Unauthorized',
      message: validation.reason || 'Authentication required',
      hint: process.env.NODE_ENV === 'development' 
        ? 'Set API_KEY or ALLOWED_ORIGIN environment variables'
        : undefined
    })
    return false
  }
  
  return true
}



/**
 * 驗證上傳密碼（寫入 Google Sheets、上傳音檔前呼叫）
 * - 密碼只存在後端環境變數 UPLOAD_PASSWORD，不會出現在前端程式碼
 * - 前端以 X-Upload-Password header 傳送（經 encodeURIComponent，支援中文密碼）
 * - 沒設定 UPLOAD_PASSWORD 時一律拒絕上傳（避免忘了設定就變成誰都能傳）
 * @returns {Promise<boolean>} 是否通過；false 時已送出錯誤回應
 */
export async function checkUploadPassword(req, res) {
  const expected = process.env.UPLOAD_PASSWORD
  if (!expected) {
    res.status(500).json({
      error: '伺服器尚未設定上傳密碼（UPLOAD_PASSWORD），暫時無法上傳',
      code: 'UPLOAD_PASSWORD_NOT_SET'
    })
    return false
  }

  let given = req.headers['x-upload-password']
  if (Array.isArray(given)) given = given[0]
  try {
    given = given != null ? decodeURIComponent(given) : ''
  } catch (_) {
    given = ''
  }

  // 比對雜湊值，並用固定時間比較，避免從回應時間推測密碼
  const hash = (s) => createHash('sha256').update(String(s), 'utf8').digest()
  const ok = given !== '' && timingSafeEqual(hash(given), hash(expected))

  if (!ok) {
    // 密碼錯誤時延遲一下，拖慢暴力猜測
    await new Promise((resolve) => setTimeout(resolve, 800))
    res.status(401).json({ error: '上傳密碼錯誤', code: 'BAD_UPLOAD_PASSWORD' })
    return false
  }
  return true
}
