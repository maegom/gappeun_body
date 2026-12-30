import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import settings from '../content/settings.json' with { type: 'json' }

const { origin, indexNowKey: key } = settings
const keyLocation = origin + '/' + key + '.txt'

function content(pages) {
  const result = new Map()
  for (const [path, html] of pages) {
    if (!path.endsWith('index.html')) continue
    const heading = html.match(/<title>[\s\S]*?<meta name="description"[^>]*>/)?.[0]
    const body = html.split('<main id="top">')[1]?.split('</main>')[0]
    if (!heading || !body) throw Error('페이지 본문 확인 필요 ' + path)
    // A rotation of the three suggested cards alone is not a new article.
    result.set(origin + '/' + path.slice(0, -'index.html'.length), heading + body.split('<section class="container related">')[0])
  }
  return result
}

export function changedUrls(before, after) {
  const old = content(before)
  const current = content(after)
  return [...new Set([...current.keys(), ...old.keys()])].filter(url => old.get(url) !== current.get(url))
}

export async function notify(before, after) {
  const urlList = changedUrls(before, after)
  if (!urlList.length) return '새로 알릴 페이지가 없습니다.'
  if (urlList.some(url => !url.startsWith(origin + '/') || new URL(url).origin !== origin)) throw Error('도메인 확인 필요')
  for (const [url, expected] of [[keyLocation, key], [origin + '/sitemap.xml', after.get('sitemap.xml')]]) {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
    if (!res.ok || await res.text() !== expected) throw Error('운영 배포 확인 필요 HTTP ' + res.status + ' ' + new URL(url).pathname)
  }
  const response = await fetch('https://searchadvisor.naver.com/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(origin).host, key, keyLocation, urlList }),
    redirect: 'error', signal: AbortSignal.timeout(30000)
  })
  if (![200, 202].includes(response.status)) throw Error('IndexNow HTTP ' + response.status)
  return `IndexNow HTTP ${response.status} · ${urlList.length}개 접수` + (response.status === 202 ? ' (소유 확인 중)' : '')
}

async function loadPages(folder) {
  const dir = new URL(folder, import.meta.url)
  const { render } = await import(new URL('scripts/site.mjs', dir))
  const data = file => JSON.parse(readFileSync(new URL('content/' + file + '.json', dir), 'utf8'))
  return render(data('posts'), data('overrides')).pages
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await notify(await loadPages('../.previous/'), await loadPages('../')))
}
