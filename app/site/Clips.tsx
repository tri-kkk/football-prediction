'use client'
// 하이라이트 목록과 재생. 스코어는 눌러야 보이고, 영상 주소는 권한을 확인한 뒤에 받는다
import { useEffect, useState } from 'react'
import { Link } from '@/i18n/navigation'
import type { Clip } from '@/lib/site/data'
import { tint, type Match } from './core'
import { ClipCard } from './parts'
import { Em } from './ui'

const Tri = () => <svg className="tri" viewBox="0 0 24 28" aria-hidden="true"><path d="M1 1l22 13L1 27z" /></svg>
export type Card_ = Omit<Clip, 'embed'>
export function ClipList({ list }: { list: Card_[] }) {
  const [sc, set] = useState(false), [n, setN] = useState(24)
  return <><div className="sr"><p className="sub">{list.length}경기</p><button type="button" className="scb" role="switch" aria-checked={sc} onClick={() => set(!sc)}><i />스코어 보기</button></div>
    <div className="hg">{list.slice(0, n).map((c) => <ClipCard key={c.id} c={c as Clip} score={sc} />)}</div>{list.length > n && <button type="button" className="btn k" style={{ marginTop: 48 }} onClick={() => setN(n + 24)}>더 보기</button>}</>
}
export function Score({ r }: { r: [number, number] }) {
  const [on, set] = useState(false)
  return <div className="cs2">{on ? <strong role="status">{r[0]} : {r[1]}</strong> : <button type="button" className="btn k" onClick={() => set(true)}>스코어 보기</button>}</div>
}
type S = { state: 'ok' | 'login' | 'limit'; tier: 'guest' | 'free' | 'premium'; left: number | null; seen?: boolean; src?: string[] }
/** m 은 경기 정보가 있을 때만 온다 */
export function Player({ id, m }: { id: string; m?: Match }) {
  const [s, set] = useState<S | null>(null), [err, setErr] = useState(false), [k, setK] = useState(0), url = `/api/site/clip/${encodeURIComponent(id)}`
  useEffect(() => { fetch(url).then((r) => (r.ok ? r.json() : Promise.reject())).then(set).catch(() => setErr(true)) }, [url])
  const play = () => { setErr(false); fetch(url, { method: 'POST' }).then((r) => (r.ok ? r.json() : Promise.reject())).then(set).catch(() => setErr(true)) }
  const lock = err ? ['영상을 불러오지 못했습니다', '잠시 뒤 다시 시도해 주세요.'] : s?.state === 'login' ? ['로그인하면 볼 수 있습니다', '무료회원은 하루 세 편, 프리미엄은 모두 볼 수 있습니다.'] : s?.state === 'limit' ? ['오늘 세 편을 다 보셨습니다', '자정이 지나면 다시 세 편이 열립니다. 이미 본 영상은 오늘도 다시 볼 수 있습니다.'] : null, src = s?.src
  return (
    <><div className={`pl ${lock ? 'lk' : ''}`} style={{ '--a': m ? tint(m.h) : undefined } as React.CSSProperties}>
      {src?.length ? <iframe key={k} src={src[k]} title="하이라이트 영상" allow="autoplay; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        : <>{m && <div className="cr"><Em t={m.h} c="l" eager /><Em t={m.a} c="r" eager /></div>}
          {lock ? <div className="lo"><h2>{lock[0]}</h2><p>{lock[1]}</p>{err ? <button type="button" className="btn" onClick={play}>다시 시도</button> : <Link className="btn" href={s!.state === 'login' ? `/login?callbackUrl=${encodeURIComponent(`/highlights/${encodeURIComponent(id)}`)}` : '/premium/pricing'}>{s!.state === 'login' ? '로그인하고 보기' : '프리미엄으로 모두 보기'}</Link>}</div> : <button type="button" onClick={play} disabled={!s} aria-label="재생"><Tri /></button>}</>}</div>
      <div className="plb">{src && src.length > 1 && src.map((_, i) => <button key={i} type="button" aria-pressed={i === k} onClick={() => setK(i)}>영상 {i + 1}</button>)}{s?.tier === 'free' && s.left != null && s.state === 'ok' && <p>{s.seen && !src ? '이미 본 영상이라 횟수가 줄지 않습니다.' : s.left ? `오늘 ${s.left}편 더 볼 수 있습니다.` : '오늘 볼 수 있는 세 편을 모두 골랐습니다.'}</p>}</div></>
  )
}
