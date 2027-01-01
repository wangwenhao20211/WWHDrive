<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Search, Menu, Cloud, House, HardDrive, Clock3, Star, Trash2, Settings2,
  Grid2X2, List, ArrowUpDown, ChevronDown, ChevronRight, Download, MoreVertical,
  Folder, FileText, FileImage, FileVideo, FileAudio, FileArchive, FileCode2,
  X, Check, SlidersHorizontal, RotateCcw, ExternalLink, RefreshCw, AlertCircle,
  File, Moon, Sun, CircleHelp, FolderOpen, ArrowLeft, Filter, Copy, Info
} from 'lucide-vue-next'
import { loadIndex, emptyIndex } from './data'
import type { DriveFile, FileKind, SourceInfo } from './types'

type Entry = { id: string; name: string; kind: FileKind; path: string; sourceId: string; sourceName: string; file?: DriveFile; count?: number }
type NavId = 'home' | 'all' | 'recent' | 'starred' | 'trash'

const index = ref({ ...emptyIndex })
const loading = ref(true)
const loadError = ref('')
const query = ref('')
const activeNav = ref<NavId>('home')
const selectedSource = ref('')
const currentFolder = ref('')
const view = ref<'list' | 'grid'>('list')
const sortBy = ref<'name' | 'modified' | 'size' | 'type'>('modified')
const sortDesc = ref(true)
const typeFilter = ref('all')
const showFilters = ref(false)
const showSort = ref(false)
const showMobileMenu = ref(false)
const showSettings = ref(false)
const preview = ref<DriveFile | null>(null)
const selected = ref('')
const toast = ref('')
const textContent = ref('')
const textLoading = ref(false)
const textError = ref('')
const theme = ref<'light' | 'dark'>('light')
const starred = ref(new Set<string>())
const trashed = ref(new Set<string>())
const recent = ref<string[]>([])
const toastTimer = ref<number | undefined>()

function readSet(key: string): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')) } catch { return new Set() }
}
function saveSet(key: string, value: Set<string>) {
  try { localStorage.setItem(key, JSON.stringify([...value])) } catch { /* storage can be disabled */ }
}
function notify(message: string) {
  toast.value = message
  if (toastTimer.value) window.clearTimeout(toastTimer.value)
  toastTimer.value = window.setTimeout(() => toast.value = '', 2200)
}
async function refreshIndex() {
  loading.value = true
  loadError.value = ''
  try {
    index.value = await loadIndex()
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : String(error)
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  starred.value = readSet('wwhdrive-starred')
  trashed.value = readSet('wwhdrive-trash')
  try {
    recent.value = JSON.parse(localStorage.getItem('wwhdrive-recent') || '[]')
    const savedTheme = localStorage.getItem('wwhdrive-theme')
    if (savedTheme === 'dark' || savedTheme === 'light') theme.value = savedTheme
  } catch { /* ignore malformed local preferences */ }
  refreshIndex()
})
onBeforeUnmount(() => { if (toastTimer.value) window.clearTimeout(toastTimer.value) })
watch(starred, value => saveSet('wwhdrive-starred', value), { deep: true })
watch(trashed, value => saveSet('wwhdrive-trash', value), { deep: true })
watch(theme, value => {
  try { localStorage.setItem('wwhdrive-theme', value) } catch { /* ignore */ }
})
const navItems = [
  { id: 'home' as NavId, label: '首页', icon: House },
  { id: 'all' as NavId, label: '全部文件', icon: HardDrive },
  { id: 'recent' as NavId, label: '最近访问', icon: Clock3 },
  { id: 'starred' as NavId, label: '已加星标', icon: Star },
  { id: 'trash' as NavId, label: '回收站', icon: Trash2 }
]
const sources = computed(() => index.value.sources)
const activeSource = computed(() => sources.value.find(source => source.id === selectedSource.value))
const allFiles = computed(() => index.value.files.filter(file => !trashed.value.has(file.id)))
const selectedFile = computed(() => index.value.files.find(file => file.id === selected.value) || null)
const previewUrl = computed(() => preview.value?.proxyUrl || preview.value?.url || '')
const pageTitle = computed(() => {
  if (query.value.trim()) return '搜索结果'
  if (currentFolder.value) return currentFolder.value.split('/').pop() || '文件夹'
  if (selectedSource.value) return activeSource.value?.name || '文件来源'
  return navItems.find(item => item.id === activeNav.value)?.label || '首页'
})
const sourceFiles = computed(() => {
  let list = index.value.files
  if (selectedSource.value) list = list.filter(file => file.sourceId === selectedSource.value)
  if (activeNav.value === 'starred') list = list.filter(file => starred.value.has(file.id))
  if (activeNav.value === 'trash') list = index.value.files.filter(file => trashed.value.has(file.id))
  if (activeNav.value === 'recent') list = list.filter(file => recent.value.includes(file.id))
  if (activeNav.value === 'home' && !selectedSource.value) list = list.filter(file => !trashed.value.has(file.id))
  if (activeNav.value !== 'trash') list = list.filter(file => !trashed.value.has(file.id))
  return list
})
function makeEntries(): Entry[] {
  const files = sourceFiles.value
  const term = query.value.trim().toLocaleLowerCase()
  if (term) {
    return files.filter(file => `${file.name} ${file.path} ${file.sourceName}`.toLocaleLowerCase().includes(term))
      .filter(file => typeFilter.value === 'all' || file.kind === typeFilter.value)
      .map(file => ({ id: file.id, name: file.name, kind: file.kind, path: file.path, sourceId: file.sourceId, sourceName: file.sourceName, file }))
  }
  if (activeNav.value === 'trash' || activeNav.value === 'recent' || activeNav.value === 'starred') {
    return files.filter(file => typeFilter.value === 'all' || file.kind === typeFilter.value)
      .map(file => ({ id: file.id, name: file.name, kind: file.kind, path: file.path, sourceId: file.sourceId, sourceName: file.sourceName, file }))
  }
  const entries = new Map<string, Entry>()
  for (const file of files) {
    const parts = file.path.split('/').filter(Boolean)
    const parent = currentFolder.value
    const prefix = parent ? parent + '/' : ''
    if (parent && !file.path.startsWith(prefix)) continue
    const remainder = parent ? file.path.slice(prefix.length) : file.path
    if (!remainder) continue
    const segments = remainder.split('/')
    if (segments.length > 1) {
      const folderName = segments[0]
      const folderPath = prefix + folderName
      const id = `folder:${file.sourceId}:${folderPath}`
      if (!entries.has(id)) entries.set(id, { id, name: folderName, kind: 'folder', path: folderPath, sourceId: file.sourceId, sourceName: file.sourceName, count: 0 })
      entries.get(id)!.count!++
    } else if (typeFilter.value === 'all' || file.kind === typeFilter.value) {
      entries.set(file.id, { id: file.id, name: file.name, kind: file.kind, path: file.path, sourceId: file.sourceId, sourceName: file.sourceName, file })
    }
  }
  return [...entries.values()]
}
const entries = computed(() => {
  const result = makeEntries()
  return result.sort((a, b) => {
    if (a.kind === 'folder' && b.kind !== 'folder') return -1
    if (b.kind === 'folder' && a.kind !== 'folder') return 1
    let value = 0
    if (sortBy.value === 'name') value = a.name.localeCompare(b.name, 'zh-CN', { numeric: true })
    else if (sortBy.value === 'size') value = (a.file?.size || 0) - (b.file?.size || 0)
    else if (sortBy.value === 'type') value = a.kind.localeCompare(b.kind)
    else value = (a.file?.modified ? Date.parse(a.file.modified) : 0) - (b.file?.modified ? Date.parse(b.file.modified) : 0)
    return sortDesc.value ? -value : value
  })
})
const quickEntries = computed(() => makeEntries().filter(entry => entry.kind === 'folder').slice(0, 4))
const currentPathParts = computed(() => currentFolder.value.split('/').filter(Boolean))
const sourceStatusText = computed(() => {
  const errors = sources.value.filter(source => source.status === 'error').length
  return errors ? `${errors} 个来源读取失败` : `${index.value.totals.files} 个文件`
})
function iconFor(kind: FileKind) {
  return ({ folder: Folder, pdf: FileText, image: FileImage, video: FileVideo, audio: FileAudio, archive: FileArchive, text: FileCode2, file: File })[kind]
}
function colorFor(kind: FileKind) {
  return ({ folder: '#4285f4', pdf: '#d65b50', image: '#18865b', video: '#8b63c7', audio: '#8b63c7', archive: '#727983', text: '#18865b', file: '#60758f' })[kind]
}
function formatSize(bytes: number | null | undefined) {
  if (bytes == null || !Number.isFinite(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let size = bytes / 1024
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit++ }
  return `${size.toFixed(size >= 100 ? 0 : size >= 10 ? 1 : 2)} ${units[unit]}`
}
function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}
function selectNav(id: NavId) {
  activeNav.value = id
  selectedSource.value = ''
  currentFolder.value = ''
  selected.value = ''
  query.value = ''
  showMobileMenu.value = false
}
function selectSource(source: SourceInfo) {
  activeNav.value = 'all'
  selectedSource.value = source.id
  currentFolder.value = ''
  selected.value = ''
  query.value = ''
  showMobileMenu.value = false
}
function openEntry(entry: Entry) {
  if (entry.kind === 'folder') {
    selectedSource.value = entry.sourceId
    activeNav.value = 'all'
    currentFolder.value = entry.path
    selected.value = ''
    return
  }
  if (entry.file) openFile(entry.file)
}
function openFile(file: DriveFile) {
  preview.value = file
  selected.value = file.id
  const next = [file.id, ...recent.value.filter(id => id !== file.id)].slice(0, 30)
  recent.value = next
  try { localStorage.setItem('wwhdrive-recent', JSON.stringify(next)) } catch { /* ignore */ }
  textContent.value = ''
  textError.value = ''
  if (file.kind === 'text' && file.size !== null && file.size > 1024 * 1024) {
    textError.value = '文件超过 1 MB，已跳过在线文本预览。'
    return
  }
  if (file.kind === 'text') {
    textLoading.value = true
    fetch(file.proxyUrl || file.url).then(response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      return response.text()
    }).then(text => { textContent.value = text.slice(0, 200000) })
      .catch(error => { textError.value = `文本加载失败：${error instanceof Error ? error.message : String(error)}` })
      .finally(() => textLoading.value = false)
  }
}
function toggleStar(file: DriveFile) {
  const next = new Set(starred.value)
  if (next.has(file.id)) { next.delete(file.id); notify('已取消星标') }
  else { next.add(file.id); notify('已添加到星标') }
  starred.value = next
}
function moveToTrash(file: DriveFile) {
  trashed.value = new Set([...trashed.value, file.id])
  if (preview.value?.id === file.id) preview.value = null
  selected.value = ''
  notify('已移至回收站（仅影响当前浏览器）')
}
function restoreFile(file: DriveFile) {
  const next = new Set(trashed.value)
  next.delete(file.id)
  trashed.value = next
  notify('文件已恢复')
}
function permanentlyRemove(file: DriveFile) {
  const next = new Set(trashed.value)
  next.delete(file.id)
  trashed.value = next
  notify('已从本地回收站移除')
}
function downloadFile(file: DriveFile) {
  const url = file.proxyUrl || file.url
  if (!url) { notify('此文件没有可用的下载地址'); return }
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.download = file.name
  document.body.appendChild(link)
  link.click()
  link.remove()
}
function closePreview() { preview.value = null; textContent.value = ''; textError.value = '' }
function goUp() {
  const parts = currentPathParts.value
  parts.pop()
  currentFolder.value = parts.join('/')
}
function toggleSort(field: typeof sortBy.value) {
  if (sortBy.value === field) sortDesc.value = !sortDesc.value
  else { sortBy.value = field; sortDesc.value = field !== 'name' }
  showSort.value = false
}
function clearFilters() { query.value = ''; typeFilter.value = 'all'; selected.value = '' }
function sourceLabel(type: string) {
  return ({ 'github-release': 'GitHub Releases', 'github-repo': 'GitHub 仓库', 'gitee-release': 'Gitee Releases', 'huggingface-dataset': 'Hugging Face 数据集', url: '直连 URL' } as Record<string, string>)[type] || type
}
function copyText(value: string) {
  navigator.clipboard?.writeText(value).then(() => notify('已复制')).catch(() => notify('复制失败'))
}
function toggleTheme() { theme.value = theme.value === 'light' ? 'dark' : 'light' }
function openConfig() {
  showSettings.value = true
  showMobileMenu.value = false
}
function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { closePreview(); showSettings.value = false; showMobileMenu.value = false }
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName)) {
    event.preventDefault()
    document.querySelector<HTMLInputElement>('.search-input')?.focus()
  }
}
onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <div class="app-shell" :data-theme="theme">
    <header class="topbar">
      <button class="icon-button mobile-toggle" aria-label="打开导航" @click="showMobileMenu = !showMobileMenu"><Menu :size="21" /></button>
      <a class="brand" href="./" @click.prevent="selectNav('home')">
        <span class="brand-mark"><Cloud :size="25" stroke-width="2.2" /></span>
        <span>{{ index.site.title || 'WWHDrive' }}</span>
      </a>
      <div class="search-wrap">
        <Search :size="20" />
        <input v-model="query" class="search-input" placeholder="搜索文件名称、路径或来源" aria-label="搜索文件" />
        <kbd class="search-shortcut">/</kbd>
        <button v-if="query" class="search-clear" @click="query = ''" aria-label="清除搜索"><X :size="17" /></button>
        <button class="search-filter" aria-label="筛选文件类型" :class="{ 'is-active': showFilters }" @click="showFilters = !showFilters"><SlidersHorizontal :size="19" /></button>
      </div>
      <div class="top-actions">
        <button class="icon-button" :title="theme === 'light' ? '切换深色模式' : '切换浅色模式'" @click="toggleTheme"><Moon v-if="theme === 'light'" :size="19" /><Sun v-else :size="19" /></button>
        <button class="icon-button" title="设置" @click="openConfig"><Settings2 :size="20" /></button>
        <div class="avatar" title="静态站点">W</div>
      </div>
    </header>

    <div v-if="showMobileMenu" class="mobile-scrim" @click="showMobileMenu = false"></div>
    <div class="workspace">
      <aside class="sidebar" :class="{ 'sidebar-open': showMobileMenu }">
        <button class="new-button" @click="openConfig"><PlusIcon /> 配置来源</button>
        <nav class="nav-list">
          <button v-for="item in navItems" :key="item.id" class="nav-item" :class="{ active: activeNav === item.id && !selectedSource }" @click="selectNav(item.id)">
            <component :is="item.icon" :size="19" />
            <span>{{ item.label }}</span>
            <span v-if="item.id === 'starred' && starred.size" class="nav-count">{{ starred.size }}</span>
            <span v-if="item.id === 'trash' && trashed.size" class="nav-count">{{ trashed.size }}</span>
          </button>
        </nav>
        <div class="sidebar-divider"></div>
        <div class="source-heading"><span>文件来源</span><span>{{ sources.length }}</span></div>
        <nav class="source-list">
          <button v-for="source in sources" :key="source.id" class="source-item" :class="{ active: selectedSource === source.id }" @click="selectSource(source)">
            <span class="source-dot" :class="{ failed: source.status === 'error' }"></span>
            <span class="source-name">{{ source.name }}</span>
            <span class="source-count">{{ source.count }}</span>
          </button>
          <div v-if="!sources.length && !loading" class="source-empty">还没有添加来源</div>
        </nav>
        <div class="sidebar-divider"></div>
        <div class="storage-card">
          <div class="storage-heading"><Cloud :size="18" /><span>文件索引</span></div>
          <div class="storage-track"><span :style="{ width: index.totals.files ? '100%' : '0%' }"></span></div>
          <p>{{ sourceStatusText }}</p>
          <small>构建时生成 · 浏览器本地偏好</small>
        </div>
        <div class="sidebar-bottom"><span class="status-dot"></span> 静态模式运行中</div>
      </aside>

      <main class="main-content">
        <div class="welcome-row">
          <div>
            <p class="eyebrow">YOUR FILE SPACE</p>
            <h1>{{ pageTitle }}</h1>
            <p class="subtitle">{{ activeSource ? sourceLabel(activeSource.type) + (activeSource.repo ? ' · ' + activeSource.repo : '') : '文件井然有序，灵感随时可达。' }}</p>
          </div>
          <div class="welcome-actions">
            <button class="view-toggle" @click="view = view === 'list' ? 'grid' : 'list'" :title="view === 'list' ? '切换网格视图' : '切换列表视图'">
              <component :is="view === 'list' ? Grid2X2 : List" :size="18" />
            </button>
          </div>
        </div>

        <div v-if="currentFolder" class="breadcrumb">
          <button @click="currentFolder = ''"><HardDrive :size="14" /> 根目录</button>
          <template v-for="(part, i) in currentPathParts" :key="i">
            <ChevronRight :size="14" />
            <button v-if="i < currentPathParts.length - 1" @click="currentFolder = currentPathParts.slice(0, i + 1).join('/')">{{ part }}</button>
            <strong v-else>{{ part }}</strong>
          </template>
          <button class="breadcrumb-up" title="返回上一级" @click="goUp"><ArrowLeft :size="15" /></button>
        </div>

        <section v-if="activeNav === 'home' && !query && !currentFolder && !selectedSource && quickEntries.length" class="quick-access">
          <div class="section-heading"><h2>快速访问</h2><span>常用文件夹</span></div>
          <div class="quick-grid">
            <button v-for="entry in quickEntries" :key="entry.id" class="quick-card" @click="openEntry(entry)">
              <div class="quick-icon"><Folder :size="22" fill="currentColor" /></div>
              <div class="quick-info"><strong>{{ entry.name }}</strong><span>{{ entry.count || 0 }} 个文件</span></div>
              <ChevronRight :size="17" class="muted-icon" />
            </button>
          </div>
        </section>

        <div v-if="showFilters" class="filter-panel">
          <div class="filter-label"><Filter :size="16" /> 文件类型</div>
          <div class="filter-chips">
            <button v-for="option in [{id:'all',label:'全部'},{id:'folder',label:'文件夹'},{id:'image',label:'图片'},{id:'video',label:'视频'},{id:'audio',label:'音频'},{id:'pdf',label:'PDF'},{id:'text',label:'文本'},{id:'archive',label:'压缩包'}]" :key="option.id" :class="{ active: typeFilter === option.id }" @click="typeFilter = option.id">{{ option.label }}</button>
          </div>
        </div>

        <section class="file-section">
          <div class="section-heading file-heading">
            <div><h2>{{ query ? '搜索结果' : activeNav === 'trash' ? '回收站' : '文件' }}</h2><span>{{ entries.length }} 个项目</span></div>
            <div class="file-tools">
              <div class="sort-control">
                <button class="tool-button" @click="showSort = !showSort"><ArrowUpDown :size="16" /> 排序 <ChevronDown :size="15" /></button>
                <div v-if="showSort" class="sort-menu">
                  <button @click="toggleSort('modified')">修改时间</button>
                  <button @click="toggleSort('name')">名称</button>
                  <button @click="toggleSort('size')">文件大小</button>
                  <button @click="toggleSort('type')">文件类型</button>
                </div>
              </div>
              <button class="tool-button clear-button" v-if="query || typeFilter !== 'all'" @click="clearFilters"><X :size="15" /> 清除</button>
              <button class="tool-button filter-button" :class="{ 'is-active': showFilters }" @click="showFilters = !showFilters"><SlidersHorizontal :size="16" /> 筛选</button>
            </div>
          </div>

          <div v-if="loading" class="state-panel"><RefreshCw :size="25" class="spin" /><strong>正在加载文件索引</strong><span>读取静态文件清单…</span></div>
          <div v-else-if="loadError" class="state-panel error-state"><AlertCircle :size="28" /><strong>文件索引暂时不可用</strong><span>{{ loadError }}</span><button class="primary-button" @click="refreshIndex"><RefreshCw :size="16" /> 重试</button></div>
          <div v-else-if="entries.length" class="file-list" :class="view">
            <div class="list-header" v-if="view === 'list'"><span>名称</span><span>来源</span><span>修改时间</span><span>文件大小</span><span></span></div>
            <button v-for="entry in entries" :key="entry.id" class="file-row" :class="{ chosen: selected === entry.id }" @click="selected = entry.id" @dblclick="openEntry(entry)">
              <div class="file-name">
                <span class="file-icon" :style="{ color: colorFor(entry.kind), background: colorFor(entry.kind) + '18' }"><component :is="iconFor(entry.kind)" :size="20" :fill="entry.kind === 'folder' ? 'currentColor' : 'none'" /></span>
                <span class="name-text"><strong>{{ entry.name }}</strong><small v-if="view === 'grid'">{{ entry.sourceName }} · {{ entry.file ? formatSize(entry.file.size) : (entry.count || 0) + ' 个文件' }}</small></span>
                <Star v-if="entry.file && starred.has(entry.file.id)" :size="15" class="star-indicator" fill="#fbbc04" stroke="#fbbc04" />
              </div>
              <span class="owner-cell"><span class="mini-avatar">{{ entry.sourceName.slice(0,1).toUpperCase() }}</span> {{ entry.sourceName }}</span>
              <span class="modified-cell">{{ entry.file ? formatDate(entry.file.modified) : '—' }}</span>
              <span class="size-cell">{{ entry.file ? formatSize(entry.file.size) : (entry.count || 0) + ' 项' }}</span>
              <span class="row-actions">
                <button v-if="entry.file && activeNav === 'trash'" title="恢复" @click.stop="restoreFile(entry.file)"><RotateCcw :size="16" /></button>
                <button v-else-if="entry.file" title="加星标" @click.stop="toggleStar(entry.file)"><Star :size="16" :fill="starred.has(entry.file.id) ? '#fbbc04' : 'none'" :stroke="starred.has(entry.file.id) ? '#fbbc04' : 'currentColor'" /></button>
                <button v-if="entry.file && activeNav !== 'trash'" title="下载" @click.stop="downloadFile(entry.file)"><Download :size="16" /></button>
                <button v-if="entry.file && activeNav !== 'trash'" title="移至回收站" @click.stop="moveToTrash(entry.file)"><Trash2 :size="16" /></button>
                <button v-if="entry.file && activeNav === 'trash'" title="永久移除" @click.stop="permanentlyRemove(entry.file)"><X :size="16" /></button>
                <button v-if="entry.file && activeNav !== 'trash'" title="预览" @click.stop="openFile(entry.file)"><MoreVertical :size="17" /></button>
              </span>
            </button>
          </div>
          <div v-else class="empty-state">
            <div class="empty-icon"><FolderOpen :size="32" /></div>
            <strong>{{ activeNav === 'trash' ? '回收站是空的' : query ? '没有找到文件' : '这里还没有文件' }}</strong>
            <span>{{ activeNav === 'trash' ? '移入回收站的项目会显示在这里。' : query ? '试试其他关键词，或者清除筛选条件。' : '先在配置文件中添加一个文件来源，就能在这里浏览文件。' }}</span>
            <button v-if="!query && activeNav !== 'trash'" class="secondary-button" @click="openConfig"><Settings2 :size="16" /> 查看配置方法</button>
            <button v-if="query || typeFilter !== 'all'" class="secondary-button" @click="clearFilters"><X :size="16" /> 清除筛选</button>
          </div>
        </section>

        <div v-if="index.errors.length" class="source-warning"><AlertCircle :size="15" /><span>{{ index.errors.length }} 个来源在构建时未能读取，详情见构建日志或 data/index.json。</span></div>
        <footer class="page-footer">{{ index.site.title || 'WWHDrive' }} <span>·</span> 轻量静态文件浏览器 <span>·</span> {{ index.totals.files }} 个文件</footer>
      </main>
    </div>

    <div v-if="selectedFile && activeNav !== 'trash'" class="selection-bar">
      <span>{{ selectedFile.name }}</span><button @click="openFile(selectedFile)">打开</button><button @click="downloadFile(selectedFile)">下载</button><button @click="selected = ''"><X :size="16" /></button>
    </div>

    <div v-if="preview" class="preview-backdrop" @click.self="closePreview">
      <section class="preview-panel">
        <header><div class="preview-title"><component :is="iconFor(preview.kind)" :size="20" /><strong>{{ preview.name }}</strong></div><button class="icon-button" @click="closePreview"><X :size="20" /></button></header>
        <div class="preview-content">
          <img v-if="preview.kind === 'image'" :src="previewUrl" :alt="preview.name" />
          <iframe v-else-if="preview.kind === 'pdf'" :src="previewUrl" title="PDF 预览"></iframe>
          <video v-else-if="preview.kind === 'video'" :src="previewUrl" controls playsinline></video>
          <audio v-else-if="preview.kind === 'audio'" :src="previewUrl" controls></audio>
          <div v-else-if="preview.kind === 'text'" class="text-preview">
            <div v-if="textLoading" class="preview-placeholder"><RefreshCw class="spin" :size="28" /><span>正在加载文本…</span></div>
            <div v-else-if="textError" class="preview-placeholder"><AlertCircle :size="28" /><span>{{ textError }}</span><a :href="previewUrl" target="_blank" rel="noopener">直接打开文件 <ExternalLink :size="14" /></a></div>
            <pre v-else>{{ textContent }}</pre>
          </div>
          <div v-else class="preview-placeholder"><component :is="iconFor(preview.kind)" :size="54" /><strong>{{ preview.name }}</strong><span>此文件类型不支持内置预览，可以直接下载。</span></div>
        </div>
        <div class="preview-meta">
          <span>来源：{{ preview.sourceName }}</span><span>修改时间：{{ formatDate(preview.modified) }}</span><span>大小：{{ formatSize(preview.size) }}</span>
          <span v-if="preview.version">版本：{{ preview.version }}</span>
        </div>
        <div class="preview-actions">
          <button class="secondary-button" @click="toggleStar(preview)"><Star :size="17" /> {{ starred.has(preview.id) ? '取消星标' : '添加星标' }}</button>
          <button class="primary-button" @click="downloadFile(preview)"><Download :size="17" /> 下载文件</button>
        </div>
      </section>
    </div>

    <div v-if="showSettings" class="dialog-backdrop" @click.self="showSettings = false">
      <section class="settings-dialog">
        <header><div><Settings2 :size="21" /><strong>WWHDrive 设置与配置</strong></div><button class="icon-button" @click="showSettings = false"><X :size="20" /></button></header>
        <div class="settings-body">
          <div class="settings-intro"><div class="settings-logo"><Cloud :size="25" /></div><div><strong>由配置文件驱动</strong><p>WWHDrive 是静态文件浏览器。文件列表在构建时生成，浏览器不需要连接 GitHub 等 API。</p></div></div>
          <h3>添加文件来源</h3>
          <p>在仓库根目录编辑 <code>wwhdrive.config.json</code>，在 <code>sources</code> 数组中添加来源，然后重新构建。</p>
          <div class="config-example">
            <div class="code-toolbar"><span>wwhdrive.config.json 示例</span><button @click="copyText(configExample)"><Copy :size="14" /> 复制</button></div>
            <pre>{{ configExample }}</pre>
          </div>
          <h3>支持的来源</h3>
          <div class="provider-grid">
            <div><strong>GitHub Releases</strong><span>读取发行版及其附件</span></div>
            <div><strong>GitHub 仓库</strong><span>读取仓库文件树</span></div>
            <div><strong>Gitee Releases</strong><span>读取发行版附件</span></div>
            <div><strong>Hugging Face</strong><span>读取数据集文件树</span></div>
            <div><strong>普通 URL</strong><span>手动登记文件直链</span></div>
          </div>
          <h3>预览与下载</h3>
          <p>支持图片、视频、音频、PDF、文本和代码预览。下载默认直连来源；可对来源启用 Pages 下载代理，以支持 Range 分段请求并减少浏览器跨域限制。</p>
          <h3>本地偏好</h3>
          <p>星标、最近访问、回收站和主题保存在当前浏览器，不会修改远程仓库或删除源文件。</p>
          <div class="settings-footer"><span><Info :size="15" /> 当前索引生成于 {{ index.generatedAt ? new Date(index.generatedAt).toLocaleString('zh-CN') : '尚未生成' }}</span><button class="secondary-button" @click="refreshIndex"><RefreshCw :size="15" /> 重新加载索引</button></div>
        </div>
      </section>
    </div>

    <Transition name="toast"><div v-if="toast" class="toast-message"><Check :size="17" /> {{ toast }}</div></Transition>
  </div>
</template>

<script lang="ts">
const configExample = `{
  "sources": [
    {
      "id": "my-release",
      "name": "我的 GitHub 发布",
      "type": "github-release",
      "repo": "owner/repository",
      "proxy": true
    },
    {
      "id": "my-dataset",
      "name": "模型数据集",
      "type": "huggingface-dataset",
      "repo": "namespace/dataset",
      "revision": "main",
      "proxy": false
    }
  ]
}`
const PlusIcon = {
  props: {},
  template: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
}
export default { components: { PlusIcon }, setup() { return { configExample } } }
</script>
