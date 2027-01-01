export type FileKind = 'folder' | 'pdf' | 'image' | 'video' | 'audio' | 'archive' | 'code' | 'file'
export interface DriveFile {
  id: string
  name: string
  kind: FileKind
  size?: string
  modified: string
  owner: string
  starred?: boolean
  color?: string
  parent?: string
  url?: string
  children?: string
}

export const files: DriveFile[] = [
  { id: 'f1', name: '项目资料', kind: 'folder', modified: '今天', owner: '我', starred: true, color: '#4285f4' },
  { id: 'f2', name: '设计资源', kind: 'folder', modified: '昨天', owner: '我', color: '#0f9d58' },
  { id: 'f3', name: '产品文档', kind: 'folder', modified: '12月28日', owner: '我', color: '#f9ab00' },
  { id: 'f4', name: 'WWHDrive-产品规划.pdf', kind: 'pdf', size: '2.4 MB', modified: '今天 14:32', owner: '我', starred: true, color: '#ea4335', url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf' },
  { id: 'f5', name: '首页视觉稿.png', kind: 'image', size: '4.8 MB', modified: '今天 11:08', owner: '我', color: '#4285f4', url: 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1200' },
  { id: 'f6', name: '演示视频.mp4', kind: 'video', size: '18.2 MB', modified: '昨天', owner: '我', color: '#a142f4' },
  { id: 'f7', name: '项目源码.zip', kind: 'archive', size: '8.1 MB', modified: '12月30日', owner: '我', color: '#5f6368' },
  { id: 'f8', name: 'README.md', kind: 'code', size: '12 KB', modified: '12月29日', owner: '我', color: '#188038' },
  { id: 'f9', name: '背景音乐.mp3', kind: 'audio', size: '5.6 MB', modified: '12月27日', owner: '我', color: '#9334e6' },
  { id: 'f10', name: '实验记录.pdf', kind: 'pdf', size: '1.2 MB', modified: '12月26日', owner: '我', color: '#ea4335' },
  { id: 'f11', name: '壁纸合集', kind: 'folder', modified: '12月25日', owner: '我', color: '#12a594' },
  { id: 'f12', name: '配置文件.json', kind: 'code', size: '3 KB', modified: '12月24日', owner: '我', color: '#188038' }
]