<template>
  <div class="container">
    <div class="corpus-page">
      <h2>收錄語料</h2>

      <div v-if="status" :class="['status', status.type]">{{ status.message }}</div>

      <template v-if="stats.length > 0">
        <!-- 各語言統計 -->
        <section class="stats-section">
          <h3>各語言統計</h3>
          <p class="note">
            「單詞」指族語欄只有一個詞（沒有空格）的條目；「句子」指族語欄含有空格的條目。兩者都只計算不重複的項目。
          </p>
          <table class="stats-table">
            <thead>
              <tr>
                <th>語言</th>
                <th>不重複單詞數</th>
                <th>不重複句子數</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="s in stats"
                :key="s.language"
                :class="{ active: s.language === selectedLanguage }"
                @click="selectLanguage(s.language)"
              >
                <td class="lang-cell">{{ s.language }}</td>
                <td class="num">{{ s.words.length.toLocaleString() }}</td>
                <td class="num">{{ s.sentenceCount.toLocaleString() }}</td>
              </tr>
            </tbody>
            <tfoot v-if="stats.length > 1">
              <tr>
                <td>合計</td>
                <td class="num">{{ totalWords.toLocaleString() }}</td>
                <td class="num">{{ totalSentences.toLocaleString() }}</td>
              </tr>
            </tfoot>
          </table>
        </section>

        <!-- 單詞列表 -->
        <section class="words-section">
          <h3>單詞列表</h3>

          <div class="language-tabs">
            <button
              v-for="s in stats"
              :key="s.language"
              type="button"
              :class="['tab', { active: s.language === selectedLanguage }]"
              @click="selectLanguage(s.language)"
            >
              {{ s.language }}（{{ s.words.length }}）
            </button>
          </div>

          <template v-if="currentStats">
            <div v-if="currentStats.words.length === 0" class="empty">此語言目前沒有單詞條目。</div>

            <template v-else>
              <nav class="letter-index">
                <a
                  v-for="group in currentGroups"
                  :key="group.letter"
                  :href="`#letter-${group.letter}`"
                  @click.prevent="scrollToLetter(group.letter)"
                >{{ group.letter }}</a>
              </nav>

              <div
                v-for="group in currentGroups"
                :key="group.letter"
                :id="`letter-${group.letter}`"
                class="letter-group"
              >
                <h4>{{ group.letter }}<span class="group-count">{{ group.words.length }}</span></h4>
                <ul class="word-list">
                  <li v-for="w in group.words" :key="w.word">
                    <router-link :to="wordLink(currentStats.language, w.word)" class="word">{{ w.word }}</router-link>
                    <span v-if="w.chinese" class="gloss">{{ w.chinese }}</span>
                  </li>
                </ul>
              </div>
            </template>
          </template>
        </section>
      </template>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue'
import { csvData, languages, loadCSV } from '../store'

// 依字母排序（忽略大小寫；開頭的標點符號如喉塞音 ' 或括號不影響排序）
const collator = new Intl.Collator('en', { sensitivity: 'base' })
const sortKey = (word) => word.replace(/^[^\p{L}\p{N}]+/u, '') || word

function compareWords(a, b) {
  return collator.compare(sortKey(a), sortKey(b)) || a.localeCompare(b)
}

function firstLetter(word) {
  const ch = sortKey(word).charAt(0)
  if (!ch) return '#'
  // 去掉附加符號（例如 é → E），讓同一個字母歸在一起
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
  return /\p{L}/u.test(base) ? base : '#'
}

export default {
  name: 'Corpus',
  setup() {
    const status = ref(null)
    const selectedLanguage = ref('')

    // 每個語言：不重複單詞（含中文意思）與不重複句子
    const stats = computed(() => {
      const byLanguage = new Map()
      const ensure = (lang) => {
        if (!byLanguage.has(lang)) byLanguage.set(lang, { words: new Map(), sentences: new Set() })
        return byLanguage.get(lang)
      }
      languages.value.forEach(ensure)

      csvData.value.forEach((item) => {
        const text = String(item['族語'] || '').trim().replace(/\s+/g, ' ')
        if (!text) return
        const entry = ensure(item.language || '未知語言')
        if (text.includes(' ')) {
          entry.sentences.add(text)
        } else {
          const chinese = String(item['中文'] || '').trim()
          if (!entry.words.has(text) || !entry.words.get(text)) entry.words.set(text, chinese)
        }
      })

      return [...byLanguage].map(([language, entry]) => ({
        language,
        words: [...entry.words]
          .map(([word, chinese]) => ({ word, chinese }))
          .sort((a, b) => compareWords(a.word, b.word)),
        sentenceCount: entry.sentences.size
      }))
    })

    const totalWords = computed(() => stats.value.reduce((n, s) => n + s.words.length, 0))
    const totalSentences = computed(() => stats.value.reduce((n, s) => n + s.sentenceCount, 0))

    const currentStats = computed(() =>
      stats.value.find((s) => s.language === selectedLanguage.value) || stats.value[0] || null
    )

    // 按開頭字母分組
    const currentGroups = computed(() => {
      if (!currentStats.value) return []
      const groups = []
      currentStats.value.words.forEach((w) => {
        const letter = firstLetter(w.word)
        const last = groups[groups.length - 1]
        if (last && last.letter === letter) last.words.push(w)
        else groups.push({ letter, words: [w] })
      })
      // 同一個字母可能因排序規則分散，合併一次
      const merged = new Map()
      groups.forEach((g) => {
        if (merged.has(g.letter)) merged.get(g.letter).words.push(...g.words)
        else merged.set(g.letter, { letter: g.letter, words: [...g.words] })
      })
      return [...merged.values()].sort((a, b) =>
        a.letter === '#' ? 1 : b.letter === '#' ? -1 : collator.compare(a.letter, b.letter)
      )
    })

    function selectLanguage(language) {
      selectedLanguage.value = language
    }

    function scrollToLetter(letter) {
      const el = document.getElementById(`letter-${letter}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }

    function wordLink(language, word) {
      return `/vocabulary/${encodeURIComponent(language)}/${encodeURIComponent(word)}`
    }

    onMounted(async () => {
      if (csvData.value.length === 0) {
        status.value = { type: 'loading', message: '正在載入語料資料...' }
        const result = await loadCSV()
        if (!result.success) {
          status.value = { type: 'error', message: `載入語料失敗：${result.error}` }
          return
        }
        status.value = null
      }
      if (!selectedLanguage.value && stats.value.length > 0) {
        selectedLanguage.value = stats.value[0].language
      }
    })

    return {
      status,
      stats,
      totalWords,
      totalSentences,
      selectedLanguage,
      currentStats,
      currentGroups,
      selectLanguage,
      scrollToLetter,
      wordLink
    }
  }
}
</script>

<style scoped>
.corpus-page {
  padding: 30px;
  max-width: 1000px;
  margin: 0 auto;
}

.corpus-page h2 {
  font-size: 2em;
  color: #667eea;
  text-align: center;
  margin-bottom: 30px;
}

.corpus-page h3 {
  font-size: 1.4em;
  color: #333;
  margin-bottom: 12px;
}

section {
  margin-bottom: 40px;
}

.note {
  color: #666;
  font-size: 0.9em;
  margin-bottom: 15px;
}

.status {
  padding: 12px 16px;
  border-radius: 6px;
  margin-bottom: 20px;
  text-align: center;
}

.status.loading {
  background: #e8eaf6;
  color: #3949ab;
}

.status.error {
  background: #ffebee;
  color: #c62828;
}

.stats-table {
  width: 100%;
  border-collapse: collapse;
  background: white;
}

.stats-table th,
.stats-table td {
  padding: 10px 14px;
  border-bottom: 1px solid #e0e0e0;
  text-align: left;
}

.stats-table th {
  background: #f5f6fb;
  color: #555;
  font-weight: 600;
}

.stats-table th:not(:first-child),
.stats-table .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.stats-table tbody tr {
  cursor: pointer;
}

.stats-table tbody tr:hover {
  background: #f8f9ff;
}

.stats-table tbody tr.active {
  background: #eef0fc;
}

.stats-table tfoot td {
  font-weight: 600;
  border-top: 2px solid #ccc;
}

.language-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 20px;
}

.tab {
  padding: 6px 14px;
  border: 1px solid #667eea;
  border-radius: 20px;
  background: white;
  color: #667eea;
  cursor: pointer;
  font-size: 0.95em;
}

.tab.active {
  background: #667eea;
  color: white;
}

.letter-index {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px 0;
  margin-bottom: 10px;
  background: white;
  border-bottom: 1px solid #eee;
}

.letter-index a {
  min-width: 28px;
  padding: 3px 6px;
  text-align: center;
  border-radius: 4px;
  color: #667eea;
  text-decoration: none;
  font-weight: 600;
}

.letter-index a:hover {
  background: #eef0fc;
}

.letter-group {
  scroll-margin-top: 60px;
  margin-bottom: 20px;
}

.letter-group h4 {
  font-size: 1.2em;
  color: #667eea;
  border-bottom: 1px solid #e0e0e0;
  padding-bottom: 4px;
  margin-bottom: 8px;
}

.group-count {
  margin-left: 8px;
  font-size: 0.75em;
  color: #999;
  font-weight: normal;
}

.word-list {
  list-style: none;
  padding: 0;
  margin: 0;
  columns: 3 220px;
  column-gap: 24px;
}

.word-list li {
  break-inside: avoid;
  padding: 3px 0;
  line-height: 1.4;
}

.word {
  color: #333;
  font-weight: 600;
  text-decoration: none;
}

.word:hover {
  color: #667eea;
  text-decoration: underline;
}

.gloss {
  margin-left: 6px;
  color: #777;
  font-size: 0.9em;
}

.empty {
  color: #888;
  padding: 20px 0;
}
</style>
