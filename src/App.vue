<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Search, Menu, Plus, HardDrive, House, Clock3, Star, Trash2, Cloud,
  ChevronDown, Grid2X2, List, SlidersHorizontal, ArrowUpDown, MoreVertical,
  Folder, FileText, FileImage, FileVideo, FileAudio, FileArchive, Code2,
  Download, Share2, Info, X, ArrowLeft, Check, LayoutGrid, Settings2
} from 'lucide-vue-next'
import { files as allFiles, type DriveFile, type FileKind } from './data'

const query = ref('')
const activeNav = ref('home')
const view = ref<'grid' | 'list'>('list')
const sortBy = ref<'name' | 'modified'>('modified')
const sortOpen = ref(false)
const selected = ref<string | null>(null)
const preview = ref<DriveFile | null>(null)
const mobileMenu = ref(false)
const toast = ref('')
const starred = ref(new Set(allFiles.filter(f => f.starred).map(f => f.id)))
const currentFolder = ref<string | null>(null)
const navItems = [
  { id: 'home', label: '首页', icon: House },
  { id: 'all', label: '全部文件', icon: HardDrive },
  { id: 'recent', label: '最近访问', icon: Clock3 },
  { id: 'starred', label: '已加星标', icon: Star },
  { id: 'trash', label: '回收站', icon: Trash2 }
]
const visibleFiles = computed(() => {
  let list = allFiles.filter(f => {
    if (activeNav.value === 'starred') return starred.value.has(f.id)
    if (activeNav.value === 'recent') return f.modified.includes('今天') || f.modified.includes('昨天')
    if (activeNav.value === 'trash') return false
    return true
  })
  if (currentFolder.value) list = list.filter(f => f.parent === currentFolder.value)
  if (query.value.trim()) list = list.filter(f => f.name.toLowerCase().includes(query.value.toLowerCase()))
  return [...list].sort((a, b) => sortBy.value === 'name' ? a.name.localeCompare(b.name, 'zh-CN') : (a.kind === 'folder' ? -1 : b.kind === 'folder' ? 1 : 0))
})
const selectedFile = computed(() => allFiles.find(f => f.id === selected.value) ?? null)
function iconFor(kind: FileKind) {
  return ({ folder: Folder, pdf: FileText, image: FileImage, video: FileVideo, audio: FileAudio, archive: FileArchive, code: Code2, file: FileText })[kind]
}
function colorFor(kind: FileKind) {
  return ({ folder: '#5f9cf7', pdf: '#e66b62', image: '#45a875', video: '#9b72cf', audio: '#9b72cf', archive: '#8b929b', code: '#4b9b79', file: '#6d83a6' })[kind]
}
function openFile(file: DriveFile) {
  if (file.kind === 'folder') { currentFolder.value = file.id; activeNav.value = 'all'; selected.value = null }
  else preview.value = file
}
function toggleStar(file: DriveFile) {
  const next = new Set(starred.value)
  next.has(file.id) ? next.delete(file.id) : next.add(file.id)
  starred.value = next
  toast.value = next.has(file.id) ? '已添加到星标' : '已取消星标'
  window.setTimeout(() => toast.value = '', 1800)
}
function downloadFile(file: DriveFile) {
  if (!file.url) { toast.value = '演示文件暂未配置下载地址'; window.setTimeout(() => toast.value = '', 1800); return }
  window.open(file.url, '_blank', 'noopener')
}
function selectNav(id: string) {
  activeNav.value = id; currentFolder.value = null; selected.value = null; mobileMenu.value = false
}
function closePreview() { preview.value = null }
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <button class="icon-button mobile-toggle" aria-label="打开菜单" @click="mobileMenu = !mobileMenu"><Menu :size="21" /></button>
      <a class="brand" href="#" @click.prevent="selectNav('home')">
        <span class="brand-mark"><Cloud :size="25" stroke-width="2.2" /></span>
        <span>WWHDrive</span>
      </a>
      <div class="search-wrap">
        <Search :size="20" />
        <input v-model="query" placeholder="搜索云端文件" aria-label="搜索文件" />
        <button v-if="query" class="search-clear" @click="query = ''" aria-label="清除搜索"><X :size="17" /></button>
        <button class="search-filter" aria-label="搜索选项"><SlidersHorizontal :size="19" /></button>
      </div>
      <div class="top-actions">
        <button class="icon-button" title="设置"><Settings2 :size="20" /></button>
        <button class="avatar" title="当前用户">W</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar" :class="{ 'sidebar-open': mobileMenu }">
        <button class="new-button" @click="toast = '文件来源配置功能正在开发中'"><Plus :size="21" /> 新建</button>
        <nav class="nav-list">
          <button v-for="item in navItems" :key="item.id" class="nav-item" :class="{ active: activeNav === item.id }" @click="selectNav(item.id)">
            <component :is="item.icon" :size="19" :stroke-width="activeNav === item.id ? 2.2 : 1.8" />
            <span>{{ item.label }}</span>
          </button>
        </nav>
        <div class="sidebar-divider"></div>
        <div class="storage-card">
          <div class="storage-heading"><Cloud :size="18" /><span>存储空间</span></div>
          <div class="storage-track"><span></span></div>
          <p>静态文件目录</p>
          <small>由你的文件来源提供存储</small>
        </div>
        <div class="sidebar-bottom"><span class="status-dot"></span> 静态模式运行中</div>
      </aside>

      <main class="main-content">
        <div class="welcome-row">
          <div>
            <p class="eyebrow">YOUR FILE SPACE</p>
            <h1>{{ currentFolder ? '文件夹' : navItems.find(n => n.id === activeNav)?.label }}</h1>
            <p class="subtitle">{{ currentFolder ? '浏览此文件夹中的内容' : '文件井然有序，灵感随时可达。' }}</p>
          </div>
          <button class="view-toggle" @click="view = view === 'list' ? 'grid' : 'list'" :title="view === 'list' ? '切换网格视图' : '切换列表视图'">
            <component :is="view === 'list' ? Grid2X2 : List" :size="18" />
          </button>
        </div>

        <div class="breadcrumb" v-if="currentFolder">
          <button @click="currentFolder = null">全部文件</button><span>/</span><strong>{{ allFiles.find(f => f.id === currentFolder)?.name }}</strong>
        </div>

        <section class="quick-access" v-if="activeNav === 'home' && !query && !currentFolder">
          <div class="section-heading"><h2>快速访问</h2><span>常用文件与文件夹</span></div>
          <div class="quick-grid">
            <button v-for="file in allFiles.filter(f => f.kind === 'folder').slice(0, 3)" :key="file.id" class="quick-card" @click="openFile(file)">
              <div class="quick-icon" :style="{ background: file.color + '20', color: file.color }"><Folder :size="22" fill="currentColor" /></div>
              <div class="quick-info"><strong>{{ file.name }}</strong><span>{{ file.modified }} 修改</span></div>
              <MoreVertical :size="17" class="muted-icon" @click.stop="toggleStar(file)" />
            </button>
          </div>
        </section>

        <section class="file-section">
          <div class="section-heading file-heading">
            <div><h2>{{ query ? '搜索结果' : '文件' }}</h2><span>{{ visibleFiles.length }} 个项目</span></div>
            <div class="file-tools">
              <div class="sort-control">
                <button class="tool-button" @click="sortOpen = !sortOpen"><ArrowUpDown :size="16" /> 排序 <ChevronDown :size="15" /></button>
                <div v-if="sortOpen" class="sort-menu">
                  <button @click="sortBy = 'modified'; sortOpen = false">最近修改</button>
                  <button @click="sortBy = 'name'; sortOpen = false">名称</button>
                </div>
              </div>
              <button class="tool-button filter-button"><SlidersHorizontal :size="16" /> 筛选</button>
            </div>
          </div>

          <div v-if="visibleFiles.length" class="file-list" :class="view">
            <div class="list-header" v-if="view === 'list'"><span>名称</span><span>所有者</span><span>上次修改</span><span>文件大小</span><span></span></div>
            <button v-for="file in visibleFiles" :key="file.id" class="file-row" :class="{ chosen: selected === file.id }" @click="selected = file.id" @dblclick="openFile(file)">
              <div class="file-name">
                <span class="file-icon" :style="{ color: colorFor(file.kind), background: colorFor(file.kind) + '18' }"><component :is="iconFor(file.kind)" :size="20" :fill="file.kind === 'folder' ? 'currentColor' : 'none'" /></span>
                <span class="name-text"><strong>{{ file.name }}</strong><small v-if="view === 'grid'">{{ file.modified }} · {{ file.size || '文件夹' }}</small></span>
                <Star v-if="starred.has(file.id)" :size="15" class="star-indicator" fill="#fbbc04" stroke="#fbbc04" />
              </div>
              <span class="owner-cell"><span class="mini-avatar">W</span> {{ file.owner }}</span>
              <span class="modified-cell">{{ file.modified }}</span>
              <span class="size-cell">{{ file.size || '—' }}</span>
              <span class="row-actions">
                <button title="加星标" @click.stop="toggleStar(file)"><Star :size="16" :fill="starred.has(file.id) ? '#fbbc04' : 'none'" :stroke="starred.has(file.id) ? '#fbbc04' : 'currentColor'" /></button>
                <button title="下载" @click.stop="downloadFile(file)"><Download :size="16" /></button>
                <button title="更多" @click.stop="preview = file"><MoreVertical :size="17" /></button>
              </span>
            </button>
          </div>
          <div v-else class="empty-state"><Search :size="34" /><strong>没有找到文件</strong><span>试试其他关键词，或者清除搜索条件。</span></div>
        </section>
        <footer class="page-footer">WWHDrive <span>·</span> 轻量静态文件浏览器 <span>·</span> Preview 0.1.0</footer>
      </main>
    </div>

    <div v-if="selectedFile" class="selection-bar">
      <span>{{ selectedFile.name }}</span><button @click="openFile(selectedFile)">打开</button><button @click="selected = null"><X :size="16" /></button>
    </div>

    <div v-if="preview" class="preview-backdrop" @click.self="closePreview">
      <section class="preview-panel">
        <header><div class="preview-title"><component :is="iconFor(preview.kind)" :size="20" /><strong>{{ preview.name }}</strong></div><button class="icon-button" @click="closePreview"><X :size="20" /></button></header>
        <div class="preview-content">
          <img v-if="preview.kind === 'image' && preview.url" :src="preview.url" :alt="preview.name" />
          <iframe v-else-if="preview.kind === 'pdf' && preview.url" :src="preview.url" title="PDF 预览"></iframe>
          <div v-else class="preview-placeholder"><component :is="iconFor(preview.kind)" :size="54" /><strong>{{ preview.name }}</strong><span>此文件类型暂不支持在线预览</span></div>
        </div>
        <div class="preview-meta"><span>所有者：{{ preview.owner }}</span><span>修改时间：{{ preview.modified }}</span><span>大小：{{ preview.size || '—' }}</span></div>
        <div class="preview-actions"><button class="secondary-button" @click="toggleStar(preview)"><Star :size="17" /> {{ starred.has(preview.id) ? '取消星标' : '添加星标' }}</button><button class="primary-button" @click="downloadFile(preview)"><Download :size="17" /> 打开 / 下载</button></div>
      </section>
    </div>
    <Transition name="toast"><div v-if="toast" class="toast-message"><Check :size="17" /> {{ toast }}</div></Transition>
  </div>
</template>