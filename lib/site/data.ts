// 새 디자인이 쓰는 데이터. 모두 서버에서만 부른다
import 'server-only'
import { LEAGUES, lgOf, lgRank, outcome, team, type Match, type Team } from '@/app/site/core'
import type { News, Report } from '@/app/site/ui'

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const SERVICE = KEY && KEY !== ANON ? KEY : undefined

/** Supabase REST 읽기. 실패하면 예외를 던져 이전에 만든 화면이 계속 나가게 한다(ISR) */
async function rest<T = any>(path: string, ttl = 120, key = ANON): Promise<T[]> {
  const go = () => fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, next: { revalidate: ttl } })
  let r = await go()
  if ([502, 503, 504, 522, 524].includes(r.status)) { await new Promise((f) => setTimeout(f, 500)); r = await go() }
  if (!r.ok) throw new Error(`supabase ${r.status} ${path.split('?')[0]}`)
  return r.json()
}
/** 1,000건이 넘는 표를 끝까지 읽는다. order 에는 반드시 고유한 열(id)이 들어 있어야 겹치거나 빠지지 않는다 */
async function restAll<T = any>(path: string, ttl = 600): Promise<T[]> {
  const out: T[] = []
  for (let o = 0; ; o += 1000) { const p = await rest<T>(`${path}&limit=1000&offset=${o}`, ttl); out.push(...p); if (p.length < 1000) return out }
}
const iso = (d: number) => new Date(Date.now() + d * 864e5).toISOString()
const utc = (t: string) => (/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? t : t + 'Z')
const r1 = (v: unknown) => Math.round(Number(v) * 10) / 10

const ODDS = 'match_id,league_code,home_team,away_team,home_team_id,away_team_id,commence_time,home_odds,draw_odds,away_odds,home_probability,draw_probability,away_probability,status'
const toMatch = (r: any, k?: Set<string>): Match => ({
  id: Number(r.match_id), l: lgOf(r.league_code), h: team(r.home_team_id, r.home_team), a: team(r.away_team_id, r.away_team), t: utc(r.commence_time),
  ...(r.home_odds ? { o: [Number(r.home_odds), Number(r.draw_odds), Number(r.away_odds)] as [number, number, number] } : {}),
  ...(r.home_probability ? { p: [r1(r.home_probability), r1(r.draw_probability), r1(r.away_probability)] as [number, number, number] } : {}),
  ...(k?.has(String(r.match_id)) ? { k: 1 as const } : {}),
})

/** 픽이 나온 경기 번호만. 픽 내용은 여기서 읽지 않는다 */
const pickIds = async () => new Set((await rest(`pick_recommendations?select=match_id&commence_time=gte.${iso(0).slice(0, 13)}:00:00Z&limit=500`, 300).catch(() => [])).map((r) => String(r.match_id)))

/** 앞으로 할 경기, 시간순. 21일은 배당 수집 기간과 같다(겨울 휴식기 리그의 재개 경기까지 보이게) */
export async function upcoming(days = 21): Promise<Match[]> {
  const from = iso(0).slice(0, 15) + '0:00Z'
  const [L, k] = await Promise.all([rest(`match_odds_latest?select=${ODDS}&commence_time=gte.${from}&commence_time=lte.${iso(days).slice(0, 10)}T23:59:59Z&order=commence_time.asc,id.asc&limit=1000`, 120), pickIds()])
  const seen = new Set<string>()
  return L.filter((r) => LEAGUES[lgOf(r.league_code)] && !['PST', 'CANC', 'ABD', 'SUSP'].includes(r.status) && !seen.has(r.match_id) && seen.add(r.match_id)).map((r) => toMatch(r, k))
}
/** 첫 화면의 추천 경기: 픽이 나온 경기 먼저, 그다음 리그 순. 보여 줄 때는 시간순 */
export const featured = (L: Match[], n = 10) => {
  const end = Date.now() + 9 * 864e5, major = L.filter((m) => lgRank(m.l) < 19 && +new Date(m.t) < end), pool = major.length >= 5 ? major : L
  return [...pool].sort((a, b) => (b.k ?? 0) - (a.k ?? 0) || lgRank(a.l) - lgRank(b.l) || (a.t < b.t ? -1 : 1)).slice(0, n).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : lgRank(a.l) - lgRank(b.l)))
}
/** 여러 화면의 위쪽에 거는 대표 경기: 추천 경기 가운데 가장 큰 리그 */
export const cover = (L: Match[]): Match | undefined => featured(L).sort((a, b) => lgRank(a.l) - lgRank(b.l) || (a.t < b.t ? -1 : 1))[0]
export async function oneMatch(id: number): Promise<Match | null> {
  const [r] = await rest(`match_odds_latest?select=${ODDS}&match_id=eq.${id}&limit=1`, 120)
  return r ? toMatch(r, await pickIds()) : null
}

const RES = 'match_id,league,home_team,away_team,home_team_id,away_team_id,final_score_home,final_score_away,match_date,predicted_winner,predicted_home_probability,predicted_draw_probability,predicted_away_probability'
const toDone = (r: any): Match => ({
  id: Number(r.match_id), l: lgOf(r.league), h: team(r.home_team_id, r.home_team), a: team(r.away_team_id, r.away_team), t: utc(r.match_date), r: [r.final_score_home, r.final_score_away],
  ...(r.predicted_winner && r.predicted_home_probability ? { g: String(r.predicted_winner).toLowerCase() as Match['g'], p: [r1(r.predicted_home_probability), r1(r.predicted_draw_probability), r1(r.predicted_away_probability)] as [number, number, number] } : {}),
})
/** 결과에 리포트와 하이라이트 주소를 붙인다 */
async function withLinks(L: Match[]): Promise<Match[]> {
  if (!L.length) return L
  const [B, H] = await Promise.all([
    rest(`blog_posts?select=match_id,slug&published=eq.true&match_id=in.(${L.map((m) => m.id).join(',')})`, 600).catch(() => []),
    clips(L[L.length - 1].t, L[0].t).catch(() => []),
  ])
  const b = new Map(B.map((x) => [Number(x.match_id), x.slug])), v = new Map(H.filter((c) => c.m).map((c) => [c.m!.id, c.id]))
  return L.map((m) => ({ ...m, ...(b.has(m.id) ? { s: b.get(m.id) } : {}), ...(v.has(m.id) ? { v: v.get(m.id) } : {}) }))
}
const rawResults = async (from: string, to: string) => (await rest(`match_results?select=${RES}&match_date=gte.${from}&match_date=lte.${to}&final_score_home=not.is.null&order=match_date.desc,id.asc&limit=1000`, 300)).filter((r) => LEAGUES[lgOf(r.league)]).map(toDone)
/** 한국 날짜 하루치 결과 (YYYY-MM-DD) */
export async function resultsOn(day: string) {
  const s = +new Date(`${day}T00:00:00+09:00`)
  const L = await rawResults(new Date(s).toISOString().slice(0, 19), new Date(s + 864e5 - 1000).toISOString().slice(0, 19))
  return withLinks(L.sort((a, b) => lgRank(a.l) - lgRank(b.l) || (a.t < b.t ? 1 : -1)).sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0)))
}
export async function oneResult(id: number): Promise<Match | null> {
  const [r] = await rest(`match_results?select=${RES}&match_id=eq.${id}&limit=1`, 300)
  return r ? (await withLinks([toDone(r)]))[0] : null
}

// ── 하이라이트 ── 스코어뱃 영상에는 경기 번호가 없어 시작 시각과 팀 이름으로 맞춘다
export type Clip = { id: string; l: string; t: string; title: string; embed: string; n: number; m?: Match }
const words = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !/^(the|club|city|united|real|athletic|football|sporting)$/.test(w))
const same = (a: string, b: string) => { const B = words(b); return words(a).some((x) => B.some((y) => x === y || (x.length > 4 && y.startsWith(x.slice(0, 5))) || (y.length > 4 && x.startsWith(y.slice(0, 5))))) }
export async function clips(from: string, to: string): Promise<Clip[]> {
  const a = new Date(+new Date(from) - 36e5).toISOString().slice(0, 19), b = new Date(+new Date(to) + 36e5).toISOString().slice(0, 19)
  const [V, R] = await Promise.all([
    rest(`highlights?select=id,title,league_code,match_date,embed,videos&match_date=gte.${a}&match_date=lte.${b}&order=match_date.desc&limit=200`, 600),
    rest(`match_results?select=${RES}&match_date=gte.${a}&match_date=lte.${b}&final_score_home=not.is.null&limit=1000`, 600),
  ])
  return V.map((v) => {
    const t = +new Date(utc(v.match_date)), [h = '', w = ''] = String(v.title).split(' - ')
    const near = R.filter((r) => Math.abs(+new Date(utc(r.match_date)) - t) <= 36e5)
    const m = near.find((r) => same(h, r.home_team) && same(w, r.away_team)) ?? near.find((r) => lgOf(r.league) === lgOf(v.league_code) && (same(h, r.home_team) || same(w, r.away_team)))
    return { id: v.id, l: m ? lgOf(m.league) : lgOf(({ KL: 'KL1', JL: 'J1' } as Record<string, string>)[v.league_code] ?? v.league_code), t: utc(v.match_date), title: v.title, embed: v.embed, n: Math.max(1, (v.videos || []).length), ...(m ? { m: toDone(m) } : {}) }
  })
}

// ── 리포트 ── 최근 글은 경기 번호로, 예전 글은 주소로 리그를 알아낸다
const SLUG: [RegExp, string][] = [[/conference-league/, 'UECL'], [/champions-league-elite|afc-champions/, 'ACL'], [/champions-league/, 'CL'], [/europa-league/, 'EL'], [/nations-league/, 'UNL'], [/world-cup/, 'WC'], [/scottish|premiership/, 'SPL'], [/egypt/, 'EGY'], [/premier-league/, 'PL'], [/la-liga-?2|segunda/, 'SD'], [/la-liga/, 'PD'], [/bundesliga-?2|2-bundesliga/, 'BL2'], [/bundesliga/, 'BL1'], [/serie-b/, 'SB'], [/serie-a/, 'SA'], [/ligue-2/, 'FL2'], [/ligue-1/, 'FL1'], [/championship/, 'ELC'], [/eredivisie/, 'DED'], [/primeira/, 'PPL'], [/k-?league-?2/, 'KL2'], [/k-?league/, 'KL1'], [/j2-?league/, 'J2'], [/j1?-?league/, 'J1'], [/mls/, 'MLS']]
export const slugLeague = (s: string) => SLUG.find((x) => x[0].test(s))?.[1] ?? ''
const POST = 'slug,title,title_kr,published_at,match_id,home_team,away_team,category'
async function toReports(P: any[]): Promise<Report[]> {
  const ids = P.map((p) => p.match_id).filter(Boolean)
  const R = ids.length ? await rest(`match_results?select=match_id,league,home_team,away_team,home_team_id,away_team_id&match_id=in.(${ids.join(',')})`, 600) : []
  const O = ids.length ? await rest(`match_odds_latest?select=match_id,league:league_code,home_team,away_team,home_team_id,away_team_id&match_id=in.(${ids.join(',')})`, 600) : []
  const by = new Map([...O, ...R].map((r) => [Number(r.match_id), r]))
  return P.map((p) => {
    const r = by.get(Number(p.match_id)), l = lgOf(r?.league || slugLeague(p.slug))
    return { slug: p.slug, l, h: team(r?.home_team_id, p.home_team || ''), a: team(r?.away_team_id, p.away_team || ''), title: p.title_kr || p.title, pub: utc(p.published_at) }
  })
}
export async function reports(n: number, off = 0, league = 'ALL'): Promise<Report[]> {
  const rule = Object.fromEntries(REPORT_TABS)[league]
  return toReports(await rest(`blog_posts?select=${POST}&published=eq.true&category=eq.preview${rule ? `&slug=imatch.${encodeURIComponent(rule)}` : ''}&order=published_at.desc,id.desc&limit=${n}&offset=${off}`, 600))
}
/** 리포트 화면의 리그 탭. 대회가 쉬는 기간에도 남는다 */
export const REPORT_TABS: [string, string][] = [['PL', '-premier-league'], ['PD', 'la-liga'], ['SA', 'serie-a'], ['BL1', 'bundesliga'], ['FL1', 'ligue-1'], ['CL', '-champions-league'], ['EL', 'europa-league'], ['KL1', 'k-?league'], ['J1', 'j-?1?-?league'], ['DED', 'eredivisie'], ['ELC', 'championship'], ['UECL', 'conference-league']]

// ── 뉴스 ──
export async function news(kind: 'soccer' | 'baseball' | 'all' = 'soccer', n = 20): Promise<News[]> {
  const r = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://www.trendsoccer.com'}/api/news?lang=ko`, { next: { revalidate: 600 } }).then((x) => x.json()).catch(() => ({ articles: [] }))
  return (r.articles || []).filter((a: any) => kind === 'all' || a.sport === kind).slice(0, n).map((a: any) => ({ title: a.title, url: a.url, t: a.publishedAt, src: a.source === 'donga' ? '동아닷컴' : a.source }))
}

// ── 순위 ── 저장된 팀 통계 대신 경기 기록에서 바로 센다
export type Rank = { r: number; t: Team; g: number; w: number; d: number; l: number; gf: number; ga: number; p: number }
/** 리그 사무국 징계 등으로 깎인 승점 */
const DEDUCT: Record<string, Record<number, number>> = { '2026': { 41: -4 } }
export async function table(l: string): Promise<{ season: string; rows: Rank[]; round: number }> {
  const code = Object.entries({ KL1: 'K1', KL2: 'K2', SD: 'PD2' }).find(([k]) => k === l)?.[1] ?? l
  const [last] = await rest(`fg_match_history?select=season&league_code=eq.${code}&order=match_date.desc,id.desc&limit=1`, 600)
  if (!last) return { season: '', rows: [], round: 0 }
  const M = await restAll(`fg_match_history?select=home_team_id,away_team_id,home_team,away_team,home_score,away_score&league_code=eq.${code}&season=eq.${last.season}&home_score=not.is.null&order=match_date.asc,id.asc`)
  const cnt = new Map<number, number>(); for (const m of M) for (const i of [m.home_team_id, m.away_team_id]) cnt.set(i, (cnt.get(i) ?? 0) + 1)
  // 승강 플레이오프 상대처럼 한두 번만 나온 팀과의 경기는 정규 리그가 아니다
  const top = Math.max(0, ...cnt.values()), out = new Set([...cnt].filter((x) => x[1] * 3 < top).map((x) => x[0]))
  const count = (L: any[]) => {
    const S = new Map<number, Rank>()
    for (const m of L) for (const h of [true, false]) {
      const id = h ? m.home_team_id : m.away_team_id, gf = h ? m.home_score : m.away_score, ga = h ? m.away_score : m.home_score
      const s = S.get(id) ?? { r: 0, t: team(id, h ? m.home_team : m.away_team), g: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, p: DEDUCT[last.season]?.[id] ?? 0 }
      s.g++; s.gf += gf; s.ga += ga; gf > ga ? (s.w++, s.p += 3) : gf === ga ? (s.d++, s.p++) : s.l++; S.set(id, s)
    }
    return [...S.values()].sort((a, b) => b.p - a.p || (l === 'KL1' ? b.gf - a.gf : 0) || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf)
  }
  const R = M.filter((m) => !out.has(m.home_team_id) && !out.has(m.away_team_id)); let rows = count(R)
  // 33라운드 뒤 위아래 여섯 팀으로 나뉘는 리그는 나뉜 뒤의 승점이 뒤집혀도 자리가 바뀌지 않는다
  if ((l === 'KL1' || l === 'SPL') && rows.length === 12 && rows[0].g > 33) {
    const n = new Map<number, number>(), F = R.filter((m) => { const a = n.get(m.home_team_id) ?? 0, b = n.get(m.away_team_id) ?? 0; if (a >= 33 || b >= 33) return false; n.set(m.home_team_id, a + 1); n.set(m.away_team_id, b + 1); return true })
    const up = new Set(count(F).slice(0, 6).map((x) => x.t.id)); rows = [...rows.filter((x) => up.has(x.t.id)), ...rows.filter((x) => !up.has(x.t.id))]
  }
  rows.forEach((x, i) => (x.r = i + 1))
  return { season: last.season, rows, round: Math.max(0, ...rows.map((x) => x.g)) }
}

// ── 프리미엄 픽 ── 결과가 나온 픽만. 공개 전 픽은 여기로 절대 내려오지 않는다
export type Record_ = { n: number; w: number; n30: number; w30: number; since: string; lg: [string, number, number][]; dots: number[]; last: (Match & { win: boolean })[] }
export async function record(): Promise<Record_> {
  let P: any[]
  if (SERVICE) P = await rest(`premium_picks?select=match_id,league_code,home_team,away_team,home_team_id,away_team_id,commence_time,result,home_odds,draw_odds,away_odds,actual_home_score,actual_away_score,pick:prediction->recommendation->>pick&result=in.(WIN,LOSE)&order=commence_time.desc,id.desc&limit=1000`, 600, SERVICE)
  else P = (await fetch('https://www.trendsoccer.com/api/premium-picks/history', { next: { revalidate: 600 } }).then((r) => r.json())).picks.filter((p: any) => /WIN|LOSE/.test(p.result)).map((p: any) => ({ ...p, pick: p.prediction?.recommendation?.pick }))
  const win = (p: any) => p.result === 'WIN', by: Record<string, [number, number]> = {}
  for (const p of P) { const x = (by[lgOf(p.league_code)] ??= [0, 0]); x[0]++; if (win(p)) x[1]++ }
  return {
    n: P.length, w: P.filter(win).length, n30: Math.min(30, P.length), w30: P.slice(0, 30).filter(win).length, since: P.length ? utc(P[P.length - 1].commence_time) : '',
    lg: Object.entries(by).filter((x) => x[1][0] >= 20).sort((a, b) => b[1][0] - a[1][0]).map(([l, x]) => [l, ...x]), dots: P.slice(0, 60).reverse().map((p) => +win(p)),
    last: P.slice(0, 40).map((p) => ({ id: Number(p.match_id), l: lgOf(p.league_code), h: team(p.home_team_id, p.home_team), a: team(p.away_team_id, p.away_team), t: utc(p.commence_time), r: [p.actual_home_score, p.actual_away_score] as [number, number], g: String(p.pick || '').toLowerCase() as Match['g'], pw: 1 as const, win: win(p) })),
  }
}

// ── 경기 상세 ──
export type Game = { d: string; o: Team; home: boolean; gf: number; ga: number; res: 'W' | 'D' | 'L'; id: number }
const toGame = (r: any, id: number): Game => { const home = r.home_team_id === id, gf = home ? r.final_score_home : r.final_score_away, ga = home ? r.final_score_away : r.final_score_home; return { d: utc(r.match_date), o: home ? team(r.away_team_id, r.away_team) : team(r.home_team_id, r.home_team), home, gf, ga, res: gf > ga ? 'W' : gf < ga ? 'L' : 'D', id: LEAGUES[lgOf(r.league)] ? Number(r.match_id) : 0 } }
/** 한 팀의 최근 경기(모든 대회) */
export async function recent(id: number, n = 5, before?: string): Promise<Game[]> {
  return (await rest(`match_results?select=${RES}&or=(home_team_id.eq.${id},away_team_id.eq.${id})&final_score_home=not.is.null${before ? `&match_date=lt.${before.slice(0, 19).replace('Z', '')}` : ''}&order=match_date.desc,id.desc&limit=${n}`, 600)).map((r) => toGame(r, id))
}
/** 배당에서 계산한 확률의 흐름 [시각, 홈, 무, 원정] */
export async function trend(id: number): Promise<[string, number, number, number][]> {
  const L = await rest(`match_odds_history?select=created_at,home_probability,draw_probability,away_probability&match_id=eq.${id}&order=created_at.asc&limit=1000`, 300)
  const P = L.map((r) => [utc(r.created_at), r1(r.home_probability), r1(r.draw_probability), r1(r.away_probability)] as [string, number, number, number]).filter((x) => x[1] > 0)
  // 값이 바뀐 지점만 남기고, 많으면 솎아 낸다
  const C = P.filter((x, i) => !i || i === P.length - 1 || x.slice(1).some((v, k) => v !== P[i - 1][k + 1])), step = Math.ceil(C.length / 160)
  return C.filter((_, i) => i % step === 0 || i === C.length - 1)
}
export type Meet = { d: string; l: string; h: Team; a: Team; r: [number, number] }
export async function meets(a: number, b: number): Promise<Meet[]> {
  const L = await rest(`fg_match_history?select=match_date,league_code,league_name,home_team_id,away_team_id,home_team,away_team,home_score,away_score&or=(and(home_team_id.eq.${a},away_team_id.eq.${b}),and(home_team_id.eq.${b},away_team_id.eq.${a}))&home_score=not.is.null&order=match_date.desc,id.desc&limit=10`, 3600)
  return L.map((r) => ({ d: r.match_date, l: LEAGUES[lgOf(r.league_code)] ?? r.league_name, h: team(r.home_team_id, r.home_team), a: team(r.away_team_id, r.away_team), r: [r.home_score, r.away_score] }))
}

// ── 끝난 경기 기록 ──
/** [종류, 분, 추가 시간, 0 홈 1 원정, 선수, 자책골 o 페널티 p] */
export type Ev = ['g' | 'y' | 'r' | 'v', number, number, 0 | 1, string, string]
export type Player = { no: number | null; n: string; row: number; col: number; cols: number; out?: [number, number]; in?: [number, number] }
export type Side = { f: string; coach: string; rows: number; xi: Player[]; bench: Player[] }
export type Full = { s: ([number, number] | null)[]; l: [Side, Side] | null; e: Ev[] | null }
const API = 'https://www.trendsoccer.com/api/'
const plain = (s: string) => (s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ø/g, 'o').replace(/ł/g, 'l').toLowerCase()
const last = (n: string) => { const x = (n || '').replace(/^([^\s.]{1,2}\.\s*)+/, ''); return x.length <= 12 ? x : x.split(' ').pop()! }
const who = (n: string, L: any[]) => { const w = plain(n).split(' ').filter(Boolean); if (!w.length) return -1; const f = (g: (x: string[]) => boolean) => L.map((p, i) => [plain(p.name).split(' '), i] as const).filter((x) => g(x[0])); const A = f((x) => x[x.length - 1] === w[w.length - 1]), B = A.length ? A : f((x) => x.some((y) => y.length > 3 && w.includes(y))); return (B.find((x) => x[0][0][0] === w[0][0]) ?? B[0])?.[1] ?? -1 }
/** 골과 카드. 득점자 정정으로 겹쳐 저장된 골을 걷어 내고, 최종 스코어와 맞을 때만 쓴다 */
export function cleanEvents(E: any[], homeId: number, r: [number, number]): Ev[] | null {
  const make = (cancel: boolean, dd: number) => {
    let V: Ev[] = []; const cards = new Set<string>()
    for (const e of E) {
      if (e.minute < 0) continue
      const s = (e.team_id === homeId ? 0 : 1) as 0 | 1, m = e.minute, x = e.extra_minute || 0, p = last(e.player_name || '')
      if (e.type === 'Goal' && e.detail !== 'Missed Penalty') V.push(['g', m, x, s, p, e.detail === 'Own Goal' ? 'o' : e.detail === 'Penalty' ? 'p' : ''])
      else if (e.type === 'Card') { const c = e.detail?.[0] === 'Y' ? 'y' : 'r', k = c + s + e.player_name; if (!cards.has(k)) { cards.add(k); V.push([c, m, x, s, p, '']) } }
      else if (e.type === 'Var' && e.detail === 'Goal cancelled') V.push(['v', m, x, s, p, ''])
    }
    if (cancel) for (const v of V.filter((v) => v[0] === 'v')) { const g = V.filter((w) => w[0] === 'g' && w[3] === v[3] && v[1] - w[1] >= 0 && v[1] - w[1] <= 3).pop(); if (g) V = V.filter((w) => w !== g) }
    if (dd) { const g = V.filter((v) => v[0] === 'g'); g.forEach((a, i) => { const b = g[i + 1]; if (b && a[3] === b[3] && Math.abs(a[1] - b[1]) <= dd) V = V.filter((w) => w !== a) }) }
    return V
  }
  for (const [c, d] of [[false, 0], [true, 0], [false, 1], [true, 1], [false, 2], [true, 2]] as const) { const V = make(c, d); if ([0, 1].every((s) => V.filter((v) => v[0] === 'g' && v[3] === s).length === r[s])) return V }
  return null
}
const api = (p: string, ttl: number) => fetch(API + p, { next: { revalidate: ttl } }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
const events = async (id: number, ttl: number): Promise<any[]> => (SERVICE ? rest(`football_events?select=type,detail,minute,extra_minute,team_id,player_name,assist_name&match_id=eq.${id}&order=minute.asc,extra_minute.asc,id.asc`, ttl, SERVICE).catch(() => []) : [])
/** 라인업과 교체. ttl(초)은 끝난 경기면 길게, 진행 중이면 짧게 */
export async function lineup(id: number, homeId: number, ttl = 86400, E?: any[]): Promise<[Side, Side] | null> {
  const [L, V] = await Promise.all([api(`lineup-details?fixtureId=${id}`, ttl), E ?? events(id, Math.min(ttl, 600))])
  if (!L?.available || ![L.home, L.away].every((t) => t?.startXI?.length && t.startXI.every((p: any) => p.grid))) return null
  const T = [L.home, L.away].map((t: any): Side => {
    const g = (p: any) => p.grid.split(':').map(Number), rows = Math.max(...t.startXI.map((p: any) => g(p)[0]))
    const xi: Player[] = t.startXI.map((p: any) => ({ no: p.number, n: last(p.name), row: g(p)[0], col: g(p)[1], cols: t.startXI.filter((q: any) => g(q)[0] === g(p)[0]).length }))
    const bench: Player[] = (t.substitutes || []).map((p: any) => ({ no: p.number, n: last(p.name), row: 0, col: 0, cols: 0 }))
    for (const e of V.filter((e: any) => e.type === 'subst' && e.team_id === t.team.id)) { const a = who(e.player_name, t.startXI), b = who(e.assist_name, t.substitutes || []), at: [number, number] = [e.minute, e.extra_minute || 0]; if (a >= 0 && !xi[a].out) xi[a].out = at; if (b >= 0 && !bench[b].in) bench[b].in = at }
    return { f: t.formation, coach: t.coach?.name || '', rows, xi, bench }
  })
  return L.home.team.id === homeId ? [T[0], T[1]] : [T[1], T[0]]
}
export async function full(m: Match): Promise<Full> {
  const E = await events(m.id, 600), [S, l] = await Promise.all([api(`match-statistics?fixtureId=${m.id}`, 86400), lineup(m.id, m.h.id, 86400, E)])
  const num = (v: any) => (v == null || v === '-' ? null : Number(String(v).replace('%', ''))), st = S?.statistics
  const s = ['possession', 'totalShots', 'shotsOnTarget', 'expectedGoals', 'cornerKicks', 'totalPasses', 'fouls', 'offsides', 'goalkeeperSaves'].map((k, i) => { if (!st) return null; const a = num(st.home?.stats?.[k]), b = num(st.away?.stats?.[k]); return (a == null && b == null) || (i === 3 && !a && !b) ? null : ([a ?? 0, b ?? 0] as [number, number]) })
  return { s, l, e: E.length ? cleanEvents(E, m.h.id, m.r!) : null }
}
/** 지금 하고 있을 만한 경기의 배당 확률 [홈, 무, 원정] */
export async function liveOdds(): Promise<Record<number, [number, number, number]>> {
  const L = await rest(`match_odds_latest?select=match_id,home_probability,draw_probability,away_probability&commence_time=gte.${iso(-0.2).slice(0, 15)}0:00Z&commence_time=lte.${iso(0.1).slice(0, 15)}0:00Z&limit=500`, 300)
  return Object.fromEntries(L.filter((r) => r.home_probability).map((r) => [r.match_id, [r1(r.home_probability), r1(r.draw_probability), r1(r.away_probability)]]))
}

// ── 픽과 AI 분석의 내용 ── 여기서 읽은 값은 권한을 확인한 뒤에만 화면으로 내보낸다
/** f 모델 확률, pw 전력 점수, fg 선제골 [경기, 승률%], ps 비슷했던 경기 [홈 승, 무, 원정 승, 경기 수] */
export type Pick = { g: 'home' | 'draw' | 'away'; grade: string; f: [number, number, number]; pw: [number, number]; fg: [[number, number], [number, number]] | null; ps: [number, number, number, number] | null; o: [number, number, number] | null; gen?: string }
const toPick = (p: any, o: Pick['o'], gen?: string): Pick | null => {
  if (!p?.finalProb || !p.recommendation?.pick || p.noStatsAvailable) return null
  const h = p.debug?.homeStats, a = p.debug?.awayStats, q = p.patternStats, c = (x: number) => Math.round(x * 1000) / 10
  return { g: String(p.recommendation.pick).toLowerCase() as Pick['g'], grade: p.recommendation.grade, f: [c(p.finalProb.home), c(p.finalProb.draw), c(p.finalProb.away)], pw: [Math.round(p.homePower), Math.round(p.awayPower)],
    fg: h?.homeFirstGoalGames && a?.awayFirstGoalGames ? [[h.homeFirstGoalGames, Math.round(h.homeFirstGoalWinRate * 100)], [a.awayFirstGoalGames, Math.round(a.awayFirstGoalWinRate * 100)]] : null,
    ps: q?.totalMatches >= 100 ? [Math.round(q.homeWinRate * 100), Math.round(q.drawRate * 100), Math.round(q.awayWinRate * 100), q.totalMatches] : null, o, ...(gen ? { gen: utc(gen) } : {}) }
}
/** 프리미엄 픽 한 건. result 가 null 이면 아직 끝나지 않은 픽 */
export async function premiumPick(id: number): Promise<{ m: Match; pick: Pick; result: 'WIN' | 'LOSE' | null } | null> {
  let r: any
  if (SERVICE) [r] = await rest(`premium_picks?select=*&match_id=eq.${id}&order=id.desc&limit=1`, 60, SERVICE)
  else r = (await fetch(`${API}premium-picks/history`, { next: { revalidate: 600 } }).then((x) => x.json())).picks.find((p: any) => Number(p.match_id) === id)
  if (!r) return null
  const o: Pick['o'] = r.home_odds ? [Number(r.home_odds), Number(r.draw_odds), Number(r.away_odds)] : null, pick = toPick(r.prediction, o, r.generated_at || r.created_at), done = /WIN|LOSE/.test(r.result || '')
  return pick && { pick, result: done ? r.result : null, m: { id, l: lgOf(r.league_code), h: team(r.home_team_id, r.home_team), a: team(r.away_team_id, r.away_team), t: utc(r.commence_time), ...(done ? { r: [r.actual_home_score, r.actual_away_score] as [number, number], g: pick.g } : {}) } }
}
/**
 * 오늘의 픽 자리에 보여 줄 것. 픽은 매일 18시(한국 시각)에 한 번 나온다. 경기만 담고 고른 쪽은 담지 않는다.
 * wait 아직 18시 전, pick 고르는 중, open 결과를 기다리는 픽이 있음, done 오늘 픽이 모두 끝남, none 오늘은 픽이 없음
 */
export type Today = { state: 'wait' | 'pick' | 'open' | 'done' | 'none'; list: Match[]; n: number }
export async function today(now = Date.now()): Promise<Today> {
  if (!SERVICE) return { state: 'wait', list: [], n: 0 }
  const six = Math.floor((now + 324e5) / 864e5) * 864e5 - 324e5 + 18 * 36e5, after = now >= six, from = after ? six : six - 864e5
  const L = (await rest(`premium_picks?select=match_id,league_code,home_team,away_team,home_team_id,away_team_id,commence_time,result,created_at&created_at=gte.${new Date(from - 864e5).toISOString().slice(0, 19)}&order=commence_time.asc,id.asc&limit=60`, 30, SERVICE)) as any[]
  // 연기된 경기가 계속 남지 않게, 시작하고 6시간이 지나면 결과가 없어도 내린다
  const wait = L.filter((r) => !/WIN|LOSE|VOID|CANC/i.test(r.result || '') && now - +new Date(utc(r.commence_time)) < 6 * 36e5), n = L.filter((r) => +new Date(utc(r.created_at)) >= from).length
  const list = wait.map((r) => ({ id: Number(r.match_id), l: lgOf(r.league_code), h: team(r.home_team_id, r.home_team), a: team(r.away_team_id, r.away_team), t: utc(r.commence_time) }))
  return { state: list.length ? 'open' : !after ? 'wait' : n ? 'done' : now < six + 5 * 6e4 ? 'pick' : 'none', list, n }
}
const LID: Record<string, number> = { CL: 2, EL: 3, UECL: 848, PL: 39, ELC: 40, PD: 140, SD: 141, BL1: 78, BL2: 79, SA: 135, SB: 136, FL1: 61, FL2: 62, PPL: 94, DED: 88, SPL: 179, TSL: 203, JPL: 144, SSL: 207, ABL: 218, GSL: 197, DSL: 119, KL1: 292, KL2: 293, J1: 98, J2: 99, CSL: 169, SAL: 307, ALG: 188, EGY: 233, MAR: 200, RSA: 288, MLS: 253, LMX: 262, BSA: 71, ARG: 128 }
/** 경기별 AI 분석. 10분 동안 같은 결과를 나눠 쓴다. 경기 번호를 보내지 않아 추천 표에 저장되지 않는다 */
export async function analyze(m: Match): Promise<Pick | null> {
  if (!LID[m.l] || !m.o) return null
  const [n] = await rest(`match_odds_latest?select=home_team,away_team,league_code&match_id=eq.${m.id}&limit=1`, 3600)
  const d = new Date(Date.now() - 183 * 864e5).getUTCFullYear()
  const r = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL || 'https://www.trendsoccer.com'}/api/predict-v2`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ homeTeam: n.home_team, awayTeam: n.away_team, homeTeamId: m.h.id, awayTeamId: m.a.id, leagueId: LID[m.l], leagueCode: n.league_code, season: String(d), homeOdds: m.o[0], drawOdds: m.o[1], awayOdds: m.o[2] }), next: { revalidate: 600 } })
  if (!r.ok) throw new Error(`predict ${r.status}`)
  return toPick((await r.json()).prediction, m.o)
}

// ── 팀 지수와 팀 화면 ──
export type Index = { t: Team; v: number; c: number; s: number[] }
export async function indexBoard(l: string): Promise<Index[]> {
  const L = await rest(`team_index_latest?select=team_id,team_name,idx,change,season&league_code=eq.${l}&order=idx.desc,team_id.asc`, 600)
  if (!L.length) return []
  const H = await restAll(`team_index_history?select=team_id,idx&league_code=eq.${l}&season=eq.${L[0].season}&order=match_date.asc,team_id.asc`)
  return L.map((x) => ({ t: team(x.team_id, x.team_name), v: Number(x.idx), c: Number(x.change ?? 0), s: H.filter((h) => h.team_id === x.team_id).map((h) => Number(h.idx)) }))
}
/** hw 홈 승 ... ag 원정 실점. fg 먼저 넣은 경기 [경기, 승], cf 먼저 먹은 경기 [경기, 승] */
export type TeamPage = { t: Team; l: string; season: string; row?: Rank; games: (Game & { c?: number })[]; idx: { d: string; v: number; c: number; note: string }[]; ha: { h: number[]; a: number[] }; fg: [number, number]; cf: [number, number] }
export async function teamPage(id: number): Promise<TeamPage | null> {
  const L = await rest(`fg_match_history?select=fixture_id,league_code,season,match_date,home_team_id,away_team_id,home_team,away_team,home_score,away_score,first_goal_team&or=(home_team_id.eq.${id},away_team_id.eq.${id})&home_score=not.is.null&order=match_date.desc,id.desc&limit=60`, 600)
  const f = L[0]
  if (!f) { const G = await recent(id, 8); return G.length || team(id).c !== '2A2D33' ? { t: team(id), l: '', season: '', games: G, idx: [], ha: { h: [], a: [] }, fg: [0, 0], cf: [0, 0] } : null }
  const l = lgOf(f.league_code), M = L.filter((x) => x.league_code === f.league_code && x.season === f.season), t = team(id, f.home_team_id === id ? f.home_team : f.away_team)
  const [T, X, done] = await Promise.all([table(l).catch(() => null), rest(`team_index_history?select=match_date,idx,change,note&team_id=eq.${id}&season=eq.${f.season}&order=match_date.asc`, 600).catch(() => []), recent(id, 60).catch(() => [])])
  const cd = new Map(X.map((x) => [x.match_date, Number(x.change)])), known = new Set(done.map((g) => g.id)), row = T?.rows.find((x) => x.t.id === id)
  const S = { h: [0, 0, 0, 0, 0], a: [0, 0, 0, 0, 0] }, fg: [number, number] = [0, 0], cf: [number, number] = [0, 0]
  const games = M.map((m) => {
    const home = m.home_team_id === id, gf = home ? m.home_score : m.away_score, ga = home ? m.away_score : m.home_score, res = (gf > ga ? 'W' : gf < ga ? 'L' : 'D') as Game['res'], s = home ? S.h : S.a
    s[res === 'W' ? 0 : res === 'D' ? 1 : 2]++; s[3] += gf; s[4] += ga
    if (/home|away/.test(m.first_goal_team || '') && gf + ga) { const q = (m.first_goal_team === 'home') === home ? fg : cf; q[0]++; if (res === 'W') q[1]++ }
    const c = cd.get(m.match_date), fx = Number(m.fixture_id)
    return { d: m.match_date, o: home ? team(m.away_team_id, m.away_team) : team(m.home_team_id, m.home_team), home, gf, ga, res, id: known.has(fx) ? fx : 0, ...(c == null ? {} : { c }) }
  })
  return { t, l, season: f.season, row, games, idx: X.map((x) => ({ d: x.match_date, v: Number(x.idx), c: Number(x.change ?? 0), note: x.note || '' })), ha: S, fg, cf }
}
export async function teamReports(id: number, n = 3): Promise<Report[]> {
  const R = await rest(`match_results?select=match_id&or=(home_team_id.eq.${id},away_team_id.eq.${id})&order=match_date.desc,id.desc&limit=20`, 600)
  return R.length ? toReports(await rest(`blog_posts?select=${POST}&published=eq.true&match_id=in.(${R.map((r) => r.match_id).join(',')})&order=published_at.desc&limit=${n}`, 600)) : []
}
/** 리포트 탭: 최근 30일에 글이 있는 리그를 앞에 둔다 */
export async function reportTabs(): Promise<string[]> {
  const L = await rest(`blog_posts?select=slug&published=eq.true&published_at=gte.${iso(-30)}&limit=1000`, 3600).catch(() => []), on = new Set(L.map((p) => slugLeague(p.slug))), A = REPORT_TABS.map((x) => x[0])
  return [...A.filter((l) => on.has(l)), ...A.filter((l) => !on.has(l))]
}
export const reportOf = async (p: any): Promise<Report> => (await toReports([p]))[0]
/** 하이라이트 한 편. embed 는 권한을 확인한 뒤에만 내보낸다 */
export async function clip(id: string): Promise<(Clip & { src: string[] }) | null> {
  const [v] = await rest(`highlights?select=id,match_date,embed,videos&id=eq.${encodeURIComponent(id)}&limit=1`, 600)
  if (!v) return null
  const c = (await clips(utc(v.match_date), utc(v.match_date))).find((x) => x.id === id)
  if (!c) return null
  const src = [v.embed, ...(v.videos || []).map((x: any) => x.embed)].map((e) => /src=['"](https:\/\/www\.scorebat\.com\/embed\/[^'"]+)['"]/.exec(e || '')?.[1]).filter(Boolean) as string[]
  return { ...c, src: [...new Map(src.map((x) => [x.split('?')[0], x])).values()] }
}
export { outcome }
