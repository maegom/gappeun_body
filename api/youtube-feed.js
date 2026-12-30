import { parseFeed, sources } from '../scripts/feeds.mjs'

// Cache only the configured public channel's Atom feed. No caller-supplied URLs.
export default async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  if (req.method !== 'GET' || req.url.includes('?')) return res.status(400).end()

  for (const url of sources.youtube) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(4800) })
      if (!response.ok) continue
      const xml = await response.text()
      if (xml.length > 2_000_000) continue
      parseFeed('youtube', xml)
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=1800')
      return res.status(200).end(xml)
    } catch {
      // A timeout or invalid feed should never replace a successful snapshot.
    }
  }
  res.setHeader('Cache-Control', 'no-store')
  res.status(503).end('Feed unavailable')
}
