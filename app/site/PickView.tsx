'use client'
// 프리미엄 픽과 경기별 AI 분석. 잠긴 내용은 서버가 아예 내려보내지 않는다
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from '@/i18n/navigation'
import type { Pick } from '@/lib/site/data'
import { LEAGUES, hit, josa, tint, when, type Match } from './core'
import { Em, Ground, Lem } from './ui'

type R = { tier: 'guest' | 'free' | 'premium'; kind: 'pick' | 'ai'; pick?: Pick | null; none?: boolean }
const v = (o: Record<string, string | number>) => o as CSSProperties
const stamp = (t: number | string) => { const w = when(t); return `${w.m}월 ${w.d}일 ${w.h}` }
const word = (n: number) => ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'][Math.max(1, Math.min(9, Math.round(n / 10))) - 1]

export default function PickView({ m, kind: was, pick, record, more }: { m: Match; kind: 'pick' | 'ai'; pick?: Pick; record: ReactNode; more?: ReactNode }) {
  const [d, set] = useState<R | null>(pick ? { tier: 'guest', kind: was, pick } : null), [err, setErr] = useState(false), [shown, setShown] = useState(!!pick)
  const load = useCallback(() => { setErr(false); fetch(`/api/site/pick/${m.id}`).then((r) => (r.ok ? r.json() : Promise.reject())).then(set).catch(() => setErr(true)) }, [m.id])
  useEffect(() => { if (!pick) load() }, [load, pick])
  // 화면을 만든 뒤에 픽으로 뽑힌 경기일 수 있어, 서버가 알려 준 종류를 먼저 쓴다
  const kind = d?.kind ?? was, p = d?.pick, H = m.h.n, A = m.a.n
  // 가운데에 있던 경계가 픽 쪽으로 밀려난다
  useEffect(() => { if (p) { const i = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(i) } }, [p])
  const side = p ? (p.g === 'home' ? 0 : p.g === 'away' ? 2 : 1) : 1, T = side === 2 ? A : H, s = p && shown ? (side === 2 ? 26 : side === 0 ? 74 : 50) : 50
  const at = (h: number) => +new Date(m.t) - h * 36e5
  const steps: [string, string, boolean][] = kind === 'pick' ? [['프리미엄', `${p?.gen ? stamp(p.gen) : '매일 18:00'} 픽 공개`, d?.tier === 'premium'], ['모두', '경기가 끝나면 픽과 결과 공개', !!m.r]] : [['프리미엄', `${stamp(at(24))} 열림`, d?.tier === 'premium'], ['무료회원', `${stamp(at(2))} 열림`, d?.tier === 'free'], ['비회원', `${stamp(at(1))} 열림`, d?.tier === 'guest']]
  const line = <ol className="tl">{steps.map((x) => <li key={x[0]} className={x[2] ? 'on' : ''}><b>{x[0]}</b><span>{x[1]}</span></li>)}</ol>
  const what = kind === 'pick' ? '픽' : 'AI 분석', name = (n: string) => <strong style={v({ '--k': n.length })}>{n}</strong>
  const mine = d && at(d.tier === 'premium' ? 24 : d.tier === 'free' ? 2 : 1)
  const lock = err ? ['불러오지 못했습니다', '잠시 뒤 다시 시도해 주세요.'] : !d ? [`${what}을 여는 중입니다`, ''] : d.none && !p ? ['이 경기는 분석이 없습니다', '두 팀의 기록이 아직 모자라 확률을 계산하지 않았습니다.'] : kind === 'pick' ? ['픽이 나왔습니다', '프리미엄 회원은 지금 볼 수 있습니다'] : [`${stamp(mine!)}에 열립니다`, d.tier === 'premium' ? '프리미엄은 경기 24시간 전부터 볼 수 있습니다' : '프리미엄은 경기 24시간 전부터 볼 수 있습니다']
  const cta = err ? <button type="button" className="btn" onClick={load}>다시 시도</button> : d && !(d.none && !p) && d.tier !== 'premium' ? <Link className="btn" href={d.tier === 'free' ? '/premium/pricing' : '/signup'}>{d.tier === 'free' ? '프리미엄으로 열기' : '48시간 무료로 열기'}</Link> : d ? <Link className="btn" href={`/matches/${m.id}`}>경기 정보 보기</Link> : null
  const stage = (
    <section id="stage"><h1 className="vh">{H} 대 {A} {what}</h1>
      <div className={`pk ${p ? (side === 2 ? 'aw' : 'hm') : 'lock'}`}><div className="q l"><Em t={m.h} eager />{name(H)}</div><div className="q r"><Em t={m.a} eager />{name(A)}</div>
        <div className="say"><span><Lem l={m.l} />{LEAGUES[m.l]}, {stamp(m.t)}</span>{p ? <><b>{side === 1 ? '무승부' : `${T} 승`}</b><em>{Math.round(p.f[side])}%</em>{m.r && <i>{m.r[0]} : {m.r[1]} {hit(m) ? '적중' : '빗나감'}</i>}</> : <><b aria-live="polite">{lock[0]}</b><p>{lock[1]}</p>{cta}</>}</div></div></section>)
  const wrap = (c: ReactNode) => <div className="pg open"><Ground a={tint(m.h)} b={tint(m.a)} s={s} />{stage}<div id="page">{c}{more}</div></div>

  if (!p) return wrap(<>
    <section className="b"><p className="lead">{kind === 'pick' ? '매일 오후 6시, 그날 경기 가운데 조건을 통과한 경기만 픽으로 고릅니다.' : '전력과 최근 흐름, 비슷했던 과거 경기로 승무패 확률을 계산합니다.'}</p><h2 className="day" style={{ marginTop: 56 }}>이 경기가 열리는 순서</h2>{line}</section>
    <section className="b two"><div><h2>열면 보이는 것</h2><p className="sub">잠긴 내용은 화면에 미리 싣지 않습니다.</p></div><ul className="ben in">{[['어느 쪽인지', '승, 무, 패 가운데 고른 쪽과 확률'], ['배당과 얼마나 다른지', '배당에서 계산한 확률과 나란히 비교'], ['왜 그쪽인지', '전력 차이, 선제골 승률, 비슷했던 과거 경기'], ['빗나갈 가능성', '반대 결과가 나올 확률도 함께']].map((x) => <li key={x[0]}><h3>{x[0]}</h3><p>{x[1]}</p></li>)}</ul></section>
    <section className="b"><div className="head"><h2>지금까지의 픽 성적</h2><Link className="more" href="/premium">전체 성적</Link></div>{record}</section>
    {d?.tier === 'guest' && <section className="b"><div className="free"><div><h2>가입하면 48시간은 무료입니다</h2><p>결제 정보 없이 바로 볼 수 있습니다. 이후에는 월 4,900원으로 이어 볼 수 있습니다.</p></div><Link className="btn k" href="/signup">무료로 시작하기</Link></div></section>}<section className="b" /></>)

  const sum = p.o ? p.o.reduce((x, y) => x + 1 / y, 0) : 0, mk = p.o ? p.o.map((x) => (1 / x / sum) * 100) : null, df = mk ? p.f[side] - mk[side] : 0, nm = [`${H} 승`, '무승부', `${A} 승`], me = side === 2 ? 1 : 0, yo = 1 - me, pw = p.pw[me] - p.pw[yo], miss = 100 - p.f[side]
  const Fact = ({ b, t, c }: { b: string; t: string; c: string }) => <li><b>{b}</b><div><h3>{t}</h3><p>{c}</p></div></li>
  return wrap(<>
    {m.r && <section className="b"><div className={`fin ${hit(m) ? 'w' : ''}`}><b>{m.r[0]} : {m.r[1]}</b><p>{hit(m) ? `${nm[side]}. 픽이 맞았습니다.` : `${m.r[0] === m.r[1] ? '무승부' : (m.r[0] > m.r[1] ? H : A) + ' 승'}${m.r[0] === m.r[1] ? '로' : '으로'} 끝나 픽이 빗나갔습니다.`} 경기가 끝나면 누구나 당시의 픽을 그대로 볼 수 있습니다.</p></div></section>}
    <section className="b"><p className="lead">트렌드사커 모델은 {nm[side]} 확률을 {Math.round(p.f[side])}%로 봅니다.{mk && ` ${Math.abs(df) < 3 ? '배당이 보는 확률과 거의 같습니다.' : `배당이 보는 ${Math.round(mk[side])}%보다 ${Math.round(Math.abs(df))}%포인트 ${df > 0 ? '높습니다' : '낮습니다'}.`}`}</p>
      <div className="vs"><div className="ky"><span><i />모델</span>{mk && <span><i className="k2" />배당</span>}</div>{nm.map((n, k) => <div key={n} className={k === side ? 'on' : ''}><strong>{n}</strong><div><p><u style={{ width: p.f[k] + '%' }} /><b>{Math.round(p.f[k])}%</b></p>{mk && <p><u className="k2" style={{ width: mk[k] + '%' }} /><b>{Math.round(mk[k])}%</b></p>}</div><span>{p.o?.[k].toFixed(2)}</span></div>)}</div>{p.o && <p className="sub" style={{ marginTop: 18 }}>오른쪽 숫자는 {kind === 'pick' ? '픽을 고른 때의' : '지금'} 배당입니다.</p>}</section>
    <section className="b"><h2 style={{ marginBottom: 34 }}>{side === 1 ? '왜 무승부인가' : `왜 ${T}인가`}</h2><ul className="why">
      <Fact b={`${p.pw[0]} : ${p.pw[1]}`} t="전력 점수" c={`득점과 실점, 최근 흐름으로 매긴 점수입니다. ${side === 1 ? '두 팀의 차이가 크지 않습니다.' : pw > 0 ? `${josa(T, '이', '가')} ${pw}점 앞섭니다.` : `이 항목만 보면 ${josa(T, '이', '가')} 뒤집니다.`}`} />
      {p.fg && <Fact b={`${p.fg[me][1]}%`} t="먼저 넣었을 때 이긴 비율" c={`${josa(T, '이', '가')} ${me ? '원정' : '홈'}에서 선제골을 넣은 ${p.fg[me][0]}경기 기준입니다. ${josa(me ? H : A, '은', '는')} ${me ? '홈' : '원정'}에서 ${p.fg[yo][1]}%입니다.`} />}
      {p.ps && <Fact b={`${p.ps[side]}%`} t="비슷했던 경기의 결과" c={`조건이 비슷했던 과거 ${p.ps[3].toLocaleString()}경기에서 ${side === 2 ? '원정팀이 이긴' : side === 0 ? '홈팀이 이긴' : '무승부가 나온'} 비율입니다. ${([['홈 승', 0], ['무승부', 1], ['원정 승', 2]] as const).filter((x) => x[1] !== side).map((x) => `${x[0]} ${p.ps![x[1]]}%`).join(', ')}.`} />}
    </ul></section>
    <section className="b"><div className="risk"><b>{Math.round(miss)}%</b><div><h2>빗나갈 수도 있습니다</h2><p>같은 확률의 {what} 열 개 가운데 {word(miss)} 개쯤은 틀린다는 뜻입니다. {p.ps && p.ps[1] >= 25 ? '비슷했던 경기 네 번에 한 번은 무승부였습니다. ' : ''}통계는 참고 자료이며 결과를 보장하지 않습니다.</p></div></div></section>
    {!m.r && <section className="b two"><div><h2>공개 순서</h2></div>{line}</section>}
    <section className="b" /></>)
}
