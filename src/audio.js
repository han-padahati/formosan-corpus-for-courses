// 音檔路徑工具：Search、VocabularyDetail、Upload 共用，確保三處產生的檔名一致
// 音檔透過後端 /api/audio-url 取得臨時簽章網址（bucket 不需公開）
const API_BASE = import.meta.env.VITE_API_BASE_URL || ''

// 把檔名中不能用的字元換成底線：
// - ' （族語的喉塞音符號）
// - 檔案系統不允許的 / \ : * ? " < > |（原始音檔匯出時半形 ? 已被換成 _）
function cleanPart(value, { trim }) {
  const s = (value != null ? String(value) : '').replace(/['\/\\:*?"<>|]/g, '_')
  return trim ? s.trim() : s
}

// 取第一個有值的欄位（Excel 可用「秒數」或「時間」）
function fieldOf(item, keys) {
  for (const k of keys) {
    const v = item[k]
    if (v != null && String(v).trim() !== '') return v
  }
  return ''
}

// 秒數四捨五入成整數；沒有秒數時回傳 null
export function roundSeconds(value) {
  const s = value != null ? String(value).trim() : ''
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? Math.round(n) : null
}

export function getSeconds(item) {
  return roundSeconds(fieldOf(item, ['秒數', '時間']))
}

// 標準檔名：音檔名稱_族語_中文_秒數(四捨五入).wav
// 上傳到 R2 時一律用這個名稱
function buildFileName(item, seconds) {
  const c = (key) => cleanPart(item[key], { trim: true })
  return `${c('音檔名稱')}_${c('族語')}_${c('中文')}_${seconds}.wav`
}

// 缺少秒數時回傳 null
export function generateAudioFileName(item) {
  const sec = getSeconds(item)
  return sec == null ? null : buildFileName(item, sec)
}

// 比對本機音檔用：切音時檔名的秒數常是無條件捨去（或差 1 秒），
// 所以依序接受「四捨五入、少 1 秒、多 1 秒」三種檔名。
export function localAudioFileNameCandidates(item) {
  const sec = getSeconds(item)
  if (sec == null) return []
  return [sec, sec - 1, sec + 1].filter((n) => n >= 0).map((n) => buildFileName(item, n))
}

// 舊格式（音檔名稱_中文_族語_筆記.wav），只用於播放已經上傳的舊音檔
function buildLegacyFileName(item, trim) {
  const c = (key) => cleanPart(item[key], { trim })
  return `${c('音檔名稱')}_${c('中文')}_${c('族語')}_${c('筆記')}.wav`
}

// 播放時要嘗試的檔名：先試新格式，再試舊格式（去空白／保留空白）
export function getAudioCandidateNames(item) {
  const names = []
  const current = generateAudioFileName(item)
  if (current) names.push(current)
  names.push(buildLegacyFileName(item, true), buildLegacyFileName(item, false))
  return [...new Set(names)]
}

export function hasAudio(item) {
  return !!(item['音檔名稱'] && String(item['音檔名稱']).trim())
}

// 簽章網址快取：同一個音檔在網址過期前不必重複向後端要
const urlCache = new Map() // key -> { url, expiresAt }

async function fetchSignedUrl(names) {
  const cacheKey = names.join('\n')
  const cached = urlCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.url

  const params = new URLSearchParams()
  names.forEach((n) => params.append('name', n))

  const headers = {}
  if (import.meta.env.VITE_API_KEY) headers['X-API-Key'] = import.meta.env.VITE_API_KEY

  const response = await fetch(`${API_BASE}/api/audio-url?${params}`, { headers })
  if (response.status === 404) {
    throw new Error(`找不到音檔：${names[0]}`)
  }
  if (!response.ok) {
    let message = `HTTP ${response.status}`
    try { message = (await response.json()).error || message } catch (_) {}
    throw new Error(`取得音檔網址失敗：${message}`)
  }
  const { url, expiresIn } = await response.json()
  // 提早一分鐘視為過期，避免播放到一半網址失效
  urlCache.set(cacheKey, { url, expiresAt: Date.now() + Math.max(expiresIn - 60, 30) * 1000 })
  return url
}

// 取得簽章網址並載入音檔，可以播放時 resolve 一個 Audio 物件
export async function loadPlayableAudio(item) {
  const url = await fetchSignedUrl(getAudioCandidateNames(item))
  return new Promise((resolve, reject) => {
    const audio = new Audio()
    const onReady = () => { cleanup(); resolve(audio) }
    const onError = () => { cleanup(); reject(new Error('音檔載入失敗')) }
    const cleanup = () => {
      audio.removeEventListener('canplay', onReady)
      audio.removeEventListener('error', onError)
    }
    audio.addEventListener('canplay', onReady)
    audio.addEventListener('error', onError)
    audio.preload = 'auto'
    audio.src = url
  })
}
