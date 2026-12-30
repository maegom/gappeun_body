import guides from '../content/guides.json' with { type: 'json' }

export { guides }
export const guidePath = guide => '/columns/' + guide.slug + '/'

const topics = {
  'first-visit': /첫\s*방문|처음\s*오|예약|바디케어|마사지|홈케어/,
  shoulder: /오십견|어깨|회전근개|승모근|날개뼈/,
  back: /허리|요통|요추|골반|등쪽/,
  hip: /고관절|양반다리|사타구니|엉치|브릿지|장요근/,
  neck: /거북목|학생|목\s*(통증|뒤|이|을|돌|·|과|어깨|마사지)|자세교정|승모근|고3|날개뼈/,
  senior: /시니어|부모님|중년|어머님|[6789]0대/
}

export function topicsFor(post) {
  const text = [post.title, ...(post.tags || [])].join(' ')
  const matches = guides.filter(g => topics[g.slug].test(text))
  if (!matches.length) return []
  const primary = /오십견/.test(text) ? 'shoulder'
    : topics.senior.test(text) ? 'senior'
    : /첫\s*방문|예약/.test(text) ? 'first-visit'
    : topics.neck.test(text) ? 'neck' : ''
  return matches.sort((a, b) => Number(b.slug === primary) - Number(a.slug === primary))
}

// Prefer material on the same subject, including matches across the two channels.
export function recommendations(post, list, topicsByPost) {
  const topics = topicsByPost.get(post)
  function score(row) {
    const hits = topicsByPost.get(row).filter(g => topics.includes(g)).length
    const sharedTag = post.tags?.some(tag => row.tags?.includes(tag))
    return hits * 3 + (sharedTag ? 2 : 0) + Number(post.category === row.category)
  }
  return list.filter(row => row !== post && score(row)).sort((a, b) => score(b) - score(a))
}

export function forGuide(guide, list, topicsByPost) {
  const matches = list.filter(row => topicsByPost.get(row).includes(guide))
  const highlighted = {
    'first-visit': /60분|예약 전/, shoulder: /오십견/, hip: /고관절|엉치/,
    back: /허리/, neck: /학생|거북목|고3/, senior: /시니어|부모님/
  }[guide.slug]
  return matches.sort((a,b) => Number(highlighted.test(b.title)) - Number(highlighted.test(a.title)))
}
