const byId = id => document.getElementById(id)
const fields = ['category', 'source', 'search'].map(byId)
const [category, source, search] = fields
const cards = Array.from(byId('posts').children)
const more = byId('more')
const pageSize = 12
let limit = pageSize

function refresh() {
  const query = search.value.trim().toLowerCase()
  let count = 0
  for (const card of cards) {
    const match = (!category.value || card.dataset.category === category.value)
      && (!source.value || card.dataset.source === source.value)
      && card.textContent.toLowerCase().includes(query)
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
