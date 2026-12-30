import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { decodeHTML } from 'entities'
import settings from '../content/settings.json' with { type: 'json' }

export const { naverBlog, youtubeChannel } = settings
if (!/^[\w-]+$/.test(naverBlog) || !/^UC[\w-]{22}$/.test(youtubeChannel)) {
  throw Error('블로그 또는 유튜브 채널 ID를 확인하세요.')
}
export const blog = `https://blog.naver.com/${naverBlog}`
export const channel = `https://www.youtube.com/channel/${youtubeChannel}`
export const sources = {
  naver: [`https://rss.blog.naver.com/${naverBlog}.xml`],
  youtube: [
    `https://www.youtube.com/feeds/videos.xml?channel_id=${youtubeChannel}`,
    `https://www.youtube.com/feeds/videos.xml?playlist_id=UU${youtubeChannel.slice(2)}`
  ]
}

function clean(value) {
  if (typeof value !== 'string') return ''
  return decodeHTML(value.replace(/<[^>]*>/g, ' ')).replace(/[\s\u200b]+/gu, ' ').trim()
}

function excerpt(value, limit) {
  const text = clean(value).split(/(?:👉|📢|https?:\/\/|일상에 불편함 없이|자세한 내용은 본편)/)[0].trim()
    .replace(/^안녕하세요[.!, ]*임선생입니다[. ]*/, '')
  if (text.length <= limit) return text
  const start = text.slice(0, limit - 1)
  const sentence = [...start.matchAll(/(?<!\d)[.!?]["'”’]?(?=\s|$)/gu)].at(-1)
  if (sentence?.index > 44) return start.slice(0, sentence.index + sentence[0].length)
  return start.replace(/\s+\S*$/, '').replace(/[,.\s]+$/, '') + '…'
}

// Only keep the public preview supplied in the blog RSS, never arbitrary image hosts.
function naverThumbnail(description) {
  if (typeof description !== 'string') return
  const src = description.match(/<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i)?.[1]
  if (!src) return
  const url = URL.parse(decodeHTML(src))
  if (url?.origin === 'https://blogthumb.pstatic.net' && !url.username && !url.password) {
    return url.href
  }
}

function sourceTags(item, video) {
  const tags = video ? clean(item.title).match(/#[^\s#]+/gu) ?? [] : clean(item.tag).split(',')
  return [...new Set(tags.map(tag => tag.replace(/^#/, '').trim())
    .filter(tag => tag && tag.length <= 40))].slice(0, 8)
}

function readEntry(source, item) {
  const video = source === 'youtube'
  const externalId = video ? item['yt:videoId'] : (item.guid || item.link)?.split('?')[0].split('/').at(-1)
  if (video) {
    if (item['yt:channelId'] !== youtubeChannel || !/^[\w-]{11}$/.test(externalId)) return
  } else if (!/^\d+$/.test(externalId) || (item.guid || item.link).split('?')[0] !== `${blog}/${externalId}`) return

  const tags = sourceTags(item, video)
  const thumbnail = video ? null : naverThumbnail(item.description)
  const title = clean(item.title).replace(/(?:\s+#[^\s]+)+$/, '').trim()
  const date = Date.parse(video ? item.published : item.pubDate)
  if (!title || !Number.isFinite(date)) return
  return {
    id: `${source}-${externalId}`,
    title,
    published: new Date(date).toISOString(),
    category: video ? '운동 영상' : clean(item.category) || '센터 소식',
    ...(thumbnail && { thumbnail }),
    ...(tags.length && { tags }),
    summary: excerpt(video ? item['media:group']?.['media:description'] : item.description, video ? 160 : 240)
  }
}

export function parseFeed(source, xml) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw Error('잘못된 XML')
  const doc = new XMLParser({ parseTagValue: false, processEntities: false }).parse(xml)
  const items = source === 'naver' ? doc.rss?.channel?.item : doc.feed?.entry
  // An identified, empty Naver channel can reflect removal of its very last post.
  const owner = doc.rss?.channel
  if (source === 'naver' && items === undefined && owner?.generator === 'Naver Blog'
      && owner.link?.split?.('?')[0] === blog && owner.title && owner.pubDate) return []
  const result = new Map()
  for (const item of [items ?? []].flat()) {
    const post = readEntry(source, item)
    if (post) result.set(post.id, post)
  }
  if (!result.size) throw Error('해당 채널에 유효한 공개 항목이 없습니다.')
  return [...result.values()].sort(newest)
}

export const newest = (a, b) => b.published.localeCompare(a.published) || a.id.localeCompare(b.id)

export function postUrl(id) {
  if (/^naver-\d+$/.test(id)) return `${blog}/${id.slice(6)}`
  if (/^youtube-[\w-]{11}$/.test(id)) return `https://www.youtube.com/watch?v=${id.slice(8)}`
  throw Error(`알 수 없는 게시물 ID ${id}`)
}

export function visiblePosts(posts, overrides) {
  for (const [id, rule] of Object.entries(overrides)) {
    postUrl(id)
    for (const [key, value] of Object.entries(rule)) {
      if (key === 'hidden' && typeof value === 'boolean') continue
      if (key === 'pin' && Number.isSafeInteger(value) && value > 0) continue
      if (['title', 'summary', 'category'].includes(key) && typeof value === 'string' && value.trim()) continue
      throw Error(`잘못된 편집 설정 ${id} ${key}`)
    }
  }
  return posts.map(post => ({ ...post, ...overrides[post.id] }))
    .filter(post => !post.hidden)
    .sort((a, b) => (a.pin ?? Infinity) - (b.pin ?? Infinity) || newest(a, b))
}
