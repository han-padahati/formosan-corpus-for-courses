<template>
  <div class="container">
    <div class="upload-section">
      <h2>上傳語料資料</h2>

      <!-- 上傳密碼 -->
      <div v-if="!passwordVerified" class="upload-card password-card">
        <h3>請輸入上傳密碼</h3>
        <form @submit.prevent="verifyPassword" class="password-form">
          <input
            v-model="passwordInput"
            type="password"
            class="password-input"
            placeholder="上傳密碼"
            autocomplete="current-password"
            :disabled="isVerifyingPassword"
          />
          <button type="submit" class="upload-button" :disabled="!passwordInput || isVerifyingPassword">
            <span v-if="isVerifyingPassword">確認中...</span>
            <span v-else>確認</span>
          </button>
        </form>
        <div v-if="passwordError" class="status error">{{ passwordError }}</div>
      </div>

      <template v-else>
      <div class="password-bar">
        已驗證上傳密碼
        <button type="button" class="logout-button" @click="logoutPassword" :disabled="isUploading">登出</button>
      </div>

      <!-- 測試區域 -->
      <div class="test-section">
        <h3> 測試功能</h3>
        <div class="test-cards">
          <!-- 測試：單獨上傳 Excel -->
          <div class="test-card">
            <h4>測試：單獨上傳 Excel</h4>
            <select v-model="testExcelLanguage" class="language-select" :disabled="isTestExcelUploading">
              <option value="">請選擇語言</option>
              <option v-for="lang in availableLanguages" :key="lang" :value="lang">{{ lang }}</option>
            </select>
            <input
              type="file"
              accept=".xlsx"
              @change="handleTestExcelUpload"
              ref="testExcelInput"
              class="file-input"
              id="test-excel-upload"
              :disabled="!testExcelLanguage || isTestExcelUploading"
            />
            <label 
              for="test-excel-upload" 
              class="file-label"
              :class="{ disabled: !testExcelLanguage || isTestExcelUploading }"
            >
              <span v-if="!testExcelFile">選擇 Excel 檔案</span>
              <span v-else>{{ testExcelFile.name }}</span>
            </label>
            <button
              @click="handleTestExcelOnly"
              :disabled="!testExcelFile || !testExcelLanguage || isTestExcelUploading"
              class="test-button"
            >
              <span v-if="isTestExcelUploading">上傳中...</span>
              <span v-else>上傳 Excel 到 Google Sheets</span>
            </button>
            <div v-if="testExcelStatus" :class="['test-status', testExcelStatus.type]">
              {{ testExcelStatus.message }}
            </div>
          </div>

          <!-- 測試：單獨上傳音檔 -->
          <div class="test-card">
            <h4>測試：單獨上傳音檔</h4>
            <input
              type="file"
              accept=".wav"
              @change="handleTestAudioUpload"
              ref="testAudioInput"
              class="file-input"
              id="test-audio-upload"
              :disabled="isTestAudioUploading"
            />
            <label 
              for="test-audio-upload" 
              class="file-label"
              :class="{ disabled: isTestAudioUploading }"
            >
              <span v-if="testAudioFiles.length === 0">選擇音檔（可多選）</span>
              <span v-else>已選擇 {{ testAudioFiles.length }} 個音檔</span>
            </label>
            <button
              @click="handleTestAudioOnly"
              :disabled="testAudioFiles.length === 0 || isTestAudioUploading"
              class="test-button"
            >
              <span v-if="isTestAudioUploading">上傳中...</span>
              <span v-else>上傳音檔到 R2</span>
            </button>
            <div v-if="testAudioStatus" :class="['test-status', testAudioStatus.type]">
              {{ testAudioStatus.message }}
            </div>
          </div>
        </div>
      </div>

      <hr class="divider" />

      <!-- Excel 檔案上傳 -->
      <div class="upload-card">
        <h3>1. 選擇目標語言</h3>
        <select v-model="selectedLanguage" class="language-select" :disabled="isUploading">
          <option value="">請選擇語言</option>
          <option v-for="lang in availableLanguages" :key="lang" :value="lang">{{ lang }}</option>
        </select>
      </div>

      <div class="upload-card">
        <h3>2. 上傳 Excel 檔案 (.xlsx)</h3>
        <input
          type="file"
          accept=".xlsx"
          @change="handleExcelUpload"
          ref="excelInput"
          class="file-input"
          id="excel-upload"
          :disabled="!selectedLanguage || isUploading"
        />
        <label 
          for="excel-upload" 
          class="file-label"
          :class="{ disabled: !selectedLanguage || isUploading }"
        >
          <span v-if="!excelFile">選擇 Excel 檔案</span>
          <span v-else>{{ excelFile.name }}</span>
        </label>
      </div>

      <!-- 音檔上傳 -->
      <div class="upload-card">
        <h3>3. 上傳音檔 (.wav)</h3>
        <input
          type="file"
          accept=".wav"
          @change="handleAudioUpload"
          ref="audioInput"
          class="file-input"
          id="audio-upload"
          multiple
        />
        <label for="audio-upload" class="file-label">
          選擇音檔（可多選）
        </label>
        <div v-if="audioFiles.length > 0" class="audio-list">
          <div class="audio-count">已選擇 {{ audioFiles.length }} 個音檔</div>
        </div>
      </div>

      <!-- 預覽和驗證 -->
      <div v-if="excelData.length > 0" class="preview-section">
        <h3>4. 預覽和驗證</h3>
        
        <div class="validation-summary">
          <div class="summary-item">
            <span class="summary-label">Excel 資料筆數：</span>
            <span class="summary-value">{{ excelData.length }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">已上傳音檔數：</span>
            <span class="summary-value">{{ audioFiles.length }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">匹配的音檔數：</span>
            <span class="summary-value" :class="{ error: matchedCount < excelData.length }">
              {{ matchedCount }} / {{ excelData.length }}
            </span>
          </div>
        </div>

        <div class="preview-table-container">
          <table class="preview-table">
            <thead>
              <tr>
                <th>音檔名稱</th>
                <th>中文</th>
                <th>族語</th>
                <th>筆記</th>
                <th>時間</th>
                <th>音檔狀態</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, index) in excelData"
                :key="index"
                :class="{ 'missing-audio': !row.hasAudioFile }"
              >
                <td>{{ row['音檔名稱'] }}</td>
                <td>{{ row['中文'] }}</td>
                <td>{{ row['族語'] }}</td>
                <td>{{ row['筆記'] }}</td>
                <td>{{ row['時間'] }}</td>
                <td>
                  <span v-if="row.hasAudioFile" class="status-badge success" :title="row.matchedFileName">✓ 有音檔</span>
                  <span v-else class="status-badge error" :title="row.expectedAudioFile || ''">✗ {{ row.problem || '缺少音檔' }}</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="unmatchedAudioFiles.length > 0" class="unmatched-audio">
          <strong>以下 {{ unmatchedAudioFiles.length }} 個音檔沒有對應到任何一列，不會上傳：</strong>
          <ul>
            <li v-for="name in unmatchedAudioFiles" :key="name">{{ name }}</li>
          </ul>
        </div>
      </div>

      <!-- 上傳按鈕 -->
      <div v-if="excelData.length > 0" class="upload-actions">
        <button
          @click="handleUpload"
          :disabled="isUploading || !canUpload"
          class="upload-button"
          :class="{ disabled: !canUpload || isUploading }"
        >
          <span v-if="isUploading">上傳中...</span>
          <span v-else>確認上傳</span>
        </button>
        <button
          @click="resetUpload"
          class="reset-button"
          :disabled="isUploading"
        >
          重新選擇
        </button>
      </div>

      <!-- 狀態訊息 -->
      <div v-if="uploadStatus" :class="['status', uploadStatus.type]">
        {{ uploadStatus.message }}
      </div>
      </template>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import * as XLSX from 'xlsx'
import { languages, loadCSV } from '../store'
import { generateAudioFileName, localAudioFileNameCandidates } from '../audio'

export default {
  name: 'Upload',
  setup() {
    const excelFile = ref(null)
    const excelData = ref([])
    const audioFiles = ref([])
    const audioFileMap = ref(new Map()) // 音檔名稱 -> File 物件
    const unmatchedAudioFiles = ref([]) // 選了但沒有對應到任何一列的音檔

    // ===== 上傳密碼 =====
    // 密碼只在後端（UPLOAD_PASSWORD）比對；前端暫存在這個分頁的 sessionStorage，關掉分頁就清除
    const PASSWORD_KEY = 'uploadPassword'
    const readStoredPassword = () => {
      try { return sessionStorage.getItem(PASSWORD_KEY) || '' } catch (_) { return '' }
    }
    const uploadPassword = ref(readStoredPassword())
    const passwordVerified = ref(false)
    const passwordInput = ref('')
    const passwordError = ref('')
    const isVerifyingPassword = ref(false)

    // 所有寫入 API（Sheets 附加、R2 上傳）共用的 headers
    function getUploadHeaders(password = uploadPassword.value) {
      const headers = { 'Content-Type': 'application/json' }
      const apiKey = import.meta.env.VITE_API_KEY
      if (apiKey) headers['X-API-Key'] = apiKey
      // header 只能放 ASCII，所以先編碼（支援中文密碼）
      if (password) headers['X-Upload-Password'] = encodeURIComponent(password)
      return headers
    }

    async function checkPasswordWithServer(password) {
      const response = await fetch(`${getApiBaseUrl()}/api/upload-auth`, {
        method: 'POST',
        headers: getUploadHeaders(password)
      })
      if (response.ok) return { ok: true }
      const data = await response.json().catch(() => ({}))
      return { ok: false, message: data.error || `驗證失敗（HTTP ${response.status}）` }
    }

    async function verifyPassword() {
      if (!passwordInput.value || isVerifyingPassword.value) return
      isVerifyingPassword.value = true
      passwordError.value = ''
      try {
        const result = await checkPasswordWithServer(passwordInput.value)
        if (result.ok) {
          uploadPassword.value = passwordInput.value
          try { sessionStorage.setItem(PASSWORD_KEY, passwordInput.value) } catch (_) {}
          passwordVerified.value = true
          passwordInput.value = ''
        } else {
          passwordError.value = result.message
        }
      } catch (error) {
        passwordError.value = `無法連線到伺服器：${error.message}`
      } finally {
        isVerifyingPassword.value = false
      }
    }

    function logoutPassword(message = '') {
      uploadPassword.value = ''
      passwordVerified.value = false
      try { sessionStorage.removeItem(PASSWORD_KEY) } catch (_) {}
      passwordError.value = message
    }

    // 上傳途中密碼失效（例如後台改了密碼）時，回到輸入密碼畫面
    function handleAuthFailure(response, error) {
      if (response.status === 401 && error && error.code === 'BAD_UPLOAD_PASSWORD') {
        logoutPassword('上傳密碼錯誤或已變更，請重新輸入')
      }
    }
    const isUploading = ref(false)
    const uploadStatus = ref(null)
    const excelInput = ref(null)
    const audioInput = ref(null)
    const selectedLanguage = ref('')
    const availableLanguages = ref([])

    // 測試功能相關狀態
    const testExcelFile = ref(null)
    const testExcelData = ref([])
    const testExcelLanguage = ref('')
    const isTestExcelUploading = ref(false)
    const testExcelStatus = ref(null)
    const testExcelInput = ref(null)
    
    const testAudioFiles = ref([])
    const isTestAudioUploading = ref(false)
    const testAudioStatus = ref(null)
    const testAudioInput = ref(null)

    // 載入可用的語言列表
    onMounted(async () => {
      // 同一分頁先前驗證過的密碼，自動再確認一次
      if (uploadPassword.value) {
        checkPasswordWithServer(uploadPassword.value)
          .then((r) => { if (r.ok) passwordVerified.value = true; else logoutPassword() })
          .catch(() => {})
      }
      if (languages.value.length === 0) {
        await loadCSV()
      }
      availableLanguages.value = languages.value
    })

    // 統一欄位名稱：Excel 可用「註解」代替「筆記」、「秒數」代替「時間」
    // 並記下 Excel 裡的列號，方便顯示錯誤
    function normalizeRow(row) {
      const out = { ...row, excelRow: (row.__rowNum__ ?? 0) + 1 }
      const has = (k) => out[k] != null && String(out[k]).trim() !== ''
      if (!has('筆記') && has('註解')) out['筆記'] = out['註解']
      if (!has('時間') && has('秒數')) out['時間'] = out['秒數']
      return out
    }

    // 處理 Excel 檔案上傳
    function handleExcelUpload(event) {
      const file = event.target.files[0]
      if (!file) return

      excelFile.value = file
      
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result)
          const workbook = XLSX.read(data, { type: 'array' })
          
          // 讀取第一個 sheet
          const firstSheetName = workbook.SheetNames[0]
          const worksheet = workbook.Sheets[firstSheetName]
          const jsonData = XLSX.utils.sheet_to_json(worksheet)
          
          // 驗證並處理資料
          // 族語和中文都空白的列（例如只剩秒數的殘留列）直接略過
          const isBlank = (r) => !['族語', '中文'].some(k => r[k] != null && String(r[k]).trim() !== '')
          const skippedRows = jsonData.filter(isBlank).map(r => (r.__rowNum__ ?? 0) + 1)

          excelData.value = jsonData.filter(r => !isBlank(r)).map(raw => {
            const row = normalizeRow(raw)
            return {
              ...row,
              expectedAudioFile: generateAudioFileName(row), // 上傳到 R2 的標準檔名
              matchedFileName: null, // 本機實際對應到的音檔
              hasAudioFile: false,
              problem: ''
            }
          })
          
          // 重新驗證音檔匹配
          validateAudioFiles()
          
          uploadStatus.value = {
            type: 'success',
            message: `成功讀取 ${excelData.value.length} 筆資料` +
              (skippedRows.length > 0 ? `（略過族語和中文都空白的第 ${skippedRows.join('、')} 列）` : '')
          }
        } catch (error) {
          console.error('讀取 Excel 失敗：', error)
          uploadStatus.value = {
            type: 'error',
            message: `讀取 Excel 失敗：${error.message}`
          }
        }
      }
      reader.readAsArrayBuffer(file)
    }

    // 處理音檔上傳
    function handleAudioUpload(event) {
      const files = Array.from(event.target.files)
      audioFiles.value = files
      
      // 建立檔名到檔案的映射
      audioFileMap.value.clear()
      files.forEach(file => {
        audioFileMap.value.set(file.name, file)
      })
      
      // 驗證 Excel 資料是否都有對應的音檔
      validateAudioFiles()
    }

    // 驗證音檔匹配
    // 標準檔名：音檔名稱_族語_中文_秒數(四捨五入).wav
    // 本機檔名的秒數可以差 1 秒（切音時常是無條件捨去），上傳時會改成標準檔名
    function validateAudioFiles() {
      const claimed = new Map() // 本機檔名 -> Excel 列號
      const expectedCount = new Map() // 標準檔名 -> 出現次數
      excelData.value.forEach(row => {
        if (row.expectedAudioFile) {
          expectedCount.set(row.expectedAudioFile, (expectedCount.get(row.expectedAudioFile) || 0) + 1)
        }
      })

      excelData.value.forEach(row => {
        row.matchedFileName = null
        row.hasAudioFile = false
        row.problem = ''

        if (!row['音檔名稱'] || !String(row['音檔名稱']).trim()) {
          row.problem = '缺少音檔名稱'
          return
        }
        if (!row.expectedAudioFile) {
          row.problem = '缺少秒數'
          return
        }
        if (expectedCount.get(row.expectedAudioFile) > 1) {
          row.problem = 'Excel 中有重複的列（檔名相同）'
          return
        }
        const found = localAudioFileNameCandidates(row).filter(name => audioFileMap.value.has(name))
        if (found.length === 0) {
          row.problem = '缺少音檔'
          return
        }
        if (found.length > 1) {
          row.problem = `有多個音檔符合：${found.join('、')}`
          return
        }
        if (claimed.has(found[0])) {
          row.problem = `音檔已對應到第 ${claimed.get(found[0])} 列`
          return
        }
        claimed.set(found[0], row.excelRow)
        row.matchedFileName = found[0]
        row.hasAudioFile = true
      })

      unmatchedAudioFiles.value = audioFiles.value
        .map(f => f.name)
        .filter(name => !claimed.has(name))
    }

    // 計算匹配的音檔數量
    const matchedCount = computed(() => {
      return excelData.value.filter(row => row.hasAudioFile).length
    })

    // 是否可以上傳
    const canUpload = computed(() => {
      return matchedCount.value === excelData.value.length && excelData.value.length > 0
    })

    // 獲取 API 基礎 URL（支援本地開發和生產環境）
    function getApiBaseUrl() {
      // 如果設定了環境變數，使用環境變數（本地開發或自定義後端）
      if (import.meta.env.VITE_API_BASE_URL) {
        return import.meta.env.VITE_API_BASE_URL
      }
      // 否則使用相對路徑（生產環境，Vercel 會自動處理）
      return ''
    }

    // 上傳到 Google Sheets（通過後端 API）
    async function uploadToGoogleSheets(sheetName) {
      // 準備資料（轉換為 Google Sheets API 格式）
      const values = excelData.value.map(row => [
        row['音檔名稱'] || '',
        row['中文'] || '',
        row['族語'] || '',
        row['筆記'] || '',
        row['時間'] || ''
      ])
      
      // 通過後端 API 上傳
      const apiBaseUrl = getApiBaseUrl()
      const headers = getUploadHeaders()
      
      const response = await fetch(`${apiBaseUrl}/api/sheets`, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          sheetName: sheetName,
          values: values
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
        handleAuthFailure(response, error)
        throw new Error(error.error || '上傳到 Google Sheets 失敗')
      }
      
      return await response.json()
    }

    // 上傳單個音檔到 Cloudflare R2（通過後端 API）
    async function uploadToR2(file, fileName) {
      try {
        // 將檔案轉換為 base64
        const arrayBuffer = await file.arrayBuffer()
        const base64 = btoa(
          new Uint8Array(arrayBuffer).reduce(
            (data, byte) => data + String.fromCharCode(byte),
            ''
          )
        )
        
        // 通過後端 API 上傳
        const apiBaseUrl = getApiBaseUrl()
        const headers = getUploadHeaders()
        
        const response = await fetch(`${apiBaseUrl}/api/r2-upload`, {
          method: 'POST',
          headers: headers,
          body: JSON.stringify({
            fileName: fileName,
            fileContent: base64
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
          handleAuthFailure(response, error)
          throw new Error(error.error || `上傳音檔 ${fileName} 失敗`)
        }
        
        return await response.json()
      } catch (error) {
        console.error(`上傳音檔 ${fileName} 失敗：`, error)
        throw error
      }
    }

    // 主上傳函數
    async function handleUpload() {
      if (!canUpload.value || isUploading.value || !selectedLanguage.value) return
      
      isUploading.value = true
      uploadStatus.value = {
        type: 'loading',
        message: '開始上傳...'
      }
      
      try {
        // 1. 上傳 Excel 資料到 Google Sheets
        uploadStatus.value = {
          type: 'loading',
          message: `正在上傳 Excel 資料到 Google Sheets（${selectedLanguage.value}）...`
        }
        
        await uploadToGoogleSheets(selectedLanguage.value)
        
        // 2. 上傳音檔到 Cloudflare R2
        uploadStatus.value = {
          type: 'loading',
          message: `正在上傳 ${audioFiles.value.length} 個音檔到 Cloudflare R2...`
        }
        
        let uploadedCount = 0
        for (const row of excelData.value) {
          if (row.hasAudioFile) {
            const audioFile = audioFileMap.value.get(row.matchedFileName)
            await uploadToR2(audioFile, row.expectedAudioFile) // 以標準檔名存到 R2
            uploadedCount++
            
            uploadStatus.value = {
              type: 'loading',
              message: `已上傳 ${uploadedCount} / ${audioFiles.value.length} 個音檔...`
            }
          }
        }
        
        uploadStatus.value = {
          type: 'success',
          message: `上傳完成！已新增 ${excelData.value.length} 筆資料和 ${uploadedCount} 個音檔。`
        }
        
        // 3 秒後清除狀態
        setTimeout(() => {
          uploadStatus.value = null
          resetUpload()
        }, 5000)
        
      } catch (error) {
        console.error('上傳失敗：', error)
        uploadStatus.value = {
          type: 'error',
          message: `上傳失敗：${error.message}`
        }
      } finally {
        isUploading.value = false
      }
    }

    // 重置上傳
    function resetUpload() {
      excelFile.value = null
      excelData.value = []
      audioFiles.value = []
      audioFileMap.value.clear()
      unmatchedAudioFiles.value = []
      uploadStatus.value = null
      selectedLanguage.value = ''
      if (excelInput.value) excelInput.value.value = ''
      if (audioInput.value) audioInput.value.value = ''
    }

    // 測試：處理 Excel 檔案選擇
    function handleTestExcelUpload(event) {
      const file = event.target.files[0]
      if (!file) return

      testExcelFile.value = file
      
      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target.result)
          const workbook = XLSX.read(data, { type: 'array' })
          
          // 讀取第一個 sheet
          const firstSheetName = workbook.SheetNames[0]
          const worksheet = workbook.Sheets[firstSheetName]
          const jsonData = XLSX.utils.sheet_to_json(worksheet)
          
          testExcelData.value = jsonData.map(normalizeRow)
          
          testExcelStatus.value = {
            type: 'success',
            message: `成功讀取 ${testExcelData.value.length} 筆資料`
          }
        } catch (error) {
          console.error('讀取 Excel 失敗：', error)
          testExcelStatus.value = {
            type: 'error',
            message: `讀取 Excel 失敗：${error.message}`
          }
        }
      }
      reader.readAsArrayBuffer(file)
    }

    // 測試：單獨上傳 Excel 到 Google Sheets
    async function handleTestExcelOnly() {
      if (!testExcelFile.value || !testExcelLanguage.value || isTestExcelUploading.value) return
      
      isTestExcelUploading.value = true
      testExcelStatus.value = {
        type: 'loading',
        message: '正在上傳 Excel 資料到 Google Sheets...'
      }
      
      try {
        // 準備資料（轉換為 Google Sheets API 格式）
        const values = testExcelData.value.map(row => [
          row['音檔名稱'] || '',
          row['中文'] || '',
          row['族語'] || '',
          row['筆記'] || '',
          row['時間'] || ''
        ])
        
        // 通過後端 API 上傳
        const apiBaseUrl = getApiBaseUrl()
        const response = await fetch(`${apiBaseUrl}/api/sheets`, {
          method: 'POST',
          headers: getUploadHeaders(),
          body: JSON.stringify({
            sheetName: testExcelLanguage.value,
            values: values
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
          handleAuthFailure(response, error)
          throw new Error(error.error || '上傳到 Google Sheets 失敗')
        }
        
        const result = await response.json()
        
        testExcelStatus.value = {
          type: 'success',
          message: `上傳完成！已新增 ${testExcelData.value.length} 筆資料到 ${testExcelLanguage.value}`
        }
        
        // 3 秒後清除狀態
        setTimeout(() => {
          testExcelStatus.value = null
          testExcelFile.value = null
          testExcelData.value = []
          if (testExcelInput.value) testExcelInput.value.value = ''
        }, 5000)
        
      } catch (error) {
        console.error('上傳失敗：', error)
        testExcelStatus.value = {
          type: 'error',
          message: `上傳失敗：${error.message}`
        }
      } finally {
        isTestExcelUploading.value = false
      }
    }

    // 測試：處理音檔選擇
    function handleTestAudioUpload(event) {
      const files = Array.from(event.target.files)
      testAudioFiles.value = files
      testAudioStatus.value = null
    }

    // 測試：單獨上傳音檔到 R2
    async function handleTestAudioOnly() {
      if (testAudioFiles.value.length === 0 || isTestAudioUploading.value) return
      
      isTestAudioUploading.value = true
      testAudioStatus.value = {
        type: 'loading',
        message: `正在上傳 ${testAudioFiles.value.length} 個音檔到 Cloudflare R2...`
      }
      
      try {
        let uploadedCount = 0
        let failedCount = 0
        const errors = []
        
        for (const file of testAudioFiles.value) {
          try {
            await uploadToR2(file, file.name)
            uploadedCount++
            
            testAudioStatus.value = {
              type: 'loading',
              message: `已上傳 ${uploadedCount} / ${testAudioFiles.value.length} 個音檔...`
            }
          } catch (error) {
            failedCount++
            errors.push(`${file.name}: ${error.message}`)
            console.error(`上傳 ${file.name} 失敗：`, error)
          }
        }
        
        if (failedCount === 0) {
          testAudioStatus.value = {
            type: 'success',
            message: `上傳完成！已成功上傳 ${uploadedCount} 個音檔到 R2`
          }
        } else {
          testAudioStatus.value = {
            type: 'error',
            message: `部分上傳失敗：成功 ${uploadedCount} 個，失敗 ${failedCount} 個。錯誤：${errors.join('; ')}`
          }
        }
        
        // 3 秒後清除狀態
        setTimeout(() => {
          testAudioStatus.value = null
          testAudioFiles.value = []
          if (testAudioInput.value) testAudioInput.value.value = ''
        }, 5000)
        
      } catch (error) {
        console.error('上傳失敗：', error)
        testAudioStatus.value = {
          type: 'error',
          message: `上傳失敗：${error.message}`
        }
      } finally {
        isTestAudioUploading.value = false
      }
    }

    return {
      excelFile,
      excelData,
      audioFiles,
      isUploading,
      uploadStatus,
      excelInput,
      audioInput,
      selectedLanguage,
      availableLanguages,
      matchedCount,
      unmatchedAudioFiles,
      passwordVerified,
      passwordInput,
      passwordError,
      isVerifyingPassword,
      verifyPassword,
      logoutPassword,
      canUpload,
      handleExcelUpload,
      handleAudioUpload,
      handleUpload,
      resetUpload,
      // 測試功能
      testExcelFile,
      testExcelLanguage,
      isTestExcelUploading,
      testExcelStatus,
      testExcelInput,
      testAudioFiles,
      isTestAudioUploading,
      testAudioStatus,
      testAudioInput,
      handleTestExcelUpload,
      handleTestExcelOnly,
      handleTestAudioUpload,
      handleTestAudioOnly
    }
  }
}
</script>

<style scoped>
.password-card {
  max-width: 420px;
  margin: 0 auto;
}

.password-form {
  display: flex;
  gap: 10px;
}

.password-input {
  flex: 1;
  padding: 10px 12px;
  border: 1px solid #ccc;
  border-radius: 6px;
  font-size: 1em;
}

.password-bar {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
  margin-bottom: 15px;
  color: #2e7d32;
  font-size: 0.9em;
}

.logout-button {
  padding: 4px 12px;
  border: 1px solid #999;
  border-radius: 4px;
  background: white;
  cursor: pointer;
}

.unmatched-audio {
  margin-top: 15px;
  padding: 12px 16px;
  background: #fff3cd;
  border: 1px solid #ffc107;
  border-radius: 6px;
  color: #856404;
  font-size: 0.9em;
}

.unmatched-audio ul {
  margin: 8px 0 0;
  padding-left: 20px;
  max-height: 200px;
  overflow-y: auto;
}

.upload-section {
  padding: 30px;
  max-width: 1200px;
  margin: 0 auto;
}

.test-section {
  background: #fff9e6;
  border: 2px solid #ffc107;
  border-radius: 8px;
  padding: 25px;
  margin-bottom: 30px;
}

.test-section h3 {
  font-size: 1.5em;
  color: #856404;
  margin-bottom: 20px;
  text-align: center;
}

.test-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.test-card {
  background: white;
  border: 2px solid #ffc107;
  border-radius: 8px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

.test-card h4 {
  font-size: 1.2em;
  color: #856404;
  margin: 0;
  text-align: center;
}

.test-button {
  padding: 12px 24px;
  background: linear-gradient(135deg, #ffc107 0%, #ff9800 100%);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
}

.test-button:hover:not(:disabled) {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(255, 193, 7, 0.4);
}

.test-button:disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}

.test-status {
  padding: 10px;
  border-radius: 6px;
  font-size: 14px;
  margin-top: 10px;
}

.test-status.loading {
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffc107;
}

.test-status.error {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.test-status.success {
  background: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}

.divider {
  border: none;
  border-top: 2px solid #e0e0e0;
  margin: 30px 0;
}

@media (max-width: 768px) {
  .test-cards {
    grid-template-columns: 1fr;
  }
}

.upload-section h2 {
  font-size: 2em;
  color: #667eea;
  margin-bottom: 30px;
  text-align: center;
}

.upload-card {
  background: #f8f9fa;
  border: 2px dashed #667eea;
  border-radius: 8px;
  padding: 25px;
  margin-bottom: 30px;
  text-align: center;
}

.upload-card h3 {
  font-size: 1.3em;
  color: #333;
  margin-bottom: 20px;
}

.file-input {
  display: none;
}

.file-label {
  display: inline-block;
  padding: 15px 30px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-radius: 8px;
  cursor: pointer;
  font-size: 16px;
  font-weight: 500;
  transition: all 0.2s;
}

.file-label:hover:not(.disabled) {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
}

.file-label.disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}

.language-select {
  padding: 12px 20px;
  border: 2px solid #667eea;
  border-radius: 8px;
  font-size: 16px;
  background: white;
  cursor: pointer;
  min-width: 200px;
}

.language-select:disabled {
  background: #f8f9fa;
  cursor: not-allowed;
  opacity: 0.6;
}

.audio-list {
  margin-top: 15px;
  padding: 15px;
  background: white;
  border-radius: 6px;
}

.audio-count {
  color: #666;
  font-size: 14px;
}

.preview-section {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 25px;
  margin-bottom: 30px;
}

.preview-section h3 {
  font-size: 1.3em;
  color: #333;
  margin-bottom: 20px;
}

.validation-summary {
  display: flex;
  gap: 30px;
  margin-bottom: 20px;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 6px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.summary-label {
  font-size: 14px;
  color: #666;
}

.summary-value {
  font-size: 18px;
  font-weight: bold;
  color: #667eea;
}

.summary-value.error {
  color: #dc3545;
}

.preview-table-container {
  overflow-x: auto;
  max-height: 500px;
  overflow-y: auto;
}

.preview-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.preview-table thead {
  background: #667eea;
  color: white;
  position: sticky;
  top: 0;
  z-index: 1;
}

.preview-table th,
.preview-table td {
  padding: 12px;
  text-align: left;
  border: 1px solid #e0e0e0;
}

.preview-table tbody tr:nth-child(even) {
  background: #f8f9fa;
}

.preview-table tbody tr.missing-audio {
  background: #fff3cd;
}

.status-badge {
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
}

.status-badge.success {
  background: #d4edda;
  color: #155724;
}

.status-badge.error {
  background: #f8d7da;
  color: #721c24;
}

.upload-actions {
  display: flex;
  gap: 15px;
  justify-content: center;
  margin-top: 30px;
}

.upload-button {
  padding: 15px 40px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 8px;
  font-size: 18px;
  font-weight: bold;
  cursor: pointer;
  transition: all 0.2s;
}

.upload-button:hover:not(.disabled) {
  transform: translateY(-2px);
  box-shadow: 0 5px 15px rgba(102, 126, 234, 0.4);
}

.upload-button.disabled {
  background: #ccc;
  cursor: not-allowed;
  opacity: 0.6;
}

.reset-button {
  padding: 15px 40px;
  background: #f8f9fa;
  color: #333;
  border: 2px solid #e0e0e0;
  border-radius: 8px;
  font-size: 18px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.reset-button:hover:not(:disabled) {
  background: #e9ecef;
}

.reset-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.status {
  padding: 15px;
  border-radius: 8px;
  margin-top: 20px;
  font-size: 14px;
}

.status.loading {
  background: #fff3cd;
  color: #856404;
  border: 1px solid #ffc107;
}

.status.error {
  background: #f8d7da;
  color: #721c24;
  border: 1px solid #f5c6cb;
}

.status.success {
  background: #d4edda;
  color: #155724;
  border: 1px solid #c3e6cb;
}
</style>

