import type { DriveIndex } from './types'

const emptyIndex: DriveIndex = {
  version: 1,
  generatedAt: '',
  site: { title: 'WWHDrive', description: '轻量、静态、可配置的文件浏览器', owner: 'WWH' },
  sources: [],
  files: [],
  errors: [],
  totals: { sources: 0, files: 0 }
}

export async function loadIndex(): Promise<DriveIndex> {
  const url = new URL('data/index.json', import.meta.env.BASE_URL).toString()
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw new Error(`文件索引加载失败（HTTP ${response.status}）`)
  const data = await response.json() as DriveIndex
  if (!data || !Array.isArray(data.files) || !Array.isArray(data.sources)) {
    throw new Error('文件索引格式无效，请检查构建生成的 data/index.json')
  }
  return { ...emptyIndex, ...data }
}

export { emptyIndex }
