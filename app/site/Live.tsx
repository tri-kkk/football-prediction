'use client'
// 라이브. 방금 일이 벌어진 경기가 위로 온다. 띠 하나가 경기 하나, 두 색의 경계는 점유율.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import type { Ev, Full, Side } from '@/lib/site/data'
import { LEAGUES, GREY, lgOf, lgSort, team, tint, when, type Match, type Team } from './core'
import { Axis, EV, Facts, Lineup, edge, mn, scorer } from './facts'
import { Em, Ground, Lem, wear } from './ui'

const v = (o: Record<string, string | number>) => o as CSSProperties
const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches
type P3 = [number, number, number]
type G = { id: number; l: string; h: Team; a: Team; t: number; c: string; s: 'on' | 'ht' | 'ft'; min: number; r: [number, number]; e: Ev[]; st: Full['s']; p?: P3; at: number }

const crest = (u?: string) => Number(u?.match(/teams\/(\d+)/)?.[1]) || null
const clock = (s: string, el: number, x: number | null) => (s === 'HT' ? '하프타임' : s === 'BT' ? '휴식' : s === 'P' ? '승부차기' : /^(FT|AET|PEN)$/.test(s) ? '종료' : s === 'INT' || s === 'SUSP' ? '중단' : mn(Math.max(1, el || 1), x || 0))
function toG(m: any, odds: Record<number, P3>): G {
  const t = +new Date(m.date), min = m.elapsed || 0, s = /^(FT|AET|PEN)$/.test(m.status) ? 'ft' : m.status === 'HT' || m.status === 'BT' ? 'ht' : 'on'
  const e: Ev[] = (m.events || []).filter((x: any) => x.type !== 'subst' && !/Missed/.test(x.detail || '')).map((x: any): Ev => [x.type === 'goal' ? 'g' : /Red|Second/.test(x.detail || '') ? 'r' : 'y', x.time, 0, x.team === 'home' ? 0 : 1, (x.player || '').replace(/^([^\s.]{1,2}\.\s*)+/, '').split(' ').pop() || '', /Own/.test(x.detail || '') ? 'o' : /Penalty/.test(x.detail || '') ? 'p' : '']).sort((a: Ev, b: Ev) => a[1] - b[1])
  const S = m.stats, two = (k: any): [number, number] | null => (k ? [k.home, k.away] : null), last = e[e.length - 1]
  return { id: Number(m.id), l: lgOf(m.leagueCode), h: team(crest(m.homeCrest), m.homeTeamKR || m.homeTeam), a: team(crest(m.awayCrest), m.awayTeamKR || m.awayTeam), t, c: clock(m.status, min, m.elapsedExtra), s, min, r: [m.homeScore, m.awayScore], e, st: S ? [two(S.possession), two(S.totalShots), two(S.shotsOnGoal), null, two(S.corners), null, two(S.fouls), two(S.offsides), two(S.saves)] : [], p: odds[Number(m.id)], at: last ? t + (last[1] + (last[1] > 45 ? 18 : 0)) * 6e4 : 0 }
}
const Red = ({ g, k }: { g: G; k: 0 | 1 }) => { const n = g.e.filter((x) => x[0] === 'r' && x[3] === k).length; return <u>{n > 0 && <i className="k r" title={`퇴장 ${n}명`} />}</u> }
const pos = (g: G) => (g.s === 'ft' ? 100 : Math.min(100, (g.min / 90) * 100))

function Verdict({ g }: { g: G }) {
  if (!g.p) return null
  const fav = g.p[0] >= g.p[2] ? 0 : 2, cur = g.r[0] > g.r[1] ? 0 : g.r[0] < g.r[1] ? 2 : 1
  return <>경기 전 예상 {(fav ? g.a : g.h).n} 승 {Math.round(g.p[fav])}%, {g.s === 'ft' ? (cur === fav ? '적중' : '빗나감') : cur === fav ? '지금은 예상대로' : cur === 1 ? '지금은 팽팽합니다' : '지금은 반대로 갑니다'}</>
}
/** 다음 경기까지 남은 시간 */
function Wait({ t }: { t: string }) {
  const [now, set] = useState<number | null>(null)
  useEffect(() => { set(Date.now()); const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i) }, [])
  if (now == null) return <b className="ko">&nbsp;</b>
  const s = Math.max(0, Math.floor((+new Date(t) - now) / 1000)), h = s / 3600, p = (n: number) => String(Math.floor(n)).padStart(2, '0')
  return <b className={h > 48 ? 'ko' : ''} role="timer" aria-live="off">{h > 48 ? `${Math.floor(h / 24)}일 ${Math.floor(h % 24)}시간` : `${p(h)}:${p((s / 60) % 60)}:${p(s % 60)}`}</b>
}

export default function Live({ odds, next, focus, children }: { odds: Record<number, P3>; next?: Match; focus?: number; children: ReactNode }) {
  const [L, setL] = useState<G[] | null>(null), [err, setErr] = useState(false), [id, setId] = useState(focus), [sort, setSort] = useState<'act' | 'time'>('act'), [lg, setLg] = useState('ALL'), [more, setMore] = useState(false)
  const [hit, setHit] = useState<Record<number, { k: 0 | 1; who: string }>>({}), [lu, setLu] = useState<Record<number, [Side, Side] | null | 'x'>>({}), [frozen, setFrozen] = useState<number[] | null>(null)
  const prev = useRef<Map<number, G>>(new Map()), box = useRef<HTMLDivElement>(null), tops = useRef(new Map<number, number>()), odd = useRef(odds)
  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/live-matches'); if (!r.ok) throw r.status
      const G_: G[] = ((await r.json()).matches || []).map((m: any) => toG(m, odd.current)).filter((g: G) => LEAGUES[g.l])
      const H: typeof hit = {}
      for (const g of G_) { const o = prev.current.get(g.id); if (o && (g.r[0] > o.r[0] || g.r[1] > o.r[1])) { const k = g.r[1] > o.r[1] ? 1 : 0, last = [...g.e].reverse().find((e) => e[0] === 'g' && e[3] === k); H[g.id] = { k, who: last ? scorer(last) : '' } } }
      prev.current = new Map(G_.map((g) => [g.id, g])); setL(G_); setErr(false)
      if (Object.keys(H).length) { setHit(H); setTimeout(() => setHit({}), 2800) }
    } catch { setErr(true); setL((x) => x ?? null) }
  }, [])
  useEffect(() => {
    load(); const run = () => { if (!document.hidden) load() }, i = setInterval(run, 15000)
    document.addEventListener('visibilitychange', run); return () => { clearInterval(i); document.removeEventListener('visibilitychange', run) }
  }, [load])

  const sorted = useMemo(() => { const st = { on: 0, ht: 0, ft: 1 }; return [...(L || [])].filter((g) => lg === 'ALL' || g.l === lg).sort((a, b) => st[a.s] - st[b.s] || (sort === 'act' ? b.at - a.at : 0) || a.t - b.t || lgSort(a.l, b.l)) }, [L, lg, sort])
  // 목록에 손이나 마우스가 올라가 있으면 순서를 바꾸지 않는다
  const shown = useMemo(() => (frozen ? [...sorted].sort((a, b) => (frozen.indexOf(a.id) + 1 || 999) - (frozen.indexOf(b.id) + 1 || 999)) : sorted), [sorted, frozen])
  useLayoutEffect(() => {
    const B = [...(box.current?.children || [])] as HTMLElement[]
    if (!calm()) for (const b of B) { const o = tops.current.get(+b.dataset.b!), d = o == null ? 0 : o - b.offsetTop; if (d) b.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 620, easing: 'cubic-bezier(.65,0,.15,1)' }) }
    tops.current = new Map(B.map((b) => [+b.dataset.b!, b.offsetTop]))
  }, [shown])

  const g = L?.find((x) => x.id === id) ?? [...(L || [])].filter((x) => x.s !== 'ft').sort((a, b) => lgSort(a.l, b.l) || b.at - a.at)[0] ?? L?.[0]
  // 처음 고른 경기를 붙들어, 다른 경기에서 골이 나도 큰 화면이 저절로 바뀌지 않게 한다
  useEffect(() => { if (g && g.id !== id) setId(g.id) }, [g, id])
  useEffect(() => {
    if (!more || !g || (lu[g.id] !== undefined && lu[g.id] !== 'x' && lu[g.id] !== null)) return
    let off = false
    fetch(`/api/site/lineup/${g.id}?home=${g.h.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => !off && setLu((x) => ({ ...x, [g.id]: d.l }))).catch(() => !off && setLu((x) => ({ ...x, [g.id]: 'x' })))
    return () => { off = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [more, g?.id, g?.min && Math.floor(g.min / 5)])

  if (!g) {
    const w = next && when(next.t)
    return (
      <div className="pg gate"><Ground {...(next ? wear(next) : { a: GREY, b: GREY })} />
        <section id="stage"><div className="tm"><h1>{err ? '라이브를 불러오지 못했습니다' : L ? '지금 하는 경기가 없습니다' : '라이브'}</h1>
          {err ? <p>잠시 뒤 저절로 다시 불러옵니다.</p> : L && next ? <><Wait t={next.t} /><p>다음은 {next.h.n} 대 {next.a.n}, {w!.day} {w!.h}</p></> : <b className="ko">&nbsp;</b>}
          {err ? <button type="button" className="btn" onClick={load}>다시 시도</button> : L && next && <Link className="btn" href={`/matches/${next.id}`}>미리 보기</Link>}</div>
          {next && <div className="nxe" aria-hidden="true"><Em t={next.h} eager /><Em t={next.a} eager /></div>}</section>
        <div id="page">{children}</div></div>)
  }
  const on = L!.filter((x) => x.s !== 'ft').length, h = hit[g.id], set = [...new Set(L!.map((x) => x.l))].sort(lgSort), X = lu[g.id]
  const goals = L!.flatMap((m) => { const r: [number, number] = [0, 0]; return m.e.filter((e) => e[0] === 'g').map((e) => { r[e[3]]++; return { m, e, r: [...r] as [number, number], at: m.t + (e[1] + (e[1] > 45 ? 18 : 0)) * 6e4 } }) }).sort((a, b) => b.at - a.at).slice(0, 12)
  const choose = (n: number) => { setId(n); window.history.replaceState(null, '', `/live/${n}`); scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }) }
  const hold = (b: boolean) => setFrozen(b ? shown.map((x) => x.id) : null)
  return (
    <div className="pg gate"><Ground a={tint(g.h)} b={tint(g.a)} s={h ? (h.k ? 0 : 118) : edge(g.st[0])} />
      <section id="stage">
        <h1 className="vh">라이브, {g.h.n} 대 {g.a.n}</h1>
        <div className={`lv ${h ? 'hit' : ''}`}><div className="lt l"><Em t={g.h} c="l" eager /><b>{g.h.n}</b></div>
          <div className="lc"><span className="lm">{g.c}</span><strong className="ls">{g.r[0]} : {g.r[1]}</strong><p className="lp">{h ? `${(h.k ? g.a : g.h).n} 골${h.who ? `, ${h.who}` : ''}` : <Verdict g={g} />}</p></div>
          <div className="lt r"><Em t={g.a} c="r" eager /><b>{g.a.n}</b></div></div>
        <Axis e={g.e} w={pos(g)} />
        <div className="ab"><p><Lem l={g.l} />{LEAGUES[g.l]}</p><button type="button" className="btn" aria-expanded={more} aria-controls="ld" onClick={() => setMore(!more)}>{more ? '닫기' : '기록과 라인업'}</button></div>
      </section>
      <div id="page">
        <section className="b ld" id="ld" hidden={!more}>{more && <><Facts h={g.h} a={g.a} e={g.e} s={g.st} />
          <div id="lu">{X === undefined ? <><h2>라인업</h2><p className="sub">불러오는 중입니다.</p></> : X === 'x' ? <><h2>라인업</h2><p>라인업을 불러오지 못했습니다. <button type="button" className="more" onClick={() => setLu((x) => { const y = { ...x }; delete y[g.id]; return y })}>다시 시도</button></p></> : <Lineup h={g.h} a={g.a} l={X} />}</div></>}</section>
        {goals.length > 0 && <section className="gs" aria-label="방금 들어간 골"><h2>방금 들어간 골</h2><div className="gl">{goals.map((x, i) => { const t = x.e[3] ? x.m.a : x.m.h; return <button key={`${x.m.id}-${i}`} type="button" className="gc" style={v({ '--a': tint(t) })} onClick={() => choose(x.m.id)}><Em t={t} /><span><b>{t.n} {x.r[0]} : {x.r[1]}</b><small>{mn(x.e[1], x.e[2])} {scorer(x.e)}</small></span></button> })}</div></section>}
        <section className="b bsx"><div className="lhd"><h2>{on ? `${on}경기 진행 중` : '방금 끝난 경기'}</h2><div className="seg" role="group" aria-label="줄 세우기"><button type="button" aria-pressed={sort === 'act'} onClick={() => setSort('act')}>방금 움직인 순</button><button type="button" aria-pressed={sort === 'time'} onClick={() => setSort('time')}>시작한 순</button></div></div>
          {set.length > 1 && <div className="chips" role="group" aria-label="리그 고르기"><button type="button" aria-pressed={lg === 'ALL'} onClick={() => setLg('ALL')}>전체</button>{set.map((l) => <button key={l} type="button" aria-pressed={lg === l} onClick={() => setLg(l)}><Lem l={l} />{LEAGUES[l]}</button>)}</div>}
          <div className="bds" ref={box} onPointerEnter={(e) => e.pointerType === 'mouse' && hold(true)} onPointerLeave={() => hold(false)}>
            {shown.map((m) => { const x = hit[m.id], q = m.e[m.e.length - 1]; return (
              <button key={m.id} type="button" data-b={m.id} className={`bd ${m.s} ${x ? 'hit' : ''}`} aria-pressed={m.id === g.id} onClick={() => choose(m.id)} style={v({ '--a': tint(m.h), '--b': tint(m.a), '--s': (x ? (x.k ? 0 : 118) : edge(m.st[0])) + '%' })}>
                <span className="bm">{m.c}</span><span className="bt l"><b>{m.h.n}</b><Red g={m} k={0} /><Em t={m.h} /></span><strong className="bs">{m.r[0]} : {m.r[1]}</strong><span className="bt r"><Em t={m.a} /><Red g={m} k={1} /><b>{m.a.n}</b></span>
                <span className="bl">{q ? <><i className={`k ${q[0]}`} />{mn(q[1], q[2])} {EV[q[0]]}{q[4] && `, ${q[4]}`}</> : '아직 조용합니다'}</span><span className="bp" style={v({ '--w': pos(m) + '%' })} />
              </button>) })}
          </div>
          {err && <p className="sub" role="status" style={{ marginTop: 18 }}>연결이 끊겨 마지막으로 받은 내용을 보여 드리고 있습니다. 저절로 다시 불러옵니다.</p>}
        </section><section className="b" />
      </div></div>
  )
}
