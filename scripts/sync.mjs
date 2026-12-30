import { appendFile, readFile, writeFile, rename } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { sources, parseFeed, newest } from './feeds.mjs'

import settings from '../content/settings.json' with { type: 'json' }

const path = 'content/posts.json'

async function report(source, posts, state) {
  const latest = posts[0]?.published.slice(0, 10) ?? '없음'
  const message = [source, state, posts.length + '건', '최근 발행 ' + latest].join(' · ')
  console.log(message)
  if (process.env.GITHUB_STEP_SUMMARY) {
    await appendFile(process.env.GITHUB_STEP_SUMMARY, '- ' + message + '\n')
  }
}

async function fetchFeed(source, urls) {
  for (const delay of [0, 30_000, 45_000, 60_000]) {
    if (delay) await wait(delay)
    for (const url of urls) {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(15000),
          headers: { Accept: 'application/atom+xml,application/rss+xml,application/xml,text/xml' }
        })
        if (!response.ok) throw Error(`HTTP ${response.status}`)
        const xml = await response.text()
        if (xml.length > 2_000_000) throw Error('피드 크기 초과')
        return parseFeed(source, xml)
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
    const endpoints = source === 'youtube' && process.env.GITHUB_ACTIONS === 'true'
      ? [...urls, settings.origin + '/api/youtube-feed/'] : urls
    const posts = await fetchFeed(source, endpoints)
    await report(source, posts, '수집 성공')
    return posts
  } catch (error) {
    const cached = previous.filter(post => post.id.startsWith(source + '-'))
    console.warn(`::warning::${error.message}. 기존 ${cached.length}건 유지`)
    if (!cached.length && !previous.length) throw error
    await report(source, cached, '수집 지연, 이전 데이터 유지')
    return cached
  }
}))

const posts = results.flat().sort(newest)
await writeFile(path + '.tmp', JSON.stringify(posts, null, 2) + '\n')
await rename(path + '.tmp', path)
