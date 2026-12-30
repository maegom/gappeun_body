import { readFileSync } from 'node:fs'
import { blog, channel, postUrl, visiblePosts } from './feeds.mjs'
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
  '@type': 'ExerciseGym', '@id': origin + '/#center', name, url: origin + '/',
  image: logo, logo, telephone: phone, hasMap: kakaoMap,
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
  <meta name="robots" content="index,follow,max-image-preview:large" />
  <link rel="canonical" href="${url}" />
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

const guide = `<a class="guide" href="/columns/shoulder/">
  <span class="guide-label">어깨 운동 상담</span>
  <strong>오십견 진료 후, 운동을 시작하기 전에 확인할 세 가지</strong>
  <span class="guide-more">안내 읽기 →</span>
</a>`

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

function postPage(post, list) {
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
    url: origin + path, description, inLanguage: 'ko-KR',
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
    path, title: `${post.title} | ${name}`, description, image,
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

  const more = list.filter(other => other.category === post.category && other !== post)
  const body = `<article class="container reading post-reading">
    <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> / <a href="/columns/">칼럼</a> / ${esc(post.category)}</nav>
    <span class="eyebrow">${video ? '유튜브' : '네이버 블로그'} · ${date(post)}</span>
    <h1>${title}</h1>
    ${video ? reader : ''}
    ${post.summary ? `<p class="intro">${esc(post.summary)}</p>` : ''}
    ${video ? '' : reader}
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

export function render(posts, overrides) {
  const list = visiblePosts(posts, overrides)
  const pages = new Map()
  const indexable = []
  function add(page, body) {
    indexable.push(page)
    pages.set(page.path.slice(1) + 'index.html', fill(layout, { ...values, head: head(page), body }))
  }

  add({
    path: '/', title: '가뿐한몸 운동센터 | 서대문구 홍은동 1:1 운동·바디케어',
    description: '서울 서대문구 홍은동 명지길 113, 3층 가뿐한몸 운동센터. 어깨·목·허리 움직임과 생활 습관을 살피고 1:1 운동관리와 바디케어를 함께합니다. 100% 예약제.',
    schema: [business, { '@type': 'WebSite', url: origin + '/', name, inLanguage: 'ko-KR' }]
  }, fill(template('home'), { ...values, guide, cards: cards(list.slice(0, 3), 'h3') }))

  const options = [...new Set(list.map(post => post.category))].sort((a,b) => a.localeCompare(b, 'ko'))
    .map(value => `<option>${esc(value)}</option>`).join('')
  add({
    path: '/columns/', title: '운동 칼럼과 영상 | 가뿐한몸 운동센터',
    description: '서대문구 홍은동 가뿐한몸 운동센터에서 전하는 운동 이야기. 어깨, 허리, 고관절 등 부위별 글과 운동 영상, 첫 방문 안내를 찾아보세요.',
    schema: [{ '@type': 'CollectionPage', name: '가뿐한몸 운동 칼럼과 영상', url: origin + '/columns/' }]
  }, fill(template('columns'), { ...values, guide, cards: cards(list), options }))

  add({
    path: '/columns/shoulder/', type: 'article',
    title: '서대문 오십견 운동 상담 | 정형외과 진료 후 준비할 것 · 가뿐한몸',
    description: '정형외과에서 오십견 진료를 받은 뒤 운동을 다시 시작하고 싶다면 확인할 세 가지와 서대문구 홍은동 1:1 어깨 운동 상담 과정을 살펴보세요.',
    schema: [{ '@type': 'Article', headline: '오십견 진료 후, 어깨 운동을 다시 시작하려면',
      author: { '@type': 'Organization', name, url: origin + '/' }, inLanguage: 'ko-KR',
      mainEntityOfPage: origin + '/columns/shoulder/' }]
  }, fill(template('shoulder'), { ...values, related: related(list.filter(post => /오십견|어깨/.test(post.title))) }))

  for (const post of list) {
    const { meta, body } = postPage(post, list)
    add(meta, body)
  }
  pages.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`)
  pages.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map(page => `  <url><loc>${esc(origin + page.path)}</loc></url>`).join('\n')}
</urlset>\n`)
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
