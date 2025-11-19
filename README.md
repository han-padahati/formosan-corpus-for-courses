# 語料搜尋系統

這是一個使用 Vue.js 建立的語料搜尋介面，可以從 Google Sheets CSV 載入資料並進行搜尋。

## 功能特色

- 📊 自動從 Google Sheets CSV 載入語料資料
- 🔍 支援搜尋「族語」和「中文」欄位
- ✨ 搜尋結果高亮顯示關鍵字
- 📱 響應式設計，美觀的現代化介面
- ⚡ 即時搜尋，快速顯示結果

## 安裝與執行

1. 安裝依賴套件：
```bash
npm install
```

2. 啟動開發伺服器：
```bash
npm run dev
```

3. 瀏覽器會自動開啟 `http://localhost:3000`

## 使用方式

1. 系統會自動載入 Google Sheets 的 CSV 資料
2. 選擇要搜尋的欄位（族語或中文）
3. 輸入搜尋關鍵字
4. 點擊「搜尋」按鈕或按 Enter 鍵
5. 查看搜尋結果，符合的關鍵字會以黃色高亮顯示

## 專案結構

```
formosan-corpus/
├── src/
│   ├── App.vue      # 主要應用程式元件
│   └── main.js      # 應用程式入口
├── index.html       # HTML 模板
├── vite.config.js   # Vite 配置
├── package.json     # 專案配置
└── README.md        # 說明文件
```

## 技術棧

- Vue.js 3
- Vite
- 原生 JavaScript（無需額外依賴）


