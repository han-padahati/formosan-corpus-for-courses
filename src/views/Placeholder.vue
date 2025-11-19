<template>
  <div class="container">
    <div class="placeholder-content">
      <h2>{{ title }}</h2>
      <p>此頁面內容待補充</p>
    </div>
  </div>
</template>

<script>
export default {
  name: 'Placeholder',
  props: {
    title: {
      type: String,
      required: true
    }
  }
}
</script>

<style scoped>
.placeholder-content {
  padding: 60px 30px;
  text-align: center;
}

.placeholder-content h2 {
  font-size: 2em;
  color: #667eea;
  margin-bottom: 20px;
}

.placeholder-content p {
  font-size: 1.2em;
  color: #666;
}
</style>


