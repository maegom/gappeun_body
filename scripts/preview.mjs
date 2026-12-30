import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.txt': 'text/plain', '.xml': 'application/xml', '.webp': 'image/webp' }
const port = Number(process.env.PORT || 4173)
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const file = path.endsWith('/') ? path + 'index.html' : path
  try {
    if (!/^\/[a-zA-Z0-9_/-]+\.[a-z]+$/.test(file)) throw Error()
    const body = await readFile('dist' + file)
    res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream')
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`))
