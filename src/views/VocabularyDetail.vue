<template>
  <div class="container">
    <div class="header">
      <div class="header-content">
        <button @click="goBack" class="back-button">← 返回搜尋</button>
        <h1>單詞詳情</h1>
      </div>
    </div>

    <div v-if="loading" class="loading-section">
      <div class="status loading">正在載入資料...</div>
    </div>

    <div v-else-if="wordData && wordData.word" class="vocabulary-section">
      <div class="word-info">
        <div class="word-title">
          <h2>{{ decodedWord }}</h2>
          <div class="word-language">語言：{{ decodedLanguage }}</div>
          <div v-if="wordData.chinese" class="chinese-meaning">
            {{ wordData.chinese }}
          </div>
        </div>
      </div>

      <div class="corpus-section">
        <div class="section-header">
          <h3>包含此單詞的語料</h3>
          <div class="corpus-count">共 {{ wordData.corpus.length }} 筆</div>
        </div>

        <div v-if="wordData.corpus.length > 0" class="corpus-list">
          <div v-for="(item, index) in wordData.corpus" :key="index" class="corpus-item">
            <div class="corpus-row">
              <div class="corpus-label">音檔名稱：</div>
              <div class="corpus-value">
                {{ item['音檔名稱'] }}
                <button 
                  v-if="hasAudio(item)"
                  @click="togglePlay(item, index)" 
                  class="play-button"
                  :class="{ playing: playingIndex === index }"
                >
                  <span v-if="playingIndex === index">⏸ 暫停</span>
                  <span v-else>▶ 播放</span>
                </button>
              </div>
            </div>
            <div class="corpus-row">
              <div class="corpus-label">中文：</div>
              <div class="corpus-value">{{ item['中文'] }}</div>
            </div>
            <div class="corpus-row">
              <div class="corpus-label">族語：</div>
              <div class="corpus-value" v-html="processLanguageText(item['族語'], item.language)"></div>
            </div>
            <div class="corpus-row" v-if="item['筆記']">
              <div class="corpus-label">筆記：</div>
              <div class="corpus-value">{{ item['筆記'] }}</div>
            </div>
            <div class="corpus-row" v-if="item['時間']">
              <div class="corpus-label">時間：</div>
              <div class="corpus-value">{{ item['時間'] }} 秒</div>
            </div>
          </div>
        </div>

        <div v-else class="no-corpus">
          <div class="no-results-icon">📝</div>
          <div>目前沒有包含此單詞的語料</div>
        </div>
      </div>
    </div>

    <div v-else class="error-section">
      <div class="status error">
        <p>找不到此單詞：{{ decodedWord }}</p>
        <p style="margin-top: 10px; font-size: 12px;">請確認單詞拼寫是否正確</p>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { csvData, vocabularyMap, vocabularyList, findCorpusByWord, loadCSV } from '../store'

export default {
  name: 'VocabularyDetail',
  props: {
    language: {
      type: String,
      required: true
    },
    word: {
      type: String,
      required: true
    }
  },
  setup(props) {
    const router = useRouter()
    const loading = ref(true)
    const wordData = ref(null)
    const playingIndex = ref(-1)
    const audioPlayer = ref(null)
    const audioExistsCache = ref(new Map()) // 快取音檔存在性檢查結果

    const decodedWord = computed(() => {
      return decodeURIComponent(props.word)
    })

    const decodedLanguage = computed(() => {
      return decodeURIComponent(props.language)
    })

    function goBack() {
      // 停止播放音檔
      if (audioPlayer.value) {
        audioPlayer.value.pause()
        audioPlayer.value = null
      }
      router.push('/')
    }

    // 生成音檔路徑
    function getAudioPath(item) {
      const audioName = item['音檔名稱'] || ''
      const chinese = item['中文'] || ''
      const language = item['族語'] || ''
      
      // 清理檔名中的特殊字元，替換為底線
      const cleanName = (str) => {
        return str.replace(/[\/\\:*?"<>|]/g, '_').trim()
      }
      
      const fileName = `${cleanName(audioName)}_${cleanName(chinese)}_${cleanName(language)}_.wav`
      return `/audio/${fileName}`
    }

    // 檢查音檔是否存在
    async function checkAudioExists(item) {
      const audioPath = getAudioPath(item)
      
      // 檢查快取
      if (audioExistsCache.value.has(audioPath)) {
        return audioExistsCache.value.get(audioPath)
      }
      
      // 使用 fetch HEAD 請求檢查檔案是否存在
      try {
        const response = await fetch(audioPath, { method: 'HEAD' })
        const exists = response.ok
        audioExistsCache.value.set(audioPath, exists)
        return exists
      } catch (error) {
        audioExistsCache.value.set(audioPath, false)
        return false
      }
    }

    // 檢查項目是否有音檔（同步版本，使用快取）
    const hasAudio = (item) => {
      const audioPath = getAudioPath(item)
      return audioExistsCache.value.get(audioPath) === true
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

      // 播放新的音檔
      const audioPath = getAudioPath(item)
      audioPlayer.value = new Audio(audioPath)
      
      audioPlayer.value.play().then(() => {
        playingIndex.value = index
      }).catch(error => {
        console.error('播放音檔失敗：', error)
        alert('無法播放音檔，請確認音檔是否存在')
        playingIndex.value = -1
      })

      // 音檔播放結束時重置狀態
      audioPlayer.value.addEventListener('ended', () => {
        playingIndex.value = -1
        audioPlayer.value = null
      })

      // 音檔播放錯誤時重置狀態
      audioPlayer.value.addEventListener('error', () => {
        console.error('音檔載入失敗：', audioPath)
        playingIndex.value = -1
        audioPlayer.value = null
      })
    }

    function getVocabularyLink(word, language) {
      return `/vocabulary/${encodeURIComponent(language)}/${encodeURIComponent(word)}`
    }

    function processLanguageText(text, itemLanguage) {
      if (!text) return ''
      
      let processedText = text
      const wordBoundary = /[\s.,;:!?'"()\[\]{}，。、；：！？「」『』（）【】]/
      
      // 獲取該語言的單詞列表
      const language = itemLanguage || decodedLanguage.value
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
        const currentWord = decodedWord.value
        // 如果是當前單詞，高亮顯示；否則顯示為連結
        if (p.word === currentWord && p.language === decodedLanguage.value) {
          const replacement = `${p.before}<span class="current-word">${p.word}</span>${p.after}`
          processedText = processedText.replace(p.placeholder, replacement)
        } else {
          const replacement = `${p.before}<a href="${link}" class="vocab-link">${p.word}</a>${p.after}`
          processedText = processedText.replace(p.placeholder, replacement)
        }
      })
      
      return processedText
    }

    async function loadWordData() {
      loading.value = true

      try {
        // 如果資料還沒載入，先載入
        if (csvData.value.length === 0) {
          const result = await loadCSV()
          if (!result.success) {
            console.error('載入 CSV 失敗：', result.error)
            loading.value = false
            return
          }
        }

        const word = decodedWord.value
        const language = decodedLanguage.value
        console.log('查找單詞：', word, '語言：', language)
        
        // 檢查該語言的單詞是否存在
        const languageVocabMap = vocabularyMap.value.get(language)
        if (!languageVocabMap || !languageVocabMap.has(word)) {
          console.log('單詞不存在於該語言的 vocabularyMap')
          loading.value = false
          wordData.value = null
          return
        }

        // 取得中文意思
        const chinese = languageVocabMap.get(word) || ''
        console.log('中文意思：', chinese)

        // 查找包含此單詞的所有語料（只查找該語言的）
        const allCorpus = findCorpusByWord(word)
        const corpus = allCorpus.filter(item => item.language === language)
        console.log('找到語料數量：', corpus.length)

      wordData.value = {
        word,
        chinese,
        corpus
      }

      // 檢查語料中每個項目的音檔是否存在
      corpus.forEach(item => {
        checkAudioExists(item)
      })

      loading.value = false
      } catch (error) {
        console.error('載入單詞資料時發生錯誤：', error)
        loading.value = false
        wordData.value = null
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
      await loadWordData()
      
      // 為單詞連結添加點擊事件監聽器
      await nextTick()
      document.addEventListener('click', handleVocabLinkClick)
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

    return {
      loading,
      wordData,
      decodedWord,
      decodedLanguage,
      playingIndex,
      goBack,
      processLanguageText,
      togglePlay,
      hasAudio
    }
  }
}
</script>

<style scoped>
.header-content {
  display: flex;
  align-items: center;
  gap: 20px;
}

.back-button {
  padding: 10px 20px;
  background: rgba(255, 255, 255, 0.2);
  color: white;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.2s;
}

.back-button:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: rgba(255, 255, 255, 0.5);
}

.vocabulary-section {
  padding: 30px;
}

.word-info {
  margin-bottom: 30px;
  padding: 20px;
  background: #f8f9fa;
  border-radius: 8px;
}

.word-title h2 {
  font-size: 2.5em;
  color: #667eea;
  margin-bottom: 15px;
}

.chinese-meaning {
  font-size: 1.5em;
  color: #666;
  font-weight: 500;
}

.corpus-section {
  margin-top: 30px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid #e0e0e0;
}

.section-header h3 {
  font-size: 1.5em;
  color: #333;
}

.corpus-count {
  font-size: 16px;
  color: #666;
  font-weight: 500;
}

.corpus-list {
  display: grid;
  gap: 15px;
}

.corpus-item {
  background: #f8f9fa;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 20px;
  transition: all 0.3s;
}

.corpus-item:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.corpus-row {
  display: grid;
  grid-template-columns: 150px 1fr;
  gap: 15px;
  margin-bottom: 10px;
}

.corpus-row:last-child {
  margin-bottom: 0;
}

.corpus-label {
  font-weight: bold;
  color: #667eea;
}

.corpus-value {
  color: #333;
}

.current-word {
  background: #fff3cd;
  padding: 2px 4px;
  border-radius: 3px;
  font-weight: 600;
  color: #667eea;
}

.no-corpus {
  text-align: center;
  padding: 60px 20px;
  color: #999;
  font-size: 18px;
}

.loading-section,
.error-section {
  padding: 30px;
}

.status {
  padding: 15px;
  border-radius: 8px;
  margin-bottom: 20px;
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

.no-results-icon {
  font-size: 48px;
  margin-bottom: 20px;
}

.play-button {
  margin-left: 15px;
  padding: 6px 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.play-button:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 8px rgba(102, 126, 234, 0.3);
}

.play-button.playing {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.corpus-value {
  color: #333;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
</style>

