// 새 디자인의 기본 조각. 서버에서 그대로 그린다
import type { CSSProperties, ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import { LEAGUES, emSrc, hit, lean, opens, said, seam, tint, when, type Match, type Team } from './core'

const css = (v: Record<string, string | number>) => v as CSSProperties

export const Em = ({ t, c = '', eager }: { t: Team; c?: string; eager?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img className={`em ${c}`} src={emSrc(t)} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" />
)
// eslint-disable-next-line @next/next/no-img-element
export const Lem = ({ l }: { l: string }) => <img className="lg" src={`/em/l${l}.webp`} alt="" loading="lazy" />

/** 경기 썸네일: 홈 엠블럼, 리그 엠블럼(또는 스코어), 원정 엠블럼 */
export const Thumb = ({ h, a, children }: { h: Team; a: Team; children: ReactNode }) => (
  <span className="th" style={css({ '--a': tint(h), '--b': tint(a) })}><Em t={h} />{children}<Em t={a} /></span>
)

/**
 * 화면 위쪽 바탕. 두 팀 색과 경계를 정한다.
 * :root 변수로 내려보내 서버가 그린 첫 화면부터 색이 맞고, 화면을 옮기면 색이 이어서 바뀐다.
 */
export const Ground = ({ a, b, s = 50 }: { a: string; b: string; s?: number }) => (
  <style dangerouslySetInnerHTML={{ __html: `.ts #ground{--a:${a};--b:${b};--s:${s}%}` }} />
)
export const wear = (m: Match) => ({ a: tint(m.h), b: tint(m.a), s: seam(m) })

export type Kind = 'home' | 'inner' | 'match' | 'gate' | 'open' | 'read' | 'clip'
export function Page({ kind, stage, ground, children }: { kind: Kind; stage: ReactNode; ground: { a: string; b: string; s?: number }; children: ReactNode }) {
  return (
    <div className={`pg ${kind}`}>
      <Ground {...ground} />
      <section id="stage">{stage}</section>
      <div id="page">{children}</div>
    </div>
  )
}
export const Title = ({ children, m }: { children: ReactNode; m?: Match }) => (
  <>
    <h1 className="t swap">{children}</h1>
    {m && <span className="duo" aria-hidden="true"><Em t={m.h} c="l" eager /><Em t={m.a} c="r" eager /></span>}
  </>
)

export const matchHref = (m: Match) => (m.r ? `/results/${m.id}` : `/matches/${m.id}`)

/** 앞으로 할 경기 한 줄 */
export function Row({ m, day, to = '/matches' }: { m: Match; day?: boolean; to?: string }) {
  const w = when(m.t), l = lean(m)
  return (
    <Link className="row" href={`${to}/${m.id}`}>
      <time dateTime={m.t}>{day && <span>{w.m}월 {w.d}일</span>}{w.h}</time>
      <strong className="l">{m.h.n}</strong><Thumb h={m.h} a={m.a}><Lem l={m.l} /></Thumb><strong>{m.a.n}</strong>
      <span className="z">{m.p ? `${l.n} ${l.v}%` : '배당 전'}<span>{m.k ? `AI 분석 ${opens(m.t)} 열림` : m.p ? l.s : ''}</span></span>
    </Link>
  )
}
/** 끝난 경기 한 줄 */
export function Done({ m, day }: { m: Match; day?: boolean }) {
  const w = when(m.t), url = `/results/${m.id}`
  return (
    <div className="row">
      <time dateTime={m.t}>{day && <span>{w.m}월 {w.d}일</span>}{w.h}</time>
      <strong className="l">{m.h.n}</strong>
      <Link className="tl" href={url} aria-label={`${m.h.n} 대 ${m.a.n} 기록`}><Thumb h={m.h} a={m.a}><b>{m.r![0]} : {m.r![1]}</b></Thumb></Link>
      <strong>{m.a.n}</strong>
      <span className="z">{m.g ? (hit(m) ? '예상 적중' : '예상 빗나감') : ''}<span>{said(m)}</span>
        <span className="go"><Link href={url}>기록</Link>{m.pw && <Link href={`/premium/${m.id}`}>픽 보기</Link>}{m.s && <Link href={`/blog/${m.s}`}>리포트</Link>}{m.v && <Link href={`/highlights/${encodeURIComponent(m.v)}`}>하이라이트</Link>}</span>
      </span>
    </div>
  )
}
/** 날짜별로 묶은 목록 */
export function Rows({ list, ad, to }: { list: Match[]; ad?: ReactNode; to?: string }) {
  const days: [string, Match[]][] = []
  for (const m of list) { const d = when(m.t).day; const x = days[days.length - 1]; x && x[0] === d ? x[1].push(m) : days.push([d, [m]]) }
  let n = 0
  return <>{days.map(([d, L], i) => { const before = n; n += L.length; return (
    <div key={d} className="dg">
      <h2 className="day">{d}</h2>
      <div className="rows">{L.map((m) => (m.r ? <Done key={m.id} m={m} /> : <Row key={m.id} m={m} to={to} />))}</div>
      {ad && before < 6 && (n >= 6 || i === days.length - 1) ? ad : null}
    </div>) })}</>
}
/** 리그 고르기. 주소로 바뀌므로 공유하고 뒤로 갈 수 있다 */
export const Chips = ({ on, set, href, all = true }: { on: string; set: string[]; href: (l: string) => string; all?: boolean }) => (
  <nav className="chips" aria-label="리그 고르기">
    {all && <Link href={href('ALL')} scroll={false} aria-current={on === 'ALL' ? 'true' : undefined}>전체</Link>}
    {set.map((l) => <Link key={l} href={href(l)} scroll={false} aria-current={on === l ? 'true' : undefined}><Lem l={l} />{LEAGUES[l]}</Link>)}
  </nav>
)
export type Report = { slug: string; l: string; h: Team; a: Team; title: string; pub: string }
export const Card = ({ r }: { r: Report }) => {
  const w = when(r.pub)
  return <Link href={`/blog/${r.slug}`}><Thumb h={r.h} a={r.a}>{LEAGUES[r.l] ? <Lem l={r.l} /> : <i />}</Thumb><h3>{r.title}</h3><span className="sub">{w.m}월 {w.d}일</span></Link>
}
export type News = { title: string; url: string; t: string; src: string }
export const NewsList = ({ list }: { list: News[] }) => (
  <ul className="news">{list.map((n) => { const w = when(n.t); return <li key={n.url}><a href={n.url} target="_blank" rel="noopener noreferrer"><b>{n.title}</b><span>{n.src}, {w.m}월 {w.d}일 {w.h}</span></a></li> })}</ul>
)
export const Plug = () => (
  <div className="pick" style={{ marginTop: 0 }}>
    <div><h2>오늘의 픽은 오후 6시에 나옵니다</h2><p>멤버십은 1개월 4,900원, 3개월 9,900원입니다. 축구와 야구 리포트를 함께 봅니다.</p></div>
    <Link className="btn" href="/premium/pricing">멤버십 보기</Link>
  </div>
)
