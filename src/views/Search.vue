<template>
  <div class="container">
    <div class="search-section">
      <div class="search-controls">
        <select v-model="searchField" class="field-select">
          <option value="族語">族語</option>
          <option value="中文">中文</option>
        </select>
        <input
          v-model="searchQuery"
          @keyup.enter="performSearch"
          type="text"
          class="search-input"
          placeholder="請輸入搜尋關鍵字..."
        />
        <button @click="performSearch" class="search-button">搜尋</button>
      </div>

      <div v-if="status" :class="['status', status.type]">
        {{ status.message }}
      </div>
    </div>

    <div class="results-section" v-if="searchResults.length > 0 || hasSearched">
      <div class="results-header">
        <div class="results-count">
          找到 {{ totalResultsCount }} 筆結果（{{ searchResults.length }} 種語言）
        </div>
        <button
          v-if="searchResults.length > 0"
          type="button"
          class="download-button"
          :disabled="isExporting"
          @click="downloadExcel"
        >
          {{ isExporting ? '產生中...' : '下載 Excel' }}
        </button>
      </div>

      <div v-if="searchResults.length > 0" class="results-list">
        <div v-for="(langGroup, langIndex) in searchResults" :key="langIndex" class="language-section">
          <div class="language-header">
            <h3>{{ langGroup.language }}</h3>
            <span class="language-count">{{ getLanguageResultCount(langGroup) }} 筆結果</span>
          </div>
          <div class="language-results">
            <div v-for="(group, groupIndex) in langGroup.groups" :key="groupIndex" class="result-item">
              <div class="result-row">
                <div class="result-value language-with-play">
                  <span v-html="processLanguageText(group.languageText, searchQuery, searchField === '族語', langGroup.language)"></span>
                  <div class="play-buttons-group">
                    <template v-for="(item, itemIndex) in group.items" :key="itemIndex">
                      <button 
                        v-if="hasAudio(item)"
                        @click="togglePlay(item, `${langIndex}-${groupIndex}-${itemIndex}`)" 
                        class="play-button"
                        :class="{ playing: playingIndex === `${langIndex}-${groupIndex}-${itemIndex}` }"
                        :title="`音檔：${item['音檔名稱']}`"
                      >
                        <span v-if="playingIndex === `${langIndex}-${groupIndex}-${itemIndex}`">⏸</span>
                        <span v-else>▶</span>
                      </button>
                    </template>
                  </div>
                </div>
              </div>
              <div class="result-row">
                <div class="result-value" v-html="highlightText(group.items[0]['中文'], searchQuery, searchField === '中文')"></div>
              </div>
              <div class="result-row" v-if="group.items.some(item => item['筆記'])">
                <div class="result-label">筆記：</div>
                <div class="result-value">
                  <div
                    v-for="note in [...new Set(group.items.map(item => item['筆記']).filter(Boolean))]"
                    :key="note"
                  >{{ note }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else class="no-results">
        <div class="no-results-icon">🔍</div>
        <div>找不到符合條件的結果</div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { csvData, vocabularyList, loadCSV } from '../store'
import { hasAudio, loadPlayableAudio } from '../audio'

export default {
  name: 'Search',
  setup() {
    const router = useRouter()
    const route = useRoute()
    const searchQuery = ref('')
    const searchField = ref('族語')
    const searchResults = ref([]) // 現在是 [{ language: '語言名', items: [...] }, ...]
    const hasSearched = ref(false)
    const status = ref(null)
    const playingIndex = ref(-1)
    const audioPlayer = ref(null)
    const isExporting = ref(false)
    const lastSearchQuery = ref('') // 產生下載檔名用
    let playRequestId = 0

    // 計算總結果數
    const totalResultsCount = computed(() => {
      return searchResults.value.reduce((sum, langGroup) => {
        return sum + langGroup.groups.reduce((groupSum, group) => groupSum + group.items.length, 0)
      }, 0)
    })

    // 計算某個語言的結果數
    function getLanguageResultCount(langGroup) {
      return langGroup.groups.reduce((sum, group) => sum + group.items.length, 0)
    }

    // 生成單詞的頁面連結
    function getVocabularyLink(word, language) {
      return `/vocabulary/${encodeURIComponent(language)}/${encodeURIComponent(word)}`
    }

    // 處理族語文字：將單詞轉換為超連結，並高亮搜尋關鍵字
    function processLanguageText(text, query, shouldHighlight, itemLanguage) {
      if (!text) return ''
      
      let processedText = text
      const wordBoundary = /[\s.,;:!?'"()\[\]{}，。、；：！？「」『』（）【】]/
      
      // 獲取該語言的單詞列表
      const language = itemLanguage || '未知語言'
      const vocabList = vocabularyList.value.get(language) || []
      
      const PLACEHOLDER_PREFIX = '__VOCAB_LINK_'
      const placeholders = []
      let placeholderIndex = 0
      
      vocabList.forEach(word => {
        const escapedWord = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = new RegExp(`(^|${wordBoundary.source})(${escapedWord})(${wordBoundary.source}|$)`, 'g')
        
        processedText = processedText.replace(regex, (match, before, wordMatch, after) => {
          const placeholder = `${PLACEHOLDER_PREFIX}${placeholderIndex}__`
          placeholders.push({
            placeholder,
            before,
            word: wordMatch,
            after,
            language: language
          })
          placeholderIndex++
          return `${before}${placeholder}${after}`
        })
      })
      
      placeholders.forEach(p => {
        const link = getVocabularyLink(p.word, p.language)
        const replacement = `<a href="${link}" class="vocab-link">${p.word}</a>`
        processedText = processedText.replace(p.placeholder, replacement)
      })
      
      if (query && shouldHighlight) {
        const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = new RegExp(`(${escapedQuery})`, 'gi')
        
        processedText = processedText.replace(regex, (match, p1, offset) => {
          const beforeText = processedText.substring(0, offset)
          const lastOpenTag = beforeText.lastIndexOf('<')
          const lastCloseTag = beforeText.lastIndexOf('>')
          
          if (lastOpenTag !== -1 && lastOpenTag > lastCloseTag) {
            return match
          }
          
          return `<span class="highlight">${p1}</span>`
        })
      }
      
      return processedText
    }

    function escapeRegex(str) {
      return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    }

    function highlightText(text, query, shouldHighlight) {
      if (!text || !query || !shouldHighlight) {
        return text || ''
      }
      
      const regex = new RegExp(`(${escapeRegex(query)})`, 'gi')
      return text.replace(regex, '<span class="highlight">$1</span>')
    }

    // 切換播放/暫停
    function togglePlay(item, index) {
      // 如果正在播放同一個音檔，則暫停
      if (playingIndex.value === index && audioPlayer.value && !audioPlayer.value.paused) {
        audioPlayer.value.pause()
        playingIndex.value = -1
        return
      }

      // 如果正在播放其他音檔，先停止
      if (audioPlayer.value) {
        audioPlayer.value.pause()
        audioPlayer.value = null
      }

      // 播放新的音檔（會依序嘗試幾種檔名寫法）
      const requestId = ++playRequestId
      loadPlayableAudio(item).then((audio) => {
        // 使用者已經點了別的音檔，就不要播放這個
        if (requestId !== playRequestId) return
        audioPlayer.value = audio
        audio.addEventListener('ended', () => {
          playingIndex.value = -1
          audioPlayer.value = null
        })
        return audio.play().then(() => {
          playingIndex.value = index
        })
      }).catch(error => {
        if (requestId !== playRequestId) return
        console.error('播放音檔失敗：', error)
        alert('無法播放音檔，請確認音檔是否已上傳到 R2。\n' + (error && error.message ? error.message : ''))
        playingIndex.value = -1
        audioPlayer.value = null
      })
    }

    function performSearch(updateUrl = true) {
      if (!searchQuery.value.trim()) {
        status.value = {
          type: 'error',
          message: '請輸入搜尋關鍵字'
        }
        setTimeout(() => {
          status.value = null
        }, 3000)
        // 如果搜尋關鍵字為空，清除 URL 參數
        if (updateUrl) {
          router.replace({ query: {} })
        }
        return
      }

      if (csvData.value.length === 0) {
        status.value = {
          type: 'error',
          message: '資料尚未載入完成，請稍候'
        }
        setTimeout(() => {
          status.value = null
        }, 3000)
        return
      }

      // 更新 URL query 參數
      if (updateUrl) {
        router.replace({
          query: {
            q: searchQuery.value.trim(),
            field: searchField.value
          }
        })
      }

      hasSearched.value = true
      const query = searchQuery.value.trim().toLowerCase()
      
      // 搜尋所有資料
      const allResults = csvData.value.filter(item => {
        const fieldValue = item[searchField.value] || ''
        return fieldValue.toLowerCase().includes(query)
      })

      // 先按語言分組，再按族語分組
      const groupedByLanguage = {}
      allResults.forEach(item => {
        const lang = item.language || '未知語言'
        const languageText = item['族語'] || ''
        
        if (!groupedByLanguage[lang]) {
          groupedByLanguage[lang] = {}
        }
        
        // 使用族語作為 key 進行分組
        if (!groupedByLanguage[lang][languageText]) {
          groupedByLanguage[lang][languageText] = []
        }
        
        groupedByLanguage[lang][languageText].push(item)
      })

      // 轉換為陣列格式，每個元素包含語言和族語組
      lastSearchQuery.value = searchQuery.value.trim()
      searchResults.value = Object.keys(groupedByLanguage).map(language => {
        const languageGroups = groupedByLanguage[language]
        const groups = Object.keys(languageGroups).map(languageText => ({
          languageText,
          items: languageGroups[languageText]
        }))
        
        return {
          language,
          groups
        }
      })


      if (searchResults.value.length === 0) {
        status.value = {
          type: 'error',
          message: '找不到符合條件的結果'
        }
        setTimeout(() => {
          status.value = null
        }, 3000)
      }
    }

    // 處理單詞連結點擊
    function handleVocabLinkClick(event) {
      const link = event.target.closest('.vocab-link')
      if (link && link.href) {
        event.preventDefault()
        const url = new URL(link.href)
        router.push(url.pathname)
      }
    }

    onMounted(async () => {
      // 從 URL query 參數恢復搜尋狀態
      const urlQuery = route.query.q
      const urlField = route.query.field
      
      if (urlQuery) {
        searchQuery.value = decodeURIComponent(urlQuery)
      }
      if (urlField === '族語' || urlField === '中文') {
        searchField.value = urlField
      }

      if (csvData.value.length === 0) {
        status.value = { type: 'loading', message: '正在載入語料資料...' }
        const result = await loadCSV()
        if (result.success) {
          const languagesText = result.languages ? `（${result.languages.length} 種語言：${result.languages.join('、')}）` : ''
          // 計算所有語言的單詞總數（vocabularyList 是 Map，需要加總）
          let totalVocabCount = 0
          vocabularyList.value.forEach((vocabArray) => {
            totalVocabCount += vocabArray.length
          })
          status.value = {
            type: 'success',
            message: `成功載入 ${result.count} 筆語料資料${languagesText}，提取 ${totalVocabCount} 個單詞`
          }
          setTimeout(() => {
            status.value = null
          }, 3000)
          
          // 如果 URL 中有搜尋參數，自動執行搜尋（不更新 URL，避免重複）
          if (urlQuery && searchQuery.value.trim()) {
            performSearch(false)
          }
        } else {
          status.value = {
            type: 'error',
            message: `載入失敗：${result.error}`
          }
        }
      } else {
        // 如果資料已經載入，且 URL 中有搜尋參數，自動執行搜尋
        if (urlQuery && searchQuery.value.trim()) {
          performSearch(false)
        }
      }
      
      // 為單詞連結添加點擊事件監聽器
      await nextTick()
      document.addEventListener('click', handleVocabLinkClick)
    })

    // 監聽路由變化（支援瀏覽器的前進/後退按鈕）
    watch(() => route.query, (newQuery, oldQuery) => {
      // 避免在首次載入時重複執行（onMounted 已處理）
      if (!oldQuery || !oldQuery.q) {
        return
      }
      
      const urlQuery = newQuery.q
      const urlField = newQuery.field
      
      // 更新搜尋條件
      if (urlQuery !== undefined) {
        searchQuery.value = urlQuery ? decodeURIComponent(urlQuery) : ''
      }
      if (urlField === '族語' || urlField === '中文') {
        searchField.value = urlField
      }
      
      // 如果資料已載入且有搜尋關鍵字，執行搜尋
      if (csvData.value.length > 0 && urlQuery && searchQuery.value.trim()) {
        performSearch(false) // 不更新 URL，避免循環
      } else if (!urlQuery || !searchQuery.value.trim()) {
        // 如果沒有搜尋關鍵字，清除結果
        searchResults.value = []
        hasSearched.value = false
      }
    })

    onUnmounted(() => {
      // 移除事件監聽器
      document.removeEventListener('click', handleVocabLinkClick)
      // 停止播放音檔
      if (audioPlayer.value) {
        audioPlayer.value.pause()
        audioPlayer.value = null
      }
    })

    // 把目前的搜尋結果下載成 Excel（每筆語料一列）
    async function downloadExcel() {
      if (isExporting.value || searchResults.value.length === 0) return
      isExporting.value = true
      try {
        const XLSX = await import('xlsx') // 用到時才載入，不拖慢搜尋頁
        const header = ['語言', '族語', '中文', '筆記']
        const rows = []
        searchResults.value.forEach(langGroup => {
          langGroup.groups.forEach(group => {
            group.items.forEach(item => {
              rows.push([
                langGroup.language,
                item['族語'] || '',
                item['中文'] || '',
                item['筆記'] || ''
              ])
            })
          })
        })

        const ws = XLSX.utils.aoa_to_sheet([header, ...rows])
        ws['!cols'] = [{ wch: 10 }, { wch: 40 }, { wch: 40 }, { wch: 30 }]
        const wb = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(wb, ws, '搜尋結果')

        const d = new Date()
        const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
        const keyword = (lastSearchQuery.value || '').replace(/[\\/:*?"<>|]/g, '_').trim().slice(0, 30)
        XLSX.writeFile(wb, `搜尋結果${keyword ? '_' + keyword : ''}_${date}.xlsx`)
      } catch (error) {
        console.error('下載 Excel 失敗：', error)
        status.value = { type: 'error', message: `下載 Excel 失敗：${error.message}` }
      } finally {
        isExporting.value = false
      }
    }

    return {
      isExporting,
      downloadExcel,
      searchQuery,
      searchField,
      searchResults,
      hasSearched,
      status,
      playingIndex,
      totalResultsCount,
      performSearch,
      highlightText,
      processLanguageText,
      togglePlay,
      hasAudio,
      getLanguageResultCount
    }
  }
}
</script>

<style scoped>
.download-button {
  padding: 8px 18px;
  background: white;
  color: #667eea;
  border: 2px solid #667eea;
  border-radius: 8px;
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.download-button:hover:not(:disabled) {
  background: #667eea;
  color: white;
}

.download-button:disabled {
  opacity: 0.6;
  cursor: default;
}
</style>
