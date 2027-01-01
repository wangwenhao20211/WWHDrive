export type FileKind = 'folder' | 'pdf' | 'image' | 'video' | 'audio' | 'archive' | 'text' | 'file'

export interface DriveFile {
  id: string
  sourceId: string
  sourceName: string
  path: string
  name: string
  kind: FileKind
  mime: string
  size: number | null
  modified: string | null
  url: string
  proxyUrl?: string
  proxy?: boolean
  description?: string
  version?: string
}

export interface SourceInfo {
  id: string
  name: string
  type: string
  repo: string
  count: number
  status: 'ok' | 'error'
  error?: string
}

export interface DriveIndex {
  version: number
  generatedAt: string
  site: { title?: string; description?: string; owner?: string }
  sources: SourceInfo[]
  files: DriveFile[]
  errors: Array<{ sourceId: string; message: string }>
  totals: { sources: number; files: number }
}
