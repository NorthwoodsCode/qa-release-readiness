import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { compile, site } from './build.mjs'

const base = '/qa-release-readiness/'
const port = Number(process.env.PORT || 4173)
const dev = process.argv.includes('--dev')
createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!['/', base, base + 'index.html', '/index.html'].includes(path)) {
    res.writeHead(404).end()
    return
  }
  try {
    const html = dev ? await compile() : await readFile(site)
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html)
  } catch (error) {
    console.error(error)
    res.writeHead(500).end('Build unavailable. Check server output.')
  }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + base))
