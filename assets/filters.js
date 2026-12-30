const byId = id => document.getElementById(id)
const fields = ['category', 'source', 'search'].map(byId)
const [category, source, search] = fields
const cards = Array.from(byId('posts').children)
const more = byId('more')
const pageSize = 12
let limit = pageSize

const normalize = text => text.toLowerCase().replace(/[\s#]+/gu, '')
search.value = new URLSearchParams(location.search).get('q') || ''

function refresh() {
  const query = normalize(search.value)
  let count = 0
  for (const card of cards) {
    const match = (!category.value || card.dataset.category === category.value)
      && (!source.value || card.dataset.source === source.value)
      && normalize(card.textContent + ' ' + card.dataset.tags).includes(query)
    if (match) count++
    card.hidden = !match || count > limit
  }
  byId('count').textContent = count ? `총 ${count}편 중 ${Math.min(limit, count)}편` : '일치하는 글이나 영상이 없습니다.'
  more.hidden = count <= limit
}

function filter() {
  limit = pageSize
  refresh()
}

fields.forEach(input => input.addEventListener('input', filter))
byId('reset').addEventListener('click', () => {
  fields.forEach(field => { field.value = '' })
  if (location.search) history.replaceState(null, '', location.pathname + location.hash)
  filter()
})
more.addEventListener('click', () => {
  const hidden = cards.filter(card => card.hidden)
  limit += pageSize
  refresh()
  hidden.find(card => !card.hidden)?.focus({ preventScroll: true })
})
byId('filters').hidden = false
window.addEventListener('pageshow', refresh)
refresh()
