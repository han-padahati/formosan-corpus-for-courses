// Vercel Edge Middleware
// 這是一個額外的安全層，在請求到達 Serverless Functions 之前進行驗證
// 優點：更快的回應、更早的過濾、減輕函數負擔

export default function middleware(request) {
  try {
    // 獲取請求 URL
    const url = new URL(request.url)
    
    // 只對 API 路由進行驗證
    if (!url.pathname.startsWith('/api/')) {
      return // 允許通過
    }

    // 獲取允許的來源
    const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
    
    // 如果沒有設定 ALLOWED_ORIGIN，跳過驗證（不建議，但允許）
    if (allowedOrigins.length === 0) {
      return // 允許通過（但你應該在環境變數中設定）
    }

    const origin = request.headers.get('origin')
    const referer = request.headers.get('referer')
    
    // 驗證 Origin 或 Referer
    const isValidOrigin = origin && allowedOrigins.some(allowed => origin.startsWith(allowed))
    const isValidReferer = referer && allowedOrigins.some(allowed => referer.startsWith(allowed))
    
    // 如果有 Origin 或 Referer，必須匹配允許的來源
    if (origin || referer) {
      if (!isValidOrigin && !isValidReferer) {
        return new Response(
          JSON.stringify({ 
            error: 'Forbidden',
            message: 'Request not from allowed origin'
          }),
          {
            status: 403,
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      }
    }
    
    // 驗證 API Key（如果設定了）
    const apiKey = request.headers.get('x-api-key') || 
                   request.headers.get('authorization')?.replace('Bearer ', '')
    const validApiKey = process.env.API_KEY
    
    if (validApiKey) {
      if (!apiKey || apiKey !== validApiKey) {
        return new Response(
          JSON.stringify({ 
            error: 'Unauthorized',
            message: 'Invalid or missing API key'
          }),
          {
            status: 401,
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )
      }
    }
    
    // 通過驗證，允許繼續
    return
  } catch (error) {
    // 如果 middleware 發生錯誤，記錄並允許通過（避免阻擋所有請求）
    console.error('Middleware error:', error)
    return // 允許通過，讓 API 處理驗證
  }
}

// 設定 middleware 要處理的路徑
export const config = {
  matcher: '/api/:path*',
}

