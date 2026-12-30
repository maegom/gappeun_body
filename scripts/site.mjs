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

function head({ path, title, description, noindex, type, schema }) {
  const url = origin + path
  const structured = JSON.stringify({ '@context': 'https://schema.org', '@graph': schema })
    .replaceAll('<', '\\u003c')
  return `<title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="robots" content="${noindex ? 'noindex,follow' : 'index,follow,max-image-preview:large'}" />
  <link rel="canonical" href="${url}" />
  <link rel="icon" type="image/webp" href="/assets/logo.webp" />
  <meta name="theme-color" content="#f6f0e6" />
  <meta property="og:site_name" content="${name}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:type" content="${type || 'website'}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="${logo}" />
  <meta property="og:image:alt" content="${name} 로고" />
  <meta name="twitter:card" content="summary" />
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
function thumbnail(post) {
  const video = post.id.startsWith('youtube-')
  const url = video ? 'https://i.ytimg.com/vi/' + post.id.slice(8) + '/hqdefault.jpg' : post.thumbnail
  const image = url ? '<img src="' + esc(url) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />' : ''
  return '<div class="thumbnail" aria-hidden="true">' + image + (video ? '<span class="play"></span>' : '') + '</div>'
}

function cards(posts, tag = 'h2') {
  return posts.map(post => {
    const source = post.id.split('-')[0]
    const video = source === 'youtube'
    const label = video ? '유튜브' : '네이버 블로그'
    return `<a class="note-card" data-category="${esc(post.category)}" data-source="${source}" href="${link(post)}">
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

function detail(post, posts) {
  const url = postUrl(post.id)
  const video = post.id.startsWith('youtube-')
  const title = esc(post.title)
  const more = posts.filter(other => other.category === post.category && other !== post)
  const player = video ? `<iframe title="${title}" src="https://www.youtube-nocookie.com/embed/${post.id.slice(8)}"
      loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>` : ''
  return `<article class="container reading">
    <nav class="crumb" aria-label="현재 위치"><a href="/">홈</a> / <a href="/columns/">칼럼</a> / ${esc(post.category)}</nav>
    <span class="eyebrow">${video ? '유튜브' : '네이버 블로그'} · ${date(post)}</span>
    <h1>${title}</h1>
    ${player}
    ${post.summary ? `<p class="intro">${esc(post.summary)}</p>` : ''}
    <div class="visit-actions">
      <a class="btn btn-primary" href="${url}" ${external}>${video ? '유튜브에서 보기' : '네이버 블로그에서 전문 읽기'} ↗</a>
      <a class="btn btn-ghost" href="${values.talk}" ${external}>운동 상담하기 ↗</a>
    </div>
  </article>
  ${related(more)}`
}

export function render(posts, overrides) {
  const list = visiblePosts(posts, overrides)
  const pages = new Map()
  const indexable = []
  function add(page, body) {
    if (!page.noindex) indexable.push(origin + page.path)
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

  // A short feed preview complements the original. Only original site content goes in the sitemap.
  for (const post of list) {
    add({ path: link(post), noindex: true, title: `${post.title} | ${name}`,
      description: post.summary || post.title }, detail(post, list))
  }
  pages.set('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`)
  pages.set('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${indexable.map(url => `  <url><loc>${esc(url)}</loc></url>`).join('\n')}
</urlset>\n`)
  return pages
}
