'use client'
// 오늘의 픽 자리. 첫 화면과 픽 화면에서 같이 쓴다. 18시가 되면 새로고침하지 않아도 바뀐다
import { useEffect, useState } from 'react'
import { Link } from '@/i18n/navigation'
import type { Today as T } from '@/lib/site/data'
import { when, type Match } from './core'
import { Lem, Thumb } from './ui'

const DAY = 864e5, KST = 324e5
const six = (n: number) => Math.floor((n + KST) / DAY) * DAY - KST + 18 * 36e5
const span = (ms: number) => { const m = Math.max(1, Math.ceil(ms / 6e4)), h = Math.floor(m / 60); return `${h ? `${h}시간 ` : ''}${m % 60 || !h ? `${m % 60}분 ` : ''}남았습니다` }

export default function Today({ first, last, home }: { first: T | null; last?: Match; home?: boolean }) {
  const [d, set] = useState(first), [now, tick] = useState(0)
  useEffect(() => {
    let off = false
    const load = () => fetch('/api/site/today').then((r) => (r.ok ? r.json() : Promise.reject())).then((x) => { if (!off) set(x) }).catch(() => {}), run = () => { if (!document.hidden) { tick(Date.now()); load() } }
    run(); const i = setInterval(run, 6e4); document.addEventListener('visibilitychange', run)
    return () => { off = true; clearInterval(i); document.removeEventListener('visibilitychange', run) }
  }, [])
  const s = d?.state ?? 'wait', before = now > 0 && now < six(now), H = home ? <Link className="more" href="/premium">픽 전체 보기</Link> : null
  if (s === 'open') return (
    <div className="tdy"><div className="head"><h2>오늘의 픽 {d!.list.length}경기</h2>{H}</div>
      <div className="rows">{d!.list.map((m) => { const w = when(m.t), on = now > 0 && +new Date(m.t) <= now; return (
        <Link key={m.id} className="row" href={`/premium/${m.id}`}><time dateTime={m.t}><span>{w.m}월 {w.d}일</span>{w.h}</time><strong className="l">{m.h.n}</strong><Thumb h={m.h} a={m.a}><Lem l={m.l} /></Thumb><strong>{m.a.n}</strong><span className="z">픽 보기<span>{on ? '경기 중' : '경기 전'}</span></span></Link>) })}</div>
      <p className="sub">어느 쪽인지는 프리미엄 회원에게 먼저 열리고, 경기가 끝나면 모두 볼 수 있습니다.{before && ' 다음 픽은 오후 6시에 나옵니다.'}</p></div>)
  const [t, p] = s === 'wait' ? ['오늘의 픽은 오후 6시에 나옵니다', before ? span(six(now) - now) : ''] : s === 'pick' ? ['지금 오늘의 픽을 고르고 있습니다', '곧 나옵니다'] : s === 'done' ? [`오늘의 픽 ${d!.n}경기가 모두 끝났습니다`, '결과는 지난 픽에 있습니다'] : ['오늘은 조건을 통과한 경기가 없습니다', '다음 픽은 내일 오후 6시에 나옵니다']
  return <div className="now tdn"><strong role="status">{t}</strong><span>{p}</span>{home ? <Link href="/premium"><b>지난 픽 보기</b></Link> : last && <Link href={`/premium/${last.id}`}><b>최근 픽, {last.h.n} 대 {last.a.n}</b></Link>}</div>
}
