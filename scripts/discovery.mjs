import settings from '../content/settings.json' with { type: 'json' }

const { origin } = settings
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;')
const header = '<?xml version="1.0" encoding="UTF-8"?>'

function videoXml(video) {
  return `
    <video:video>
      <video:thumbnail_loc>${xml(video.thumbnailUrl)}</video:thumbnail_loc>
      <video:title>${xml(video.name)}</video:title>
      <video:description>${xml(video.description)}</video:description>
      <video:player_loc>${xml(video.embedUrl)}</video:player_loc>
      <video:publication_date>${xml(video.uploadDate)}</video:publication_date>
    </video:video>`
}

export function sitemapXml(pages) {
  const entries = pages.map(({ path, schema: [record] }) => {
    const video = record['@type'] === 'VideoObject' ? videoXml(record) : ''
    return `  <url><loc>${xml(origin + path)}</loc>${video}</url>`
  })
  // A feed publication date does not tell us when a page was last edited.
  return `${header}
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${entries.join('\n')}
</urlset>
`
}

export function feedXml(pages) {
  const items = pages.map(({ schema }) => schema[0])
    .filter(row => row.datePublished || row.uploadDate)
    .sort((a,b) => (b.datePublished || b.uploadDate).localeCompare(a.datePublished || a.uploadDate))
    .map(row => `    <item>
      <title>${xml(row.headline || row.name)}</title>
      <link>${xml(row.url)}</link>
      <guid isPermaLink="true">${xml(row.url)}</guid>
      <pubDate>${new Date(row.datePublished || row.uploadDate).toUTCString()}</pubDate>
      <description>${xml(row.description)}</description>
    </item>`)
  return `${header}
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>가뿐한몸 운동센터 | 운동 칼럼과 영상</title>
    <link>${origin}/columns/</link>
    <description>서대문구 홍은동 가뿐한몸 운동센터의 1:1 운동과 바디케어 이야기</description>
    <language>ko-KR</language>
    <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml" />
${items.join('\n')}
  </channel>
</rss>
`
}
