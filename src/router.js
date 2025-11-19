import { createRouter, createWebHistory } from 'vue-router'
import Search from './views/Search.vue'
import VocabularyDetail from './views/VocabularyDetail.vue'

const routes = [
  {
    path: '/',
    name: 'Search',
    component: Search
  },
  {
    path: '/origin',
    name: 'Origin',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '緣起' }
  },
  {
    path: '/corpus',
    name: 'Corpus',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '收錄語料' }
  },
  {
    path: '/writing',
    name: 'Writing',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '書寫系統' }
  },
  {
    path: '/speakers',
    name: 'Speakers',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '發音人背景' }
  },
  {
    path: '/license',
    name: 'License',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '授權引用' }
  },
  {
    path: '/contact',
    name: 'Contact',
    component: () => import('./views/Placeholder.vue'),
    props: { title: '聯絡' }
  },
  {
    path: '/upload',
    name: 'Upload',
    component: () => import('./views/Upload.vue')
  },
  {
    path: '/vocabulary/:language/:word',
    name: 'VocabularyDetail',
    component: VocabularyDetail,
    props: true
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router

