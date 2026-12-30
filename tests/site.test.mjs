import { test } from 'node:test'
import assert from 'node:assert/strict'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import { blog, parseFeed, postUrl, visiblePosts, youtubeChannel } from '../scripts/feeds.mjs'
import { keywordReport, render } from '../scripts/site.mjs'
import posts from '../content/posts.json' with { type: 'json' }
import overrides from '../content/overrides.json' with { type: 'json' }
import feedHandler from '../api/youtube-feed.js'
import { changedUrls, notify } from '../scripts/indexnow.mjs'
import { guides, guidePath } from '../scripts/guides.mjs'
import settings from '../content/settings.json' with { type: 'json' }

const item = `<item>
  <title><![CDATA[어깨 &amp; 허리]]></title>
  <link>${blog}/100?fromRss=true</link>
  <category><![CDATA[운동]]></category>
  <description><![CDATA[일상 속 움직임 <img src="x" onerror="alert()">]]></description>
  <pubDate>Sun, 27 Dec 2026 07:10:00 +0900</pubDate>
</item>`
const rss = content => `<rss><channel>${content}</channel></rss>`
const atom = `<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns:media="http://search.yahoo.com/mrss/">
  <entry><yt:channelId>${youtubeChannel}</yt:channelId><yt:videoId>ab-cdefgHIJ</yt:videoId>
    <title>&quot;어깨&quot; 운동 #shorts</title><published>2026-12-25T11:00:31+00:00</published>
    <media:group><media:description>운동 안내</media:description></media:group>
  </entry></feed>`

test('RSS strips markup and tracking parameters, normalizes time and deduplicates by ID', () => {
  const result = parseFeed('naver', rss(item + item))
  assert.deepEqual(result, [{id:'naver-100', title:'어깨 & 허리', category:'운동',
    summary:'일상 속 움직임', published:'2026-12-26T22:10:00.000Z'}])
  assert.equal(postUrl(result[0].id), blog + '/100')
  assert.match(render(result, {}).pages.get('columns/index.html'), /2026\. 12\. 27/)
})

test('Atom retains video ID, description and title without hashtags', () => {
  const [post] = parseFeed('youtube', atom)
  assert.equal(post.title, '"어깨" 운동')
  assert.equal(post.summary, '운동 안내')
  assert.equal(postUrl(post.id), 'https://www.youtube.com/watch?v=ab-cdefgHIJ')
})

test('rejects broken feeds, foreign channels, untrusted URLs and invalid rules', () => {
  assert.throws(() => parseFeed('naver', '<html>'))
  assert.throws(() => parseFeed('naver', rss('')))
  assert.throws(() => parseFeed('naver', '<!DOCTYPE rss>' + rss(item)))
  assert.throws(() => parseFeed('naver', rss(item.replace(blog, 'https://other.example'))))
  assert.throws(() => parseFeed('youtube', atom.replace(youtubeChannel, 'other')))
  assert.throws(() => postUrl('naver-../../index'))
  assert.throws(() => visiblePosts([], {'naver-100': {hidden:'false'}}))
  assert.throws(() => visiblePosts([], {'naver-100': {pin:0}}))
})

test('pins, categories and hidden items apply to home, archive, related links and detail pages', () => {
  const rows = [...parseFeed('naver', rss(item)), ...parseFeed('youtube', atom)]
  const rule = { [rows[1].id]: {pin:1, category:'테스트', title:'</title><script>bad()</script>'} }
  const ordered = visiblePosts(rows, rule)
  assert.equal(ordered[0].category, '테스트')
  rule[rows[0].id] = {hidden:true}
  const pages = render(rows, rule).pages
  assert.ok(!pages.has('columns/naver-100/index.html'))
  for (const html of pages.values()) {
    assert.doesNotMatch(html, /naver-100|<script>bad/)
  }
  assert.match(pages.get('index.html'), /&lt;script&gt;/)
  assert.match(pages.get('columns/index.html'), /<option>테스트<\/option>/)
})

test('all local HTML links resolve, metadata and sitemap are consistent', () => {
  const pages = render(posts, overrides).pages
  const sitemap = pages.get('sitemap.xml')
  assert.equal(XMLValidator.validate(sitemap), true)
  assert.ok(pages.get('robots.txt').includes(settings.origin + '/sitemap.xml'))
  assert.match(pages.get('index.html'), /서대문 정형외과/)
  assert.match(pages.get('columns/shoulder/index.html'), /서대문 오십견/)
  for (const [file, html] of pages) {
    if (!file.endsWith('.html')) continue
    assert.doesNotMatch(html, /\{\{\w+\}\}/)
    assert.equal(html.match(/<h1>/g)?.length, 1)
    const canonical = settings.origin + '/' + file.slice(0, -'index.html'.length)
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`))
    assert.equal(sitemap.includes(`<loc>${canonical}</loc>`), !html.includes('noindex'))
    for (const [,json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)) JSON.parse(json)
    for (const [,path,hash] of html.matchAll(/href="(\/[^"#]*\/|\/|)(?:#([^"]+))?"/g)) {
      const target = path ? pages.get(path.slice(1) + 'index.html') : html
      assert.ok(target, file + ' -> ' + path)
      if (hash) assert.ok(target.includes(`id="${hash}"`), hash)
    }
  }
})

test('YouTube fallback accepts only configured valid Atom, rejects query URLs and does not cache failure', async t => {
  const reply = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v },
    status(status) { this.code = status; return this },
    end(body) { this.body = body }
  }
  const req = { method: 'GET', url: '/api/youtube-feed/' }
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response('<html>Unavailable</html>'))
  await feedHandler({ ...req, url: req.url + '?channel_id=other' }, reply)
  assert.equal(reply.code, 400)
  assert.equal(mock.mock.callCount(), 0)
  await feedHandler(req, reply)
  assert.equal(reply.code, 503)
  assert.equal(reply.headers['Cache-Control'], 'no-store')
  mock.mock.mockImplementation(async () => new Response(atom))
  await feedHandler(req, reply)
  assert.equal(reply.code, 200)
  assert.equal(reply.body, atom)
  assert.equal(reply.headers['X-Robots-Tag'], 'noindex')
})

test('uses feed thumbnails only from Naver and the verified video ID', () => {
  const url = 'https://blogthumb.pstatic.net/images/sample.jpg?type=s3'
  const [post] = parseFeed('naver', rss(item.replace('src="x"', 'src="' + url + '"')))
  assert.equal(post.thumbnail, url)
  assert.equal(post.summary, '일상 속 움직임')
  for (const invalid of ['https://blogthumb.pstatic.net.example/test.jpg', 'data:image/png,test', 'http://other.example/test.jpg']) {
    assert.equal(parseFeed('naver', rss(item.replace('src="x"', 'src="' + invalid + '"')))[0].thumbnail, undefined)
  }
  const pages = render([post, ...parseFeed('youtube', atom)], {}).pages
  for (const file of ['index.html', 'columns/index.html']) {
    const html = pages.get(file)
    assert.ok(html.includes(url))
    assert.ok(html.includes('https://i.ytimg.com/vi/ab-cdefgHIJ/hqdefault.jpg'))
    assert.doesNotMatch(html, /onerror=/)
    assert.equal(html.match(/referrerpolicy="no-referrer"/g).length, 2)
  }
  const hidden = render([post], { [post.id]: { hidden: true } }).pages
  for (const html of hidden.values()) assert.ok(!html.includes(url))
})

test('Instagram is linked only in the footer and every directions link opens the home map', () => {
  const pages = render(posts, overrides).pages
  const home = pages.get('index.html')
  assert.match(home, /<section [^>]+id="visit"[\s\S]+<iframe class="visit-map"[^>]+src="\/assets\/kakao-map.html"/)
  assert.ok(home.includes('href="' + settings.kakaoMap + '"'))
  for (const [file, html] of pages) {
    if (!file.endsWith('.html')) continue
    assert.equal(html.match(/href="\/#visit">오시는 길<\/a>/g).length, 4)
    assert.ok(!html.includes('href="' + settings.place + '"'))
    const footer = html.split('<footer>')[1].split('</footer>')[0]
    assert.ok(footer.includes('href="' + settings.instagram + '"'))
    assert.ok(!html.split('<main')[1].split('</main>')[0].includes('instagram.com'))
    assert.equal(html.includes('class="visit-map"'), file === 'index.html')
  }
})

test('public blog and video entries have their own searchable HTML, source, tags and sitemap URLs', () => {
  const blogPost = item.replace('</item>', '<tag>어깨,홍은동운동,어깨</tag></item>')
  const rows = [...parseFeed('naver', rss(blogPost)), ...parseFeed('youtube', atom)]
  const pages = render(rows, {}).pages
  const sitemap = pages.get('sitemap.xml')
  assert.equal(sitemap.match(/<loc>/g).length, guides.length + 4)
  for (const row of rows) {
    const path = 'columns/' + row.id + '/'
    const html = pages.get(path + 'index.html')
    assert.match(html, /name="robots" content="index,follow/)
    assert.ok(sitemap.includes(settings.origin + '/' + path))
    assert.ok(html.includes(postUrl(row.id)))
    assert.ok(html.includes(row.summary))
  }
  const detail = pages.get('columns/naver-100/index.html')
  assert.match(detail, /src="https:\/\/m\.blog\.naver\.com\/[^/]+\/100"/)
  assert.match(detail, /"@type":"BlogPosting"/)
  assert.match(detail, /#홍은동운동<\/a>/)
  assert.deepEqual(rows[0].tags, ['어깨', '홍은동운동'])
  const video = pages.get('columns/youtube-ab-cdefgHIJ/index.html')
  assert.match(video, /"@type":"VideoObject"/)
  assert.match(video, /"uploadDate":"2026-12-25T11:00:31.000Z"/)
  assert.match(video, /youtube-nocookie\.com\/embed\/ab-cdefgHIJ/)
})

test('an updated RSS snapshot removes deleted posts from links, detail HTML and sitemap', () => {
  const first = parseFeed('naver', rss(item))
  const added = item.replace('/100?', '/200?').replace('어깨 &amp; 허리', '새로운 글')
  const second = parseFeed('naver', rss(added))
  const before = render(first, {}).pages
  const after = render(second, {}).pages
  assert.ok(before.has('columns/naver-100/index.html'))
  assert.ok(after.has('columns/naver-200/index.html'))
  assert.ok(!after.has('columns/naver-100/index.html'))
  for (const html of after.values()) assert.doesNotMatch(html, /naver-100/)
  assert.match(after.get('sitemap.xml'), /naver-200/)
  const empty = rss('<title>가뿐한몸</title><link>' + blog + '</link><generator>Naver Blog</generator><pubDate>Sun, 27 Dec 2026 07:10:00 +0900</pubDate>')
  assert.deepEqual(parseFeed('naver', empty), [])
  assert.throws(() => parseFeed('naver', empty.replace(blog, 'https://other.example')))
})

test('Actions report mirrors sitemap titles, skips hidden items and escapes feed markup', () => {
  const post = { ...parseFeed('naver', rss(item))[0], tags: ['어깨', '<img>'] }
  const [video] = parseFeed('youtube', atom)
  const { indexable } = render([post, video], { [video.id]: { hidden: true } })
  const report = keywordReport(indexable)
  assert.equal(indexable.length, guides.length + 3)
  assert.equal(report.match(/<a href=/g).length, indexable.length)
  assert.match(report, /어깨 &amp; 허리/)
  assert.match(report, /어깨, &lt;img&gt;/)
  assert.doesNotMatch(report, /<img>|youtube-ab-cdefgHIJ/)
})

test('all consultation guides are linked, with useful breadcrumbs, and related blog posts link back', () => {
  const sample = parseFeed('naver', rss(item.replace('어깨 &amp; 허리', '오십견으로 어깨가 불편할 때')))
  const { pages, indexable } = render(sample, {})
  for (const guide of guides) {
    const path = guidePath(guide)
    for (const file of ['index.html','columns/index.html']) assert.ok(pages.get(file).includes('href="' + path + '"'))
    assert.ok(pages.get(path.slice(1) + 'index.html').includes(guide.label))
  }
  assert.match(pages.get('columns/naver-100/index.html'), /class="next-guide" href="\/columns\/shoulder\/"/)
  assert.match(pages.get('columns/shoulder/index.html'), /href="\/columns\/naver-100\/"/)
  for (const page of indexable.slice(1)) {
    const trail = page.schema.find(s => s['@type'] === 'BreadcrumbList').itemListElement
    assert.equal(trail.at(-1).item, settings.origin + page.path)
    assert.ok(trail.every((step, i) => step.name && step.position === i + 1))
  }
})

test('RSS and video sitemap contain only visible canonical entries, with valid XML and player URLs', () => {
  const entries = [...parseFeed('naver', rss(item)), ...parseFeed('youtube', atom)]
  const { pages } = render(entries, {})
  const rssText = pages.get('rss.xml')
  assert.equal(XMLValidator.validate(rssText), true)
  const reader = new XMLParser()
  const items = reader.parse(rssText).rss.channel.item
  assert.equal(items.length, 2)
  assert.equal(items[0].title, '어깨 & 허리')
  assert.equal(items[0].link, settings.origin + '/columns/naver-100/')
  const videos = reader.parse(pages.get('sitemap.xml')).urlset.url.filter(row => row['video:video'])
  assert.equal(videos.length, 1)
  const video = videos[0]['video:video']
  assert.equal(video['video:player_loc'], 'https://www.youtube-nocookie.com/embed/ab-cdefgHIJ')
  assert.ok(pages.get('columns/youtube-ab-cdefgHIJ/index.html').includes(video['video:description']))
  const hidden = render(entries, { [entries[1].id]: { hidden: true } }).pages
  assert.doesNotMatch(hidden.get('sitemap.xml') + hidden.get('rss.xml'), /ab-cdefgHIJ/)
})

test('IndexNow verifies live ownership and sitemap before submitting changed and removed pages', async t => {
  const first = parseFeed('naver', rss(item))
  const second = parseFeed('naver', rss(item.replace('/100?', '/200?')))
  const before = render(first, {}).pages
  const after = render(second, {}).pages
  assert.equal(after.get(settings.indexNowKey + '.txt'), settings.indexNowKey)
  const send = t.mock.method(globalThis, 'fetch', async () => new Response('wrong'))
  await notify(before, before)
  assert.equal(send.mock.callCount(), 0)
  const changes = changedUrls(before, after)
  assert.deepEqual(changes.sort(), ['/', '/columns/', '/columns/naver-100/', '/columns/naver-200/'].map(path => settings.origin + path))
  await assert.rejects(notify(before, after), /운영 배포/)
  send.mock.mockImplementation(async (url, opts) => {
    if (url.endsWith('.txt')) return new Response(settings.indexNowKey)
    if (url.endsWith('.xml')) return new Response(after.get('sitemap.xml'))
    assert.equal(url, 'https://searchadvisor.naver.com/indexnow')
    assert.equal(opts.method, 'POST')
    const body = JSON.parse(opts.body)
    assert.deepEqual(body.urlList.sort(), changes)
    assert.equal(body.host, 'gabunbody.com')
    return new Response('', { status: 202 })
  })
  assert.match(await notify(before, after), /202/)
})
