import { ref } from 'vue'

// 全域資料 store
export const csvData = ref([]) // 包含所有語言的資料，每個項目有 language 欄位
export const vocabulary = ref(new Map()) // 語言 -> Set<單詞>
export const vocabularyList = ref(new Map()) // 語言 -> [單詞列表]（按長度排序）
export const vocabularyMap = ref(new Map()) // 語言 -> Map<單詞, 中文意思>
export const languages = ref([]) // 所有語言的列表

// 解析 CSV 資料
export function parseCSV(text) {
  const lines = text.split('\n')
  if (lines.length < 2) return []

  // 解析標題行
  const headers = lines[0].split(',').map(h => h.replace(/^"|"$/g, ''))
  
  // 解析資料行
  const data = []
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    
    // 處理包含逗號的欄位（用引號包圍的）
    const row = []
    let current = ''
    let inQuotes = false
    
    for (let j = 0; j < lines[i].length; j++) {
      const char = lines[i][j]
      
      if (char === '"') {
        inQuotes = !inQuotes
      } else if (char === ',' && !inQuotes) {
        row.push(current.trim())
        current = ''
      } else {
        current += char
      }
    }
    row.push(current.trim()) // 最後一個欄位
    
    // 移除欄位值中的引號
    const cleanRow = row.map(cell => cell.replace(/^"|"$/g, ''))
    
    if (cleanRow.length === headers.length) {
      const obj = {}
      headers.forEach((header, index) => {
        obj[header] = cleanRow[index]
      })
      data.push(obj)
    }
  }
  
  return data
}

// 提取單詞並建立映射（按語言分組）
export function extractVocabulary() {
  const vocabByLanguage = new Map() // 語言 -> Set<單詞>
  const vocabListByLanguage = new Map() // 語言 -> [單詞列表]
  const vocabMapByLanguage = new Map() // 語言 -> Map<單詞, 中文意思>
  
  csvData.value.forEach(item => {
    const languageText = item['族語'] || ''
    const chineseText = item['中文'] || ''
    const language = item.language || '未知語言'
    
    // 只提取沒有空格的單詞
    if (languageText.trim() && !languageText.includes(' ')) {
      const word = languageText.trim()
      
      // 初始化該語言的資料結構
      if (!vocabByLanguage.has(language)) {
        vocabByLanguage.set(language, new Set())
        vocabListByLanguage.set(language, [])
        vocabMapByLanguage.set(language, new Map())
      }
      
      const vocabSet = vocabByLanguage.get(language)
      const vocabMap = vocabMapByLanguage.get(language)
      
      vocabSet.add(word)
      
      // 建立單詞到中文意思的映射（如果該單詞對應的中文意思還沒有記錄，或記錄更常見的意思）
      if (!vocabMap.has(word) || !vocabMap.get(word)) {
        vocabMap.set(word, chineseText)
      }
    }
  })
  
  // 為每個語言排序單詞列表
  vocabByLanguage.forEach((vocabSet, language) => {
    const sortedList = Array.from(vocabSet).sort((a, b) => b.length - a.length)
    vocabListByLanguage.set(language, sortedList)
  })
  
  vocabulary.value = vocabByLanguage
  vocabularyList.value = vocabListByLanguage
  vocabularyMap.value = vocabMapByLanguage
  
  let totalWords = 0
  vocabByLanguage.forEach((set) => {
    totalWords += set.size
  })
  console.log(`提取了 ${totalWords} 個單詞（跨 ${vocabByLanguage.size} 種語言）`)
}

// 獲取 API 基礎 URL（支援本地開發和生產環境）
function getApiBaseUrl() {
  // 如果設定了環境變數，使用環境變數（本地開發或自定義後端）
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL
  }
  // 否則使用相對路徑（生產環境，Vercel 會自動處理）
  return ''
}

// 獲取 API 請求的 headers（包含可選的 API Key）
function getApiHeaders(additionalHeaders = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...additionalHeaders
  }
  
  // 如果設定了 VITE_API_KEY，自動添加到 header
  const apiKey = import.meta.env.VITE_API_KEY
  if (apiKey) {
    headers['X-API-Key'] = apiKey
    // 或者使用 Authorization header（二選一）
    // headers['Authorization'] = `Bearer ${apiKey}`
  }
  
  return headers
}

// 獲取 Google Sheets 的所有 sheet 資訊（通過後端 API）
async function getSheetsInfo() {
  try {
    const apiBaseUrl = getApiBaseUrl()
    const response = await fetch(`${apiBaseUrl}/api/sheets`, {
      headers: getApiHeaders()
    })
    
    // 檢查 Content-Type 是否是 JSON
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text()
      // 如果收到的是 JavaScript 檔案（本地開發時），拋出明確的錯誤
      if (text.includes('export default') || text.includes('// Vercel')) {
        throw new Error('後端 API 尚未部署。請在 Vercel 部署後再使用，或檢查 API 路由配置。')
      }
      throw new Error(`預期 JSON，但收到：${contentType}`)
    }
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: '無法解析錯誤訊息' }))
      throw new Error(error.error || '無法獲取 sheet 資訊')
    }
    
    const data = await response.json()
    return data.sheets.map(sheet => ({
      sheetId: sheet.properties.sheetId,
      title: sheet.properties.title
    }))
  } catch (error) {
    console.error('獲取 sheet 資訊失敗：', error)
    throw error
  }
}

// 載入單個 sheet 的 CSV 資料（通過後端 API）
async function loadSheetCSV(sheetId, language) {
  try {
    const apiBaseUrl = getApiBaseUrl()
    const response = await fetch(`${apiBaseUrl}/api/sheets`, {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({
        action: 'getSheetData',
        sheetName: language
      })
    })
    
    // 檢查 Content-Type 是否是 JSON
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      const text = await response.text()
      if (text.includes('export default') || text.includes('// Vercel')) {
        throw new Error('後端 API 尚未部署。請在 Vercel 部署後再使用，或檢查 API 路由配置。')
      }
      throw new Error(`預期 JSON，但收到：${contentType}`)
    }
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: '無法解析錯誤訊息' }))
      throw new Error(error.error || `無法載入 ${language} 的資料`)
    }
    
    const result = await response.json()
    const text = result.csv || ''
    const data = parseCSV(text)
    
    // 為每個項目添加語言標記
    return data.map(item => ({
      ...item,
      language: language
    }))
  } catch (error) {
    console.error(`載入 ${language} CSV 失敗：`, error)
    return []
  }
}

// 載入所有語言的 CSV 資料
export async function loadCSV() {
  try {
    // 獲取所有 sheet 資訊
    const sheets = await getSheetsInfo()
    languages.value = sheets.map(s => s.title)
    
    // 載入所有 sheet 的資料
    const allData = []
    for (const sheet of sheets) {
      const sheetData = await loadSheetCSV(sheet.sheetId, sheet.title)
      allData.push(...sheetData)
    }
    
    csvData.value = allData
    extractVocabulary()
    
    return { 
      success: true, 
      count: csvData.value.length,
      languages: languages.value
    }
  } catch (error) {
    console.error('載入 CSV 失敗：', error)
    return { success: false, error: error.message }
  }
}

// 根據單詞查找包含該單詞的所有語料
export function findCorpusByWord(word) {
  if (!word || csvData.value.length === 0) {
    return []
  }
  
  const wordBoundary = /[\s.,;:!?'"()\[\]{}，。、；：！？「」『』（）【】]/
  const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(^|${wordBoundary.source})(${escapedWord})(${wordBoundary.source}|$)`, 'g')
  
  return csvData.value.filter(item => {
    const languageText = item['族語'] || ''
    // 重置正則表達式的 lastIndex，避免 test() 的狀態問題
    regex.lastIndex = 0
    return regex.test(languageText)
  })
}

