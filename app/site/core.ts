// 새 디자인 공통 도구: 리그, 팀, 시간, 문장. 서버와 브라우저가 함께 쓴다
import teams from './teams.json'

export type Team = { id: number; n: string; c: string; x?: 1 }
/** 경기 한 건. o 배당, p 확률(%), k 픽 있음, r 스코어, g 예상, s 리포트 주소, v 하이라이트 */
export type Match = {
  id: number; l: string; h: Team; a: Team; t: string
  o?: [number, number, number]; p?: [number, number, number]; k?: 1
  r?: [number, number]; g?: 'home' | 'draw' | 'away'; s?: string; v?: string; pw?: 1
}

/** 리그 이름과 보여 줄 순서. 여기에 없는 리그는 화면에 나오지 않는다 */
export const LEAGUES: Record<string, string> = {
  PL: '프리미어리그', PD: '라리가', SA: '세리에A', BL1: '분데스리가', FL1: '리그1',
  CL: '챔피언스리그', EL: '유로파리그', UECL: '컨퍼런스리그', WC: '월드컵', UNL: '네이션스리그',
  KL1: 'K리그1', J1: 'J1리그', ACL: 'AFC 챔피언스리그 엘리트', ACL2: 'AFC 챔피언스리그 2', AMATCH: 'A매치',
  ELC: '챔피언십', DED: '에레디비시', PPL: '프리메이라리가', SPL: '스코티시 프리미어십',
  FAC: 'FA컵', EFL: '리그컵', CDR: '국왕컵', DFB: 'DFB 포칼', CIT: '코파 이탈리아', CDF: '쿠프 드 프랑스', KNV: 'KNVB컵', TDP: '타사 드 포르투갈',
  SD: '라리가2', BL2: '분데스리가2', SB: '세리에B', FL2: '리그2',
  TSL: '튀르키예 쉬페르리그', JPL: '벨기에 프로리그', GSL: '그리스 슈퍼리그', ABL: '오스트리아 분데스리가', SSL: '스위스 슈퍼리그', DSL: '덴마크 수페르리가',
  MLS: 'MLS', LMX: '리가 MX', BSA: '브라질 세리에A', ARG: '아르헨티나 프로리그', SAL: '사우디 프로리그',
  KL2: 'K리그2', J2: 'J2리그', CSL: '중국 슈퍼리그', ALG: '호주 A리그', EGY: '이집트 프리미어리그', MAR: '모로코 보톨라', RSA: '남아공 프리미어리그', TUN: '튀니지 리그1', DZA: '알제리 리그1',
}
/** 원본에서 다른 이름으로 오는 리그 */
const ALIAS: Record<string, string> = { PD2: 'SD', K1: 'KL1', K2: 'KL2', ECL: 'UECL', COP: 'CDR', AFC: 'ACL' }
export const lgOf = (l: string) => ALIAS[l] ?? l
const RANK = Object.fromEntries(Object.keys(LEAGUES).map((l, i) => [l, i]))
export const lgRank = (l: string) => RANK[l] ?? 999
export const lgSort = (a: string, b: string) => lgRank(a) - lgRank(b)

const T = teams as unknown as Record<string, [string, string, 1?]>
export const team = (id: number | null | undefined, name = ''): Team => {
  const t = id != null ? T[String(id)] : undefined
  return t ? { id: id!, n: t[0], c: t[1], ...(t[2] ? { x: 1 as const } : {}) } : { id: id ?? 0, n: name, c: '2A2D33', x: 1 }
}
export const emSrc = (t: Team) => (t.x ? `https://media.api-sports.io/football/teams/${t.id}.png` : `/em/${t.id}.webp`)
/** 바탕에 연하게 깔 색. 검은 팀은 회색이 탁해지지 않게 밝은 회색을 쓴다 */
const lum = (c: string) => { const n = parseInt(c, 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) }
export const tint = (t: Team) => '#' + (lum(t.c) < 52 && Math.abs((parseInt(t.c, 16) >> 16) - (parseInt(t.c, 16) & 255)) < 24 ? 'A9AFB8' : t.c)

const DAY = '일월화수목금토'
const p2 = (n: number) => String(n).padStart(2, '0')
/** 한국 시각 */
export const when = (t: string | number | Date) => {
  const d = new Date(new Date(t).getTime() + 324e5)
  return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: DAY[d.getUTCDay()], h: `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`, day: `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${DAY[d.getUTCDay()]}요일`, key: d.toISOString().slice(0, 10) }
}
export const md2 = (t: string) => { const w = when(t); return `${w.m}/${w.d}` }
export const josa = (w: string, a: string, b: string) => { const c = w.charCodeAt(w.length - 1) - 44032; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b) }

export const lean = (m: Match) => {
  if (!m.p) return { n: '', v: 0, t: '아직 배당이 없습니다', s: '배당 전' }
  const [h, , a] = m.p, n = (h >= a ? m.h : m.a).n, v = Math.max(h, a), g = Math.abs(h - a)
  return { n, v: Math.round(v), t: g < 14 ? '팽팽합니다' : g < 28 ? `${n} 쪽입니다` : `${n} 쪽으로 크게 기웁니다`, s: g < 14 ? '팽팽함' : g < 28 ? `${n} 쪽` : `${n} 쪽으로 크게 기움` }
}
/** 두 팀 색의 경계(%) */
export const seam = (m: Match) => (m.p ? 50 + (m.p[0] / (m.p[0] + m.p[2]) - 0.5) * 62 : 50)
/** 프리미엄에게 AI 분석이 열리는 시각: 경기 24시간 전 */
export const opens = (t: string) => { const w = when(new Date(t).getTime() - 864e5); return `${w.m}/${w.d} ${w.h}` }
export const outcome = (r: [number, number]) => (r[0] > r[1] ? 'home' : r[0] < r[1] ? 'away' : 'draw')
export const hit = (m: Match) => !!m.r && !!m.g && outcome(m.r) === m.g
export const said = (m: Match) => {
  if (!m.g) return ''
  const v = m.p ? ` ${Math.round(m.p[m.g === 'home' ? 0 : m.g === 'draw' ? 1 : 2])}%` : ''
  return m.g === 'draw' ? `무승부${v}` : `${(m.g === 'home' ? m.h : m.a).n} 승${v}`
}
export const PLAY = 'https://play.google.com/store/apps/details?id=com.trendsoccer.app'
export const MINT = '#1ECE8E', GREY = '#B9BDC4'
