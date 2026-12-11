// Vercel Serverless Function for Google Sheets API
// 此檔案需要部署到 Vercel 的 api/ 資料夾
// 需要安裝：npm install googleapis

import { google } from 'googleapis'
import { authMiddleware, checkUploadPassword } from './auth.js'

let authClient = null

// 初始化 Google Sheets API 認證
function getAuthClient() {
  if (!authClient) {
    const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID
    const SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
    const SERVICE_ACCOUNT_PRIVATE_KEY = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY

    if (!SPREADSHEET_ID || !SERVICE_ACCOUNT_EMAIL || !SERVICE_ACCOUNT_PRIVATE_KEY) {
      throw new Error('Missing Google Sheets configuration. Please set GOOGLE_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY environment variables.')
    }

    // 使用 Service Account 進行認證
    authClient = new google.auth.JWT(
      SERVICE_ACCOUNT_EMAIL,
      null,
      SERVICE_ACCOUNT_PRIVATE_KEY.replace(/\\n/g, '\n'), // 處理換行符
      [
        'https://www.googleapis.com/auth/spreadsheets',
        'https://www.googleapis.com/auth/drive.readonly'
      ]
    )
  }
  return authClient
}

export default async function handler(req, res) {
  // 身份驗證
  // 選項說明：
  // - requireApiKey: false - 如果設定了 API_KEY，則需要驗證；否則不要求
  // - requireOrigin: true - 要求請求來自允許的來源（透過 ALLOWED_ORIGIN）
  // - allowDirectAccess: false - 不允許直接訪問（無 Origin/Referer）
  if (!authMiddleware(req, res, {
    requireApiKey: false, // 可以改為 true 以強制要求 API Key
    requireOrigin: true,
    allowDirectAccess: false
  })) {
    return // 已經發送錯誤回應
  }

  // 設定 CORS
  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
  const origin = req.headers.origin
  const corsOrigin = allowedOrigins.length > 0 && allowedOrigins.includes(origin)
    ? origin
    : (allowedOrigins[0] || '*')
  
  res.setHeader('Access-Control-Allow-Origin', corsOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization, X-Upload-Password')
  res.setHeader('Access-Control-Allow-Credentials', 'true')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  const SPREADSHEET_ID = process.env.GOOGLE_SPREADSHEET_ID

  if (!SPREADSHEET_ID) {
    return res.status(500).json({ error: 'Server configuration error: GOOGLE_SPREADSHEET_ID is missing' })
  }

  if (req.method === 'GET') {
    // 獲取所有 sheet 資訊（使用 Service Account 認證）
    try {
      // 使用 Service Account 認證
      const auth = getAuthClient()
      await auth.authorize()

      const sheets = google.sheets({ version: 'v4', auth })
      
      const response = await sheets.spreadsheets.get({
        spreadsheetId: SPREADSHEET_ID,
        fields: 'sheets.properties(sheetId,title)'
      })

      res.json(response.data)
    } catch (error) {
      console.error('Sheets API error:', error)
      
      // 提供更詳細的錯誤訊息
      let errorMessage = error.message || 'Failed to fetch sheets'
      let errorDetails = error.response?.data || null
      
      if (errorMessage.includes('does not have permission') || errorMessage.includes('permission')) {
        const SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
        errorMessage = `權限錯誤：Service Account 沒有存取 Google Sheets 的權限。\n\n請確認：\n1. 已將 Service Account Email (${SERVICE_ACCOUNT_EMAIL}) 加入 Google Sheets 的共用設定\n2. Service Account 的權限設定為「編輯者」\n3. 已點擊「傳送」完成共用設定`
        errorDetails = {
          serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
          spreadsheetId: SPREADSHEET_ID,
          originalError: error.response?.data || error.message
        }
      }
      
      res.status(500).json({ 
        error: errorMessage,
        details: errorDetails
      })
    }
  } else if (req.method === 'POST') {
    const { action } = req.body

    if (action === 'getSheetData') {
      // 讀取指定 sheet 的資料（使用 Service Account 認證）
      try {
        const { sheetName } = req.body

        if (!sheetName) {
          return res.status(400).json({ error: 'Missing sheetName' })
        }

        // 使用 Service Account 認證
        const auth = getAuthClient()
        await auth.authorize()

        const sheets = google.sheets({ version: 'v4', auth })
        
        // 讀取整個 sheet 的資料
        const response = await sheets.spreadsheets.values.get({
          spreadsheetId: SPREADSHEET_ID,
          range: `${sheetName}!A:Z` // 讀取 A 到 Z 欄
        })

        // 轉換為 CSV 格式（與原本的 CSV URL 格式一致）
        const values = response.data.values || []
        if (values.length === 0) {
          return res.json({ csv: '' })
        }

        // 將資料轉換為 CSV 字串
        const csv = values.map(row => {
          return row.map(cell => {
            // 處理包含逗號、引號或換行的欄位
            const cellStr = String(cell || '')
            if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
              return `"${cellStr.replace(/"/g, '""')}"`
            }
            return cellStr
          }).join(',')
        }).join('\n')

        res.json({ csv })
      } catch (error) {
        console.error('Get sheet data error:', error)
        
        // 提供更詳細的錯誤訊息
        let errorMessage = error.message || 'Failed to get sheet data'
        let errorDetails = error.response?.data || null
        
        if (errorMessage.includes('does not have permission') || errorMessage.includes('permission')) {
          const SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
          errorMessage = `權限錯誤：Service Account 沒有存取 Google Sheets 的權限。\n\n請確認：\n1. 已將 Service Account Email (${SERVICE_ACCOUNT_EMAIL}) 加入 Google Sheets 的共用設定\n2. Service Account 的權限設定為「編輯者」\n3. 已點擊「傳送」完成共用設定`
          errorDetails = {
            serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
            spreadsheetId: SPREADSHEET_ID,
            sheetName: req.body.sheetName,
            originalError: error.response?.data || error.message
          }
        }
        
        res.status(500).json({ 
          error: errorMessage,
          details: errorDetails
        })
      }
    } else if (action === 'append' || !action) {
      // 寫入資料需要上傳密碼
      if (!(await checkUploadPassword(req, res))) return
      // Append 資料到 Google Sheets（使用 OAuth2 Service Account）
      try {
        const { sheetName, values } = req.body

        if (!sheetName || !values || !Array.isArray(values)) {
          return res.status(400).json({ error: 'Invalid request body' })
        }

        // 使用 Service Account 認證
        const auth = getAuthClient()
        await auth.authorize()

        const sheets = google.sheets({ version: 'v4', auth })
        
        const response = await sheets.spreadsheets.values.append({
          spreadsheetId: SPREADSHEET_ID,
          range: `${sheetName}!A:E`, // 指定範圍
          valueInputOption: 'RAW',
          insertDataOption: 'INSERT_ROWS',
          resource: {
            values: values
          }
        })

        res.json({
          success: true,
          updatedCells: response.data.updates?.updatedCells || 0,
          updatedRows: response.data.updates?.updatedRows || 0
        })
      } catch (error) {
        console.error('Sheets append error:', error)
        
        // 提供更詳細的錯誤訊息
        let errorMessage = error.message || 'Failed to append data'
        let errorDetails = error.response?.data || null
        
        if (errorMessage.includes('does not have permission') || errorMessage.includes('permission')) {
          const SERVICE_ACCOUNT_EMAIL = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
          errorMessage = `權限錯誤：Service Account 沒有存取 Google Sheets 的權限。\n\n請確認：\n1. 已將 Service Account Email (${SERVICE_ACCOUNT_EMAIL}) 加入 Google Sheets 的共用設定\n2. Service Account 的權限設定為「編輯者」\n3. 已點擊「傳送」完成共用設定`
          errorDetails = {
            serviceAccountEmail: SERVICE_ACCOUNT_EMAIL,
            spreadsheetId: SPREADSHEET_ID,
            sheetName: req.body.sheetName,
            originalError: error.response?.data || error.message
          }
        }
        
        res.status(500).json({ 
          error: errorMessage,
          details: errorDetails
        })
      }
    } else {
      return res.status(400).json({ error: 'Invalid action' })
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST', 'OPTIONS'])
    res.status(405).json({ error: 'Method not allowed' })
  }
}

