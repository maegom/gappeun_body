import { appendFileSync, cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import posts from '../content/posts.json' with { type: 'json' }
import settings from '../content/settings.json' with { type: 'json' }
import overrides from '../content/overrides.json' with { type: 'json' }
import { keywordReport, render } from './site.mjs'

const out = fileURLToPath(new URL('../dist/', import.meta.url))
const { pages, indexable } = render(posts, overrides)
rmSync(out, { recursive: true, force: true })
mkdirSync(out)
cpSync('assets', join(out, 'assets'), { recursive: true })
for (const file of readdirSync('.').filter(file => /^(naver|google)[a-z0-9]+\.html$/.test(file))) {
  cpSync(file, join(out, file))
}
for (const [path, content] of pages) {
  const target = join(out, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, content)
}
console.log(`${indexable.length} HTML pages, rss.xml, sitemap.xml and robots.txt built in dist/`)
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, keywordReport(indexable))
}
