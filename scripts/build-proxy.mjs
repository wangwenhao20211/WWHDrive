import fs from 'node:fs/promises'
import path from 'node:path'
import { randomBytes } from 'node:crypto'

const dist = path.join(process.cwd(), 'dist')
const indexPath = path.join(dist, 'data', 'index.json')
const index = JSON.parse(await fs.readFile(indexPath, 'utf8'))
if (!index.proxy?.enabled) {
  console.log('Download proxy disabled.')
  process.exit(0)
}
const prefix = (index.proxy.routePrefix || '/down').replace(/\/+$/, '') || '/down'
const secretPrefix = randomBytes(12).toString('hex')
const mapping = {}
let serial = 0
for (const file of index.files || []) {
  if (!file.proxy || !file.url) continue
  const key = (++serial).toString(36)
  mapping[key] = file.url
  file.proxyUrl = `${prefix}/${secretPrefix}/${key}`
}
await fs.writeFile(indexPath, JSON.stringify(index, null, 2) + '\n')
if (!serial) {
  console.log('No files opted into the download proxy; static deployment only.')
  process.exit(0)
}
const worker = `const PREFIX = ${JSON.stringify(prefix + '/' + secretPrefix + '/')};
const TARGETS = ${JSON.stringify(mapping)};
const PASS_HEADERS = ['range', 'if-range', 'if-none-match', 'if-modified-since'];
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(PREFIX)) return env.ASSETS.fetch(request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
      'Access-Control-Allow-Headers': 'Range, If-Range, If-None-Match, If-Modified-Since',
      'Access-Control-Max-Age': '86400'
    }});
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD, OPTIONS' } });
    const key = url.pathname.slice(PREFIX.length);
    const target = TARGETS[key];
    if (!target) return new Response('Not Found', { status: 404 });
    const headers = new Headers();
    for (const name of PASS_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    try {
      const upstream = await fetch(target, { method: request.method, headers, redirect: 'follow' });
      const out = new Headers(upstream.headers);
      out.set('Access-Control-Allow-Origin', '*');
      out.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Length, Content-Range, Content-Disposition, ETag, Last-Modified');
      out.set('X-Content-Type-Options', 'nosniff');
      out.delete('Set-Cookie');
      return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: out });
    } catch (error) {
      return new Response('Upstream fetch failed', { status: 502 });
    }
  }
};\n`
await fs.writeFile(path.join(dist, '_worker.js'), worker)
await fs.writeFile(path.join(dist, '_routes.json'), JSON.stringify({ version: 1, include: [prefix + '/*'], exclude: [] }, null, 2) + '\n')
console.log(`Pages proxy generated: ${serial} mapped URLs under ${prefix}/<random>/<id>`)
