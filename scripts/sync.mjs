import { readFile, writeFile, rename } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { sources, parseFeed, newest } from './feeds.mjs'

const path = 'content/posts.json'

async function fetchFeed(source, urls) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await wait(attempt * 15000)
    for (const url of urls) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(15000) })
        if (!response.ok) throw Error(`HTTP ${response.status}`)
        const xml = await response.text()
        if (xml.length > 2_000_000) throw Error('피드 크기 초과')
        const posts = parseFeed(source, xml)
        console.log(`${source} ${posts.length}건 수집`)
        return posts
      } catch (error) {
        console.warn(`${url} ${error.message}`)
      }
    }
  }
  throw Error(`${source} 수집 실패`)
}

const previous = JSON.parse(await readFile(path, 'utf8').catch(error => {
  if (error.code === 'ENOENT') return '[]'
  throw error
}))

const results = await Promise.all(Object.entries(sources).map(async ([source, urls]) => {
  try {
    return await fetchFeed(source, urls)
  } catch (error) {
    const cached = previous.filter(post => post.id.startsWith(source + '-'))
    console.warn(`::warning::${error.message}. 기존 ${cached.length}건 유지`)
    if (!cached.length) throw error
    return cached
  }
}))

const posts = results.flat().sort(newest)
await writeFile(path + '.tmp', JSON.stringify(posts, null, 2) + '\n')
await rename(path + '.tmp', path)
