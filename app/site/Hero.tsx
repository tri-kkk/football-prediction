'use client'
// 첫 화면. 경기가 세로 칸으로 늘어서고 고른 경기가 펼쳐진다
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from '@/i18n/navigation'
import { LEAGUES, lean, md2, opens, seam, tint, when, type Match } from './core'
import { Em, Lem } from './ui'

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches
const v = (o: Record<string, string | number>) => o as CSSProperties
const z = (x: number) => (0.84 + x * 0.26).toFixed(3)

function Panel({ m, on }: { m: Match; on: boolean }) {
  const w = when(m.t), s = m.p ? m.p[0] / (m.p[0] + m.p[2]) : 0.5, l = lean(m)
  return (
    <div className="pn" inert={!on}>
      <div className="q l" style={v({ '--z': z(s) })}><Em t={m.h} eager={on} /><strong style={v({ '--k': m.h.n.length })}>{m.h.n}</strong></div>
      <div className="q t"><Lem l={m.l} /><time dateTime={m.t}>{w.h}</time><span>{LEAGUES[m.l]}<br />{w.day}</span></div>
      <div className="q o"><p>{m.p ? `배당은 ${l.t}` : l.t}{m.k && <><br /><b>AI 분석 {opens(m.t)} 열림</b></>}</p><Link className="btn" href={`/matches/${m.id}`} tabIndex={on ? 0 : -1}>경기 보기</Link></div>
      <div className="q r" style={v({ '--z': z(1 - s) })}><Em t={m.a} eager={on} /><strong style={v({ '--k': m.a.n.length })}>{m.a.n}</strong></div>
    </div>
  )
}

export default function Hero({ list, top }: { list: Match[]; top: number[] }) {
  const [lg, setLg] = useState('TOP'), [i, setI] = useState(0)
  const box = useRef<HTMLDivElement>(null), tabs = useRef<HTMLDivElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  const leagues = useMemo(() => { const o = Object.keys(LEAGUES), s = new Map<string, Match>(); for (const m of list) if (!s.has(m.l)) s.set(m.l, m); return [...s.entries()].sort((a, b) => o.indexOf(a[0]) - o.indexOf(b[0])) }, [list])
  const L = useMemo(() => (lg === 'TOP' ? list.filter((m) => top.includes(m.id)) : list.filter((m) => m.l === lg)), [lg, list, top])
  const over = L.length > 10, S = over ? L.slice(0, 9) : L, m = S[Math.min(i, S.length - 1)]
  const pick = useCallback((k: number, focus = false) => {
    const n = S.length, j = (k + n) % n; setI(j)
    if (focus) box.current?.querySelectorAll<HTMLElement>('[data-i]')[j]?.focus({ preventScroll: true })
    clearTimeout(wait.current)
    if (innerWidth <= 820) wait.current = setTimeout(() => box.current?.querySelector('.sp.on')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), calm() ? 0 : 520)
  }, [S.length])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null
      if (a?.closest('.lgs,input,textarea,dialog[open]') || e.altKey || e.metaKey || e.ctrlKey || scrollY > innerHeight || !/^Arrow(Left|Right)$/.test(e.key)) return
      e.preventDefault(); pick(Math.min(i, S.length - 1) + (e.key === 'ArrowRight' ? 1 : -1), !!a?.closest('[data-i]'))
    }
    addEventListener('keydown', key); return () => removeEventListener('keydown', key)
  }, [i, pick, S.length])
  if (!m) return <h1 className="t">곧 다음 일정이 나옵니다</h1>
  // 마우스가 잠깐 머물면 그 칸이 펼쳐진다
  const hover = (k: number) => { clearTimeout(wait.current); if (k !== i) wait.current = setTimeout(() => setI(k), 130) }
  let d = ''
  return (
    <>
      <h1 className="vh">트렌드사커, 축구 경기 일정과 데이터 분석. {m.h.n} 대 {m.a.n}</h1>
      <div className="lgs" role="group" aria-label="리그 고르기" ref={tabs}>
        <button type="button" aria-pressed={lg === 'TOP'} onClick={() => { setLg('TOP'); setI(0) }}>추천 경기</button>
        {leagues.map(([l, x]) => <button key={l} type="button" aria-pressed={lg === l} onClick={(e) => { setLg(l); setI(0); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: calm() ? 'auto' : 'smooth' }) }}><Lem l={l} />{LEAGUES[l]}<span>{md2(x.t)}</span></button>)}
      </div>
      <div className="strips" key={lg} ref={box} style={v({ '--n': S.length + (over ? 1 : 0) })}>
        {S.map((x, k) => { const w = when(x.t), dk = md2(x.t), nd = dk !== d; d = dk; return (
          <div key={x.id} className={`sp ${x === m ? 'on' : ''}`} style={v({ '--a': tint(x.h), '--b': tint(x.a), '--s': seam(x) + '%', '--i': k })} onPointerMove={(e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) hover(k) }} onPointerLeave={() => clearTimeout(wait.current)}>
            <button type="button" data-i={k} aria-expanded={x === m} aria-label={`${LEAGUES[x.l]}, ${x.h.n} 대 ${x.a.n}, ${w.day} ${w.h}`} onClick={() => pick(k)}>
              {nd && <em>{dk} {w.w}</em>}<Em t={x.h} eager /><time><i>{dk} </i>{w.h}</time><Em t={x.a} eager /><b>{x.h.n} {x.a.n}</b>{lg === 'TOP' && <span className="tag"><Lem l={x.l} /></span>}
            </button>
            <Panel m={x} on={x === m} />
          </div>) })}
        {over && <Link className="sp more" style={v({ '--a': '#fff', '--i': 9 })} href={`/matches?league=${lg}`}><b>{L.length - 9}경기</b><span>더 보기</span></Link>}
      </div>
    </>
  )
}
