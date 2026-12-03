import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachNetwork } from './network.js'

const publicDir = fileURLToPath(new URL('../public', import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
}
const port = Number(process.env.PORT || 3000)
const delivery = new Map([
  ['/teslim/kurdiyen-futbol.zip', ['DELIVERY_ZIP', 'application/zip', 'kurdiyen-futbol.zip']],
  ['/teslim/video-analizi', ['DELIVERY_REPORT', 'text/plain; charset=utf-8']],
  ['/teslim/yan-yana.png', ['DELIVERY_COMPARISON', 'image/png']],
])

async function serveFile(req, res, path, type, download) {
  const details = await stat(path)
  if (!details.isFile()) throw new Error('File unavailable')
  const headers = {
    'Content-Type': type,
    'Content-Length': details.size,
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  }
  if (download) headers['Content-Disposition'] = `attachment; filename="${download}"`
  res.writeHead(200, headers)
  if (req.method === 'HEAD') res.end()
  else {
    const stream = createReadStream(path)
    stream.on('error', () => res.destroy())
    res.on('close', () => stream.destroy())
    stream.pipe(res)
  }
}

const http = createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end('Yöntem desteklenmiyor')
    return
  }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('ok')
      return
    }
    const item = delivery.get(pathname)
    if (item && process.env[item[0]]) {
      await serveFile(req, res, process.env[item[0]], item[1], item[2])
      return
    }
    const path = resolve(join(publicDir, pathname === '/' ? 'index.html' : pathname))
    const type = mime[extname(path)]
    if (!path.startsWith(publicDir + sep) || !type) throw new Error('File unavailable')
    await serveFile(req, res, path, type)
  } catch {
    if (!res.headersSent) res.writeHead(404).end('Bulunamadı')
    else res.destroy()
  }
})

attachNetwork(http)
http.listen(port, '0.0.0.0', () => console.log(`Kurdiyen Futbol · http://localhost:${port}`))
