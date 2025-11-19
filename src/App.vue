<template>
  <div class="app-container">
    <div class="header">
      <h1>清華大學台灣南島語課程語料庫</h1>
      <p>Formosan Corpus Search</p>
    </div>
    
    <nav class="navigation">
      <router-link to="/origin" class="nav-link">緣起</router-link>
      <router-link to="/" class="nav-link">搜尋</router-link>
      <router-link to="/corpus" class="nav-link">收錄語料</router-link>
      <router-link to="/writing" class="nav-link">書寫系統</router-link>
      <router-link to="/speakers" class="nav-link">發音人背景</router-link>
      <router-link to="/license" class="nav-link">授權引用</router-link>
      <router-link to="/contact" class="nav-link">聯絡</router-link>
      <router-link to="/upload" class="nav-link">上傳</router-link>
    </nav>
    
    <router-view />
  </div>
</template>

<script>
export default {
  name: 'App'
}
</script>

<style scoped>
.app-container {
  min-height: 100vh;
}

.header {
  color: black;
  padding: 30px;
  text-align: center;
}

.header h1 {
  font-size: 2.5em;
  margin-bottom: 10px;
}

.navigation {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 0;
  background: #f8f9fa;
  border-bottom: 2px solid #e0e0e0;
  padding: 0;
  flex-wrap: wrap;
  margin-bottom: 20px;
}

.nav-link {
  padding: 15px 25px;
  text-decoration: none;
  color: #333;
  font-weight: 500;
  font-size: 16px;
  transition: all 0.2s;
  border-bottom: 3px solid transparent;
  position: relative;
}

.nav-link:hover {
  background: #e9ecef;
  color: #667eea;
}

.nav-link.router-link-active,
.nav-link.router-link-exact-active {
  background: #667eea;
  color: white;
  border-bottom-color: #667eea;
}

.nav-link.router-link-active:hover,
.nav-link.router-link-exact-active:hover {
  background: #5568d3;
  color: white;
}
</style>

