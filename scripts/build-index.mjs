import fs from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const configPath = path.join(root, 'wwhdrive.config.json')
const outputPath = path.join(root, 'public', 'data', 'index.json')
const config = JSON.parse(await fs.readFile(configPath, 'utf8'))
const files = []
const sources = []
const errors = []

const mimeByExt = {
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4',
  '.txt': 'text/plain', '.md': 'text/markdown', '.json': 'application/json', '.js': 'text/javascript',
  '.ts': 'text/typescript', '.css': 'text/css', '.html': 'text/html', '.xml': 'application/xml',
  '.yml': 'text/yaml', '.yaml': 'text/yaml', '.csv': 'text/csv', '.log': 'text/plain',
  '.zip': 'application/zip', '.7z': 'application/x-7z-compressed', '.rar': 'application/vnd.rar',
  '.gz': 'application/gzip', '.tar': 'application/x-tar'
}
const extKind = ext => {
  if (ext === '.pdf') return 'pdf'
  if (['.png','.jpg','.jpeg','.gif','.webp','.svg','.avif','.bmp'].includes(ext)) return 'image'
  if (['.mp4','.webm','.mov','.m4v','.mkv'].includes(ext)) return 'video'
  if (['.mp3','.wav','.ogg','.flac','.m4a','.aac'].includes(ext)) return 'audio'
  if (['.zip','.7z','.rar','.gz','.tar','.bz2','.xz'].includes(ext)) return 'archive'
  if (['.md','.txt','.json','.js','.ts','.jsx','.tsx','.css','.html','.xml','.yml','.yaml','.csv','.log','.sh','.py','.java','.c','.cpp','.h','.toml','.ini'].includes(ext)) return 'text'
  return 'file'
}
const normalizePath = value => String(value || '').replaceAll('\\', '/').replace(/^\/+/, '').split('/').filter(p => p && p !== '.' && p !== '..').join('/')
const safeId = value => String(value).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'source'
const parseDate = value => {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toISOString()
}
async function requestJson(url, headers = {}) {
  let lastError
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { 'User-Agent': 'WWHDrive/0.2 (+static index builder)', ...headers } })
      if (!response.ok) {
        const detail = (await response.text()).slice(0, 300)
        throw new Error(`HTTP ${response.status} for ${url}: ${detail}`)
      }
      return { data: await response.json(), response }
    } catch (error) {
      lastError = error
      if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 700 * (attempt + 1)))
    }
  }
  throw lastError
}
function addFile(source, entry) {
  const url = String(entry.url || '')
  if (!url.startsWith('https://')) return
  const filePath = normalizePath(entry.path || entry.name || new URL(url).pathname.split('/').pop() || 'download')
  const name = String(entry.name || filePath.split('/').pop() || 'download')
  const ext = path.extname(name).toLowerCase()
  const size = Number.isFinite(Number(entry.size)) && Number(entry.size) >= 0 ? Number(entry.size) : null
  const id = `${source.id}:${filePath}`
  if (files.some(file => file.id === id)) return
  files.push({
    id, sourceId: source.id, sourceName: source.name, path: filePath, name,
    kind: extKind(ext), mime: entry.mime || mimeByExt[ext] || 'application/octet-stream',
    size, modified: parseDate(entry.modified), url, proxy: entry.proxy ?? source.proxy ?? false,
    description: entry.description || '', version: entry.version || ''
  })
}
function withinPrefix(filePath, prefix) {
  const p = normalizePath(prefix)
  return !p || filePath === p || filePath.startsWith(p + '/')
}
function relativeToPrefix(filePath, prefix) {
  const p = normalizePath(prefix)
  return p && filePath.startsWith(p + '/') ? filePath.slice(p.length + 1) : filePath
}

for (const raw of config.sources || []) {
  const source = { ...raw, id: safeId(raw.id), name: String(raw.name || raw.id || 'Source') }
  const start = files.length
  try {
    if (source.type === 'github-release') {
      if (!source.repo || !/^[\\w.-]+\\/[\\w.-]+$/.test(source.repo)) throw new Error('repo must be owner/name')
      const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}
      const { data } = await requestJson(`https://api.github.com/repos/${source.repo}/releases?per_page=100`, { Accept: 'application/vnd.github+json', ...headers })
      for (const release of data) {
        if (release.draft || (release.prerelease && !source.includePrereleases)) continue
        for (const asset of release.assets || []) addFile(source, {
          name: asset.name, path: `releases/${release.tag_name}/${asset.name}`,
          url: asset.browser_download_url, size: asset.size, modified: asset.updated_at || release.published_at,
          description: release.name || release.tag_name, version: release.tag_name
        })
      }
    } else if (source.type === 'github-repo') {
      if (!source.repo || !/^[\\w.-]+\\/[\\w.-]+$/.test(source.repo)) throw new Error('repo must be owner/name')
      const branch = source.branch || 'main'
      const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}
      const { data } = await requestJson(`https://api.github.com/repos/${source.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, { Accept: 'application/vnd.github+json', ...headers })
      if (data.truncated) errors.push({ sourceId: source.id, message: 'GitHub tree is truncated; this repository has more files than the API returned.' })
      for (const item of data.tree || []) {
        if (item.type !== 'blob' || !withinPrefix(item.path, source.path)) continue
        const filePath = relativeToPrefix(item.path, source.path)
        addFile(source, {
          name: filePath.split('/').pop(), path: filePath,
          url: `https://raw.githubusercontent.com/${source.repo}/${encodeURIComponent(branch)}/${item.path.split('/').map(encodeURIComponent).join('/')}`,
          size: item.size, modified: null
        })
      }
    } else if (source.type === 'gitee-release') {
      if (!source.repo || !/^[\\w.-]+\\/[\\w.-]+$/.test(source.repo)) throw new Error('repo must be owner/name')
      const url = new URL(`https://gitee.com/api/v5/repos/${source.repo}/releases`)
      url.searchParams.set('per_page', '100')
      if (process.env.GITEE_TOKEN) url.searchParams.set('access_token', process.env.GITEE_TOKEN)
      const { data } = await requestJson(url.toString())
      for (const release of data) {
        if (release.prerelease && !source.includePrereleases) continue
        const assets = release.assets || release.attach_files || []
        for (const asset of assets) addFile(source, {
          name: asset.name || asset.filename, path: `releases/${release.tag_name || release.tag}/${asset.name || asset.filename}`,
          url: asset.browser_download_url || asset.download_url || asset.url,
          size: asset.size, modified: asset.updated_at || release.published_at,
          description: release.name || release.body, version: release.tag_name || release.tag
        })
      }
    } else if (source.type === 'huggingface-dataset') {
      if (!source.repo || !source.repo.includes('/')) throw new Error('repo must be namespace/dataset')
      const revision = source.revision || 'main'
      const headers = process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {}
      const url = `https://huggingface.co/api/datasets/${source.repo}/tree/${encodeURIComponent(revision)}?recursive=true&expand=true&limit=1000`
      const { data } = await requestJson(url, headers)
      for (const item of data || []) {
        if (item.type !== 'file' || !withinPrefix(item.path, source.path)) continue
        const filePath = relativeToPrefix(item.path, source.path)
        addFile(source, {
          name: filePath.split('/').pop(), path: filePath,
          url: `https://huggingface.co/datasets/${source.repo}/resolve/${encodeURIComponent(revision)}/${item.path.split('/').map(encodeURIComponent).join('/')}`,
          size: item.size, modified: item.lastCommit?.date || item.last_commit?.date
        })
      }
    } else if (source.type === 'url') {
      for (const entry of source.files || []) addFile(source, entry)
    } else {
      throw new Error(`Unsupported source type: ${source.type}`)
    }
    sources.push({ id: source.id, name: source.name, type: source.type, repo: source.repo || '', count: files.length - start, status: 'ok' })
    console.log(`✓ ${source.name}: ${files.length - start} files`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    errors.push({ sourceId: source.id, message })
    sources.push({ id: source.id, name: source.name, type: source.type, repo: source.repo || '', count: 0, status: 'error', error: message })
    console.error(`✗ ${source.name}: ${message}`)
  }
}

const result = {
  version: 1,
  generatedAt: new Date().toISOString(),
  site: config.site || {},
  proxy: { enabled: Boolean(config.proxy?.enabled), routePrefix: config.proxy?.routePrefix || '/down' },
  sources,
  files,
  errors,
  totals: { sources: sources.length, files: files.length }
}
await fs.mkdir(path.dirname(outputPath), { recursive: true })
await fs.writeFile(outputPath, JSON.stringify(result, null, 2) + '\n')
console.log(`WWHDrive index: ${files.length} files from ${sources.length} sources`)
