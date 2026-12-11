// Vercel Serverless Function：確認上傳密碼是否正確
// POST /api/upload-auth（header: X-Upload-Password）
// 正確：200 { ok: true }；錯誤：401；伺服器沒設定密碼：500

import { authMiddleware, checkUploadPassword } from './auth.js'

export default async function handler(req, res) {
  if (!authMiddleware(req, res, {
    requireApiKey: false,
    requireOrigin: true,
    allowDirectAccess: false,
  })) {
    return
  }

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '').split(',').filter(Boolean)
  const origin = req.headers.origin
  const corsOrigin = allowedOrigins.length > 0 && allowedOrigins.includes(origin)
    ? origin
    : (allowedOrigins[0] || '*')
  res.setHeader('Access-Control-Allow-Origin', corsOrigin)
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-Key, Authorization, X-Upload-Password')
  res.setHeader('Vary', 'Origin')
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST', 'OPTIONS'])
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!(await checkUploadPassword(req, res))) return
  return res.status(200).json({ ok: true })
}
