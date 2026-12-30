import { readFileSync } from 'node:fs'
import { blog, channel, postUrl, visiblePosts } from './feeds.mjs'
import { guides, guidePath, topicsFor, forGuide, recommendations } from './guides.mjs'
import { feedXml, sitemapXml } from './discovery.mjs'
import videoIntros from '../content/video-intros.json' with { type: 'json' }
import settings from '../content/settings.json' with { type: 'json' }

const { origin, place, instagram, kakaoMap, street, phone, latitude, longitude, booking, talk } = settings
const name = '가뿐한몸 운동센터'
const logo = origin + '/assets/logo.webp'
const external = 'target="_blank" rel="noopener"'
const template = file => readFileSync(new URL(`../src/${file}.html`, import.meta.url), 'utf8')
const layout = template('layout')
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const values = Object.fromEntries(Object.entries({
  talk, booking, instagram, instagramHandle: new URL(instagram).pathname.split('/')[1],
  kakaoMap, street, phone, tel: phone.replaceAll('-', ''), blog, channel
}).map(([key, val]) => [key, esc(val)]))

function fill(html, vars) {
  return html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(vars, key)) throw Error(`누락된 템플릿 값 ${key}`)
    return vars[key]
  })
}

const business = {
  '@type': ['ExerciseGym', 'Organization'], '@id': origin + '/#center', name, url: origin + '/',
  image: logo, logo, telephone: phone, description: '서대문구 홍은동에서 1:1 운동관리와 바디케어를 제공하는 예약제 운동센터입니다.',
  hasMap: kakaoMap,
  areaServed: { '@type': 'AdministrativeArea', name: '서울특별시 서대문구' },
  hasOfferCatalog: { '@type': 'OfferCatalog', name: '1:1 관리 프로그램', itemListElement:
    ['운동관리', '바디케어', '혼합관리'].map(service => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: service } })) },
  address: { '@type': 'PostalAddress', streetAddress: street, addressLocality: '서대문구',
    addressRegion: '서울특별시', addressCountry: 'KR' },
  geo: { '@type': 'GeoCoordinates', latitude, longitude },
  sameAs: [blog, channel, place, instagram]
}

function head({ path, title, description, image, type, schema }) {
  const url = origin + path
  const structured = JSON.stringify({ '@context': 'https://schema.org', '@graph': schema })
    .replaceAll('<', '\\u003c')
  return `<title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="index,follow,max-image-preview:large,max-video-preview:-1" />
  <link rel="canonical" href="${url}" />
  <link rel="alternate" type="application/rss+xml" title="가뿐한몸 운동 칼럼과 영상" href="${origin}/rss.xml" />
  <link rel="icon" type="image/webp" href="/assets/logo.webp" />
  <meta name="theme-color" content="#f6f0e6" />
  <meta property="og:site_name" content="${name}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:type" content="${type || 'website'}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${esc(image || logo)}" />
  <meta property="og:image:alt" content="${image ? esc(title) : name + ' 로고'}" />
  <meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />
  ${schema ? `<script type="application/ld+json">${structured}</script>` : ''}`
}

const guide = `<nav class="guide-list" aria-label="주제별 운동 상담 안내">
  ${guides.map((item, i) => `<a href="${guidePath(item)}">
    <span aria-hidden="true">0${i+1}</span>${esc(item.label)}<span aria-hidden="true">↗</span></a>`).join('')}
</nav>`

const author = { '@type': 'Organization', '@id': origin + '/#center', name, url: origin + '/' }

function breadcrumb(page) {
  const items = [['홈', '/'], ['칼럼', '/columns/']]
  if (page.path !== '/columns/') items.push([page.crumb, page.path])
  return { '@type': 'BreadcrumbList', itemListElement: items.map(([label, path], i) =>
    ({ '@type': 'ListItem', position: i + 1, name: label, item: origin + path })) }
}

const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
function date(post) {
  const iso = day.format(new Date(post.published))
  return `<time datetime="${iso}">${iso.replaceAll('-', '. ')}</time>`
}

const link = post => `/columns/${post.id}/`

const thumbnailUrl = post => post.id.startsWith('youtube-')
  ? 'https://i.ytimg.com/vi/' + post.id.slice(8) + '/hqdefault.jpg'
  : post.thumbnail

function thumbnail(post) {
  const video = post.id.startsWith('youtube-')
  const url = thumbnailUrl(post)
  const image = url ? '<img src="' + esc(url) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />' : ''
  return '<div class="thumbnail" aria-hidden="true">' + image + (video ? '<span class="play"></span>' : '') + '</div>'
}

function cards(posts, tag = 'h2') {
  return posts.map(post => {
    const source = post.id.split('-')[0]
    const video = source === 'youtube'
    const label = video ? '유튜브' : '네이버 블로그'
    return `<a class="note-card" data-tags="${esc(post.tags?.join(' ') || '')}" data-category="${esc(post.category)}" data-source="${source}" href="${link(post)}">
      <div>
        ${thumbnail(post)}
        <div class="meta"><span class="tag">${post.pin ? '고정 · ' : ''}${esc(post.category)}</span>${date(post)}</div>
        <${tag}>${esc(post.title)}</${tag}>
        ${post.summary ? `<p>${esc(post.summary)}</p>` : ''}
      </div>
      <span class="more"><span>${label}</span>${video ? '영상 보기' : '글 보기'} →</span>
    </a>`
  }).join('\n')
}

function related(posts) {
  if (!posts.length) return ''
  return `<section class="container related">
    <div class="notes-head"><h2>함께 보면 좋은 칼럼</h2><a href="/columns/">칼럼 전체 보기 →</a></div>
    <div class="notes-grid">${cards(posts.slice(0, 3), 'h3')}</div>
  </section>`
}

function postPage(post, list, topicsByPost) {
  const video = post.id.startsWith('youtube-')
  const url = postUrl(post.id)
  const path = link(post)
  const title = esc(post.title)
  const image = thumbnailUrl(post)
  const tags = post.tags ?? []
  const description = post.summary || `${name}의 ${post.category} · ${post.title}`
  const embed = video ? `https://www.youtube-nocookie.com/embed/${post.id.slice(8)}`
    : url.replace('https://blog.naver.com/', 'https://m.blog.naver.com/')
  const common = {
    url: origin + path, description, inLanguage: 'ko-KR', publisher: author,
    ...(tags.length && { keywords: tags.join(', ') })
  }
  const schema = video ? {
    ...common, '@type': 'VideoObject', name: post.title, thumbnailUrl: image,
    embedUrl: embed, uploadDate: post.published, sameAs: url
  } : {
    ...common, '@type': 'BlogPosting', headline: post.title,
    author: { '@type': 'Organization', name, url: blog }, articleSection: post.category,
    datePublished: post.published, mainEntityOfPage: origin + path, isBasedOn: url, image
  }
  const meta = {
    path, crumb: post.title, title: `${post.title} | ${name}`, description, image,
    type: video ? 'video.other' : 'article', schema: [schema]
  }
  const topics = tags.map(tag =>
    `<a href="/columns/?q=${encodeURIComponent(tag)}#filters">#${esc(tag)}</a>`).join('')
  const reader = video
    ? `<iframe title="${title}" src="${embed}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`
    : `<section class="blog-reader" aria-label="네이버 블로그 원문">
        <div class="reader-bar">
          <strong>블로그 전문</strong>
          <a href="${url}" ${external}>새 창에서 읽기 ↗</a>
        </div>
        <iframe title="네이버 블로그 전문 · ${title}" src="${embed}" loading="lazy"
          sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox"
          referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </section>`

  const more = recommendations(post, list, topicsByPost)
  const relevant = topicsByPost.get(post)[0] || guides[0]
  const next = `<a class="next-guide" href="${guidePath(relevant)}"><span>상담 안내</span>${esc(relevant.heading)} →</a>`
  const body = `<article class="container reading post-reading">
    <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> / <a href="/columns/">칼럼</a> / ${esc(post.category)}</nav>
    <span class="eyebrow">${video ? '유튜브' : '네이버 블로그'} · ${date(post)}</span>
    <h1>${title}</h1>
    ${video ? reader : ''}
    ${post.summary ? `<p class="intro">${esc(post.summary)}</p>` : ''}
    ${video ? '' : reader}
    ${next}
    ${topics ? `<nav class="topics" aria-label="관련 주제">${topics}</nav>` : ''}
    <div class="visit-actions">
      <a class="btn btn-primary" href="${values.talk}" ${external}>운동 상담하기 ↗</a>
      ${video ? `<a class="btn btn-ghost" href="${url}" ${external}>유튜브에서 보기 ↗</a>`
        : '<a class="btn btn-ghost" href="/columns/">칼럼 목록으로</a>'}
    </div>
  </article>
  ${related(more)}`
  return { meta, body }
}

function guidePage(item, matches) {
  const { heading, label, slug, summary, title } = item
  const path = guidePath(item)
  const meta = {
    path, title, description: summary, crumb: label, type: 'article',
    schema: [{ '@type': 'Article', headline: heading, description: summary, author, publisher: author,
      inLanguage: 'ko-KR', mainEntityOfPage: origin + path, url: origin + path }]
  }
  const more = related(matches)
  if (slug === 'shoulder') return { meta, body: fill(template('shoulder'), { ...values, related: more }) }
  const sections = item.sections.map(([heading, content]) => {
    const text = Array.isArray(content)
      ? `<ol>${content.map(entry => `<li>${esc(entry)}</li>`).join('')}</ol>`
      : `<p>${esc(content)}</p>`
    return `<h2>${esc(heading)}</h2>${text}`
  }).join('\n')
  const first = slug === 'first-visit'
  const body = fill(template('guide'), {
    ...values, heading: esc(heading), label: esc(label), lead: esc(item.lead), sections, related: more,
    note: first ? '' : '<aside class="notice">가뿐한몸은 1:1 운동센터입니다. 통증의 진단이나 치료가 필요하다면 의료기관에 먼저 상담해 주세요.</aside>',
    next: first ? '<a href="/#programs">관리 프로그램 살펴보기 →</a>' : '<a href="/columns/first-visit/">첫 방문 60분 안내 →</a>'
  })
  return { meta, body }
}

export function render(posts, overrides) {
  const list = visiblePosts(posts, overrides).map(post => {
    const intro = post.id.startsWith('youtube-') && videoIntros[post.id.slice(8)]
    return intro && !post.summary ? { ...post, summary: intro } : post
  })
  const topicsByPost = new Map(list.map(post => [post, topicsFor(post)]))
  const pages = new Map()
  const indexable = []
  function add(page, body) {
    if (page.path !== '/') page.schema.push(breadcrumb(page))
    indexable.push(page)
    pages.set(page.path.slice(1) + 'index.html', fill(layout, { ...values, head: head(page), body }))
  }

  add({
    path: '/', title: '가뿐한몸 운동센터 | 서대문구 홍은동 1:1 운동·바디케어',
    description: '서울 서대문구 홍은동 명지길 113, 3층 가뿐한몸 운동센터. 어깨·목·허리 움직임과 생활 습관을 살피고 1:1 운동관리와 바디케어를 함께합니다. 100% 예약제.',
    schema: [business, { '@type': 'WebSite', url: origin + '/', name, alternateName: '가뿐한몸', publisher: { '@id': business['@id'] }, inLanguage: 'ko-KR' }]
  }, fill(template('home'), { ...values, guide, cards: cards(list.slice(0, 3), 'h3') }))

  const options = [...new Set(list.map(post => post.category))].sort((a,b) => a.localeCompare(b, 'ko'))
    .map(value => `<option>${esc(value)}</option>`).join('')
  add({
    path: '/columns/', title: '운동 칼럼과 영상 | 가뿐한몸 운동센터',
    description: '서대문구 홍은동 가뿐한몸 운동센터에서 전하는 운동 이야기. 어깨, 허리, 고관절 등 부위별 글과 운동 영상, 첫 방문 안내를 찾아보세요.',
    schema: [{ '@type': 'CollectionPage', name: '가뿐한몸 운동 칼럼과 영상', url: origin + '/columns/' }]
  }, fill(template('columns'), { ...values, guide, cards: cards(list), options }))

  for (const item of guides) {
    const { meta, body } = guidePage(item, forGuide(item, list, topicsByPost))
    add(meta, body)
  }

  for (const post of list) {
    const { meta, body } = postPage(post, list, topicsByPost)
    add(meta, body)
  }
  pages.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`)
  if (!/^[0-9a-f-]{8,128}$/i.test(settings.indexNowKey)) throw Error('잘못된 IndexNow 소유 확인값')
  pages.set(settings.indexNowKey + '.txt', settings.indexNowKey)
  pages.set('sitemap.xml', sitemapXml(indexable))
  pages.set('rss.xml', feedXml(indexable))
  return { pages, indexable }
}

// Use the same page records for the public sitemap and the operator's Actions report.
export function keywordReport(indexable) {
  const rows = indexable.map(({ path, title, description, schema }) => {
    const { '@type': type, keywords } = schema[0]
    const source = type === 'VideoObject' ? '유튜브' : type === 'BlogPosting' ? '블로그' : '홈페이지'
    const terms = source === '홈페이지' ? description : keywords || '—'
    const link = '<a href="' + esc(origin + path) + '">' + esc(title) + '</a>'
    return '<tr><td>' + source + '</td><td>' + link + '</td><td>' + esc(terms) + '</td></tr>'
  })
  return [
    '### 사이트맵에 포함된 ' + rows.length + '개 페이지',
    '각 페이지의 제목과 원문 태그입니다. 홈페이지 자체 제작 글에는 페이지 설명을 표시합니다.',
    '실제 노출 검색어와 클릭 수는 Google Search Console과 네이버 서치어드바이저에서 확인하세요.',
    '',
    '<table><thead><tr><th>출처</th><th>페이지 제목</th><th>원문 태그 또는 페이지 설명</th></tr></thead><tbody>',
    ...rows, '</tbody></table>', ''
  ].join('\n')
}
