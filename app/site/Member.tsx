'use client'
// 로그인, 가입, 약관 동의, 가입 완료, 요금, 내 계정
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { signIn, signOut, useSession } from 'next-auth/react'
import { Link } from '@/i18n/navigation'
import { track } from '@/lib/analytics'
import { GREY, MINT, PLAY, when } from './core'
import { TelegramBox } from './Telegram'
import { Page } from './ui'

export const SUBS = 'https://play.google.com/store/account/subscriptions?package=com.trendsoccer.app'
const play = (m: string) => `${PLAY}&referrer=${encodeURIComponent(`utm_source=web&utm_medium=${m}`)}`
const won = (n: number) => n.toLocaleString('ko-KR') + '원', stamp = (t: string) => { const w = when(t); return `${w.m}월 ${w.d}일 ${w.h}` }, ymd = (t: string) => { const d = new Date(+new Date(t) + 324e5); return `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일` }
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1e3)), p = (n: number) => String(n).padStart(2, '0'); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` }
/** 로그인 뒤 돌아갈 곳. 우리 사이트 안이거나 .trendsoccer.com 일 때만 쓴다 */
export const back = () => {
  const q = new URLSearchParams(location.search), r = q.get('returnTo'), n = q.get('callbackUrl') || q.get('next')
  if (r && /^https?:\/\/([a-z0-9-]+\.)*trendsoccer\.com(\/|$)/i.test(r)) return { url: r, qs: `?returnTo=${encodeURIComponent(r)}` }
  if (n && /^\/(?![/\\])/.test(n)) return { url: n, qs: `?next=${encodeURIComponent(n)}` }
  return { url: '/', qs: '' }
}
type U = { termsAgreed?: boolean; tier?: string; trialUsed?: boolean; premiumExpiresAt?: string | null; email?: string }
const useUser = () => { const { data, status } = useSession(); return { u: data?.user as U | undefined, status } }

function Social({ join }: { join?: boolean }) {
  const [on, set] = useState(''), [err, setErr] = useState(false)
  const go = async (p: 'google' | 'naver') => { set(p); setErr(false); track.signupStarted(p); try { await signIn(p, { callbackUrl: `/auth/terms${back().qs}` }) } catch { set(''); setErr(true) } }
  const w = join ? '시작하기' : '로그인'
  return <><div className="so"><button type="button" className="btn gg" disabled={!!on} onClick={() => go('google')}>{on === 'google' ? '구글로 이동하는 중' : `구글로 ${w}`}</button><button type="button" className="btn nv" disabled={!!on} onClick={() => go('naver')}>{on === 'naver' ? '네이버로 이동하는 중' : `네이버로 ${w}`}</button></div>{err && <p role="alert">연결하지 못했습니다. 다시 눌러 주세요.</p>}</>
}
/** 이미 로그인한 사람은 있던 곳으로 보낸다 */
const useLeave = () => { const { u, status } = useUser(); useEffect(() => { if (status === 'authenticated' && u) { const b = back(); location.replace(u.termsAgreed ? b.url : `/auth/terms${b.qs}`) } }, [status, u]) }
type Skin = { ground: { a: string; b: string; s?: number }; duo?: ReactNode; children?: ReactNode }

export function Login({ ground, duo }: Skin) {
  useLeave()
  const [q, set] = useState<{ days?: number; err?: boolean }>({})
  useEffect(() => { const p = new URLSearchParams(location.search), d = parseInt(p.get('days') || ''); if (p.get('error') === 'cooldown' && d > 0) set({ days: d }); else if (p.get('error')) set({ err: true }); const r = p.get('ref'); if (r) try { sessionStorage.setItem('referral_code', r.toUpperCase()) } catch { /* 저장이 막힌 브라우저 */ } }, [])
  return (
    <Page kind="gate" ground={ground} stage={<div className="gt"><div><h1 className="t">로그인</h1>{duo}</div><div className="act">{q.days ? <><b className="big">{q.days}일 뒤에 다시 가입할 수 있습니다</b><p>탈퇴하면 7일 동안 같은 계정으로 가입할 수 없습니다. 그때까지는 비회원으로 볼 수 있습니다.</p><Link className="btn gg" href="/">경기 보러 가기</Link></> : <><p role={q.err ? 'alert' : undefined}>{q.err ? '로그인하지 못했습니다. 다시 시도해 주세요.' : '가입할 때 쓴 계정을 골라 주세요.'}</p><Social /><p className="al">처음이신가요? <Link href="/signup">48시간 무료로 시작하기</Link></p></>}</div></div>}>
      <section className="b"><div className="head"><h2>로그인하지 않아도 볼 수 있습니다</h2><Link className="more" href="/matches">경기 보기</Link></div><p className="sub">경기 일정과 결과, 순위, 뉴스는 누구에게나 열려 있습니다.</p></section><section className="b" />
    </Page>)
}
export function Signup({ ground, duo, children }: Skin) {
  useLeave()
  return (
    <Page kind="gate" ground={ground} stage={<div className="gt"><div><h1 className="t">48시간,<br />모두 열립니다</h1>{duo}</div><div className="act"><p>결제 정보는 받지 않습니다. 계정만 고르면 됩니다.</p><Social join /><p className="al">이미 회원이신가요? <Link href="/login">로그인</Link></p></div></div>}>
      <section className="b two"><div><h2>가입하면 바로</h2><p className="sub">48시간 동안 프리미엄과 똑같이 봅니다.</p></div><ul className="ben in">{[['오늘의 프리미엄 픽', '매일 오후 6시, 고른 쪽과 확률과 이유까지'], ['AI 경기 분석', '경기 24시간 전부터'], ['야구 조합 분석', 'KBO, MLB, NPB 횟수 제한 없음'], ['광고 없음', '모든 화면']].map((x) => <li key={x[0]}><h3>{x[0]}</h3><p>{x[1]}</p></li>)}</ul></section>
      <section className="b two"><div><h2>48시간이 지나면</h2></div><p className="lead sm">무료회원으로 바뀝니다. 결제되는 것은 없습니다. 경기 일정과 결과, 순위, 리포트는 계속 볼 수 있고 AI 분석은 경기 2시간 전에 열립니다. 전에 체험을 쓴 계정은 바로 무료회원으로 시작합니다.</p></section>
      {children}<section className="b" />
    </Page>)
}
export function Agree() {
  const { u, status } = useUser(), [c, set] = useState([false, false, false]), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { if (status === 'unauthenticated') location.replace(`/login${back().qs}`); else if (status === 'authenticated' && u?.termsAgreed) location.replace(back().url) }, [status, u?.termsAgreed])
  const wait = status !== 'authenticated' || !!u?.termsAgreed
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return
    if (!c[0] || !c[1]) return setErr('이용약관과 개인정보처리방침에 동의해야 가입할 수 있습니다.')
    setBusy(true); setErr('')
    try { const r = await fetch('/api/auth/agree-terms', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u!.email, termsAgreed: true, privacyAgreed: true, marketingAgreed: c[2] }) }); if (!r.ok) throw 0; location.replace(`/signup-complete${back().qs}`) } catch { setErr('처리하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'); setBusy(false) }
  }
  const row = (i: number, t: string, url: string, must: boolean) => <li><label><input type="checkbox" checked={c[i]} onChange={() => { set(c.map((v, k) => (k === i ? !v : v))); setErr('') }} /><span>{t}<small>{must ? '필수' : '선택'}</small></span></label>{url && <a href={url} target="_blank">내용 보기</a>}</li>
  return (
    <Page kind="inner" ground={{ a: MINT, b: GREY, s: 62 }} stage={<h1 className="t">약관 동의</h1>}>
      <section className="b two"><div><h2>마지막 단계입니다</h2><p className="sub">처음 가입하는 계정은 동의하면 48시간이 바로 시작됩니다.</p></div>{wait ? <p className="lead sm" role="status">계정을 확인하고 있습니다.</p> : <form id="ag" onSubmit={send}><label className="all"><input type="checkbox" checked={c.every(Boolean)} onChange={(e) => { set([0, 1, 2].map(() => e.target.checked)); setErr('') }} /><span>모두 동의합니다</span></label><ul className="ags">{row(0, '이용약관', '/terms', true)}{row(1, '개인정보처리방침', '/privacy', true)}{row(2, '마케팅 정보 받기', '', false)}</ul><p className="err" role="alert">{err}</p><button className="btn k w" disabled={busy}>{busy ? '처리하는 중' : '동의하고 시작하기'}</button></form>}</section><section className="b" />
    </Page>)
}
const useNow = (on: boolean) => { const [n, set] = useState(() => 0); useEffect(() => { set(Date.now()); if (!on) return; const i = setInterval(() => set(Date.now()), 1000); return () => clearInterval(i) }, [on]); return n }

export function Welcome({ children }: { children: ReactNode }) {
  const { u, status } = useUser(), end = u?.premiumExpiresAt, ok = status === 'authenticated' && !!u?.termsAgreed, trial = ok && !!end && u?.tier === 'premium', now = useNow(trial), [b, setB] = useState('/')
  useEffect(() => { setB(back().url); if (status === 'unauthenticated') location.replace('/login') }, [status])
  return (
    <Page kind="gate" ground={trial ? { a: MINT, b: GREY, s: 100 } : { a: GREY, b: GREY }} stage={<div className="tm"><h1>{!ok ? '가입을 마무리하고 있습니다' : trial ? '48시간이 시작됐습니다' : '다시 오셨네요'}</h1><b className={trial ? '' : 'ko'} role={trial ? 'timer' : undefined} aria-live="off">{!ok ? '' : trial ? (now ? clock(+new Date(end!) - now) : '48:00:00') : '무료회원'}</b><p>{!ok ? '' : trial ? `${stamp(end!)}까지 모두 열려 있습니다.` : '전에 프리미엄을 쓴 적이 있어 무료회원으로 시작합니다.'}</p>{ok && b !== '/' && <a className="btn" href={b}>보던 화면으로 돌아가기</a>}</div>}>
      {children}
      {ok && <section className="b two"><div><h2>{trial ? '이어서 보려면' : '프리미엄으로 보려면'}</h2></div><div><p className="lead sm">{trial ? '구독은 결제한 날부터 시작하니 체험이 끝날 때 결제해도 됩니다. 결제하지 않으면 무료회원으로 바뀌고, 빠져나가는 돈은 없습니다.' : '앱에서 결제하면 바로 열립니다.'}</p><Link className="btn k" href="/premium/pricing">요금 보기</Link></div></section>}<section className="b" />
    </Page>)
}
const PLAN = { 1: ['1개월', 4900], 3: ['3개월', 9900] } as const
export function Pricing() {
  const { u, status } = useUser(), [p, set] = useState<1 | 3>(3), guest = status !== 'authenticated', prem = u?.tier === 'premium', [n, w] = PLAN[p]
  return (
    <Page kind="gate" ground={p === 3 ? { a: GREY, b: MINT, s: 38 } : { a: MINT, b: GREY, s: 62 }} stage={<><h1 className="vh">프리미엄 요금</h1><div className="buy2" role="radiogroup" aria-label="결제 주기">{([1, 3] as const).map((k) => <label key={k}><input type="radio" name="pl" value={k} checked={p === k} onChange={() => set(k)} /><span>{PLAN[k][0]}</span><b>{won(PLAN[k][1])}</b><em>{k === 3 ? '월 3,300원꼴' : '월 4,900원'}</em></label>)}</div></>}>
      <section className="b two"><div><h2>결제는 앱에서 합니다</h2><p className="sub">지금은 안드로이드 앱에서 결제할 수 있습니다.</p></div><div className="ap"><ol>{['구글플레이에서 트렌드사커 앱을 설치합니다', `웹과 같은 계정으로 ${guest ? '가입' : '로그인'}합니다`, `앱에서 ${n} ${won(w)}을 결제합니다`].map((x, i) => <li key={i}><b>{i + 1}</b>{x}</li>)}</ol><a className="qr" href={play('pricing_qr')} aria-label="구글플레이에서 트렌드사커 앱 받기">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/qr-google-play.svg" alt="" width={180} height={180} /></a><a className="btn k w" href={play('pricing')}>구글플레이에서 앱 받기</a><p className="sub">결제하면 웹에서도 바로 열립니다.{prem ? ' 이미 구독 중이라면 다시 결제하지 않아도 됩니다.' : ''}</p></div></section>
      {guest && <section className="b"><div className="free"><div><h2>가입하면 48시간은 무료입니다</h2><p>결제 정보 없이 구글이나 네이버 계정으로 시작합니다. 48시간 동안 프리미엄을 모두 써 볼 수 있습니다.</p></div><Link className="btn k" href="/signup">무료로 시작하기</Link></div></section>}
      <section className="b"><h2 style={{ marginBottom: 32 }}>무료와 프리미엄</h2><div className="scr"><table className="cp"><thead><tr><th /><th>무료</th><th>프리미엄</th></tr></thead><tbody>{[['경기 일정, 결과, 순위, 팀 지수', '볼 수 있음', '볼 수 있음'], ['기본 분석 리포트', '볼 수 있음', '볼 수 있음'], ['경기별 AI 분석', '경기 2시간 전', '경기 24시간 전'], ['오늘의 프리미엄 픽', '경기가 끝난 뒤', '매일 오후 6시'], ['하이라이트', '하루 세 편', '모두'], ['텔레그램 알림', '-', '받을 수 있음'], ['야구 KBO, MLB, NPB 조합 분석', '-', '횟수 제한 없음'], ['광고', '있음', '없음']].map((x) => <tr key={x[0]}><th>{x[0]}</th><td>{x[1]}</td><td><b>{x[2]}</b></td></tr>)}</tbody></table></div></section>
      <section className="b two"><div><h2>알아 두세요</h2></div><ul className="ben in">{[['자동 갱신', `${n}마다 같은 금액으로 이어집니다`], ['해지', '구글플레이 구독 메뉴에서 언제든. 결제한 기간이 끝날 때까지는 계속 볼 수 있습니다'], ['환불', '구글플레이 환불 절차를 따릅니다'], ['적중률', '지난 성적이며 앞으로의 결과를 보장하지 않습니다']].map((x) => <li key={x[0]}><h3>{x[0]}</h3><p>{x[1]}</p></li>)}</ul></section><section className="b" />
    </Page>)
}
type Me = { tier: string; kind: 'free' | 'ended' | 'pass' | 'trial'; email: string; start: string | null; end: string | null; months?: number; price?: number; pay?: 'play' | 'apple' | 'web'; stop?: boolean }
const KV = ({ L }: { L: (readonly [string, ReactNode])[] }) => <dl className="kv">{L.map((x) => <div key={x[0]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl>
const HOW = { play: '구글플레이', apple: '앱스토어', web: '웹 카드' }
export function Account() {
  const { status } = useUser(), [d, set] = useState<Me | null>(null), [err, setErr] = useState(false), dlg = useRef<HTMLDialogElement>(null), [word, setWord] = useState(''), [bye, setBye] = useState('')
  const load = useCallback(() => { setErr(false); fetch('/api/site/me').then((r) => (r.ok ? r.json() : Promise.reject())).then(set).catch(() => setErr(true)) }, [])
  useEffect(() => { if (status === 'unauthenticated') location.replace('/login?callbackUrl=/account'); else if (status === 'authenticated') load() }, [status, load])
  const k = d?.kind, live = k === 'trial' || k === 'pass', auto = k === 'pass' && d!.pay !== 'web' && !d!.stop, now = useNow(k === 'trial'), hrs = d?.end ? (+new Date(d.end) - (now || Date.now())) / 36e5 : 0, short = k === 'trial' && hrs <= 48, days = Math.max(0, Math.ceil(hrs / 24)), manage = d?.pay === 'play' ? SUBS : 'https://apps.apple.com/account/subscriptions'
  const quit = async () => { setBye('busy'); const r = await fetch('/api/user/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => null); if (r?.ok) await signOut({ callbackUrl: '/' }); else setBye('err') }
  const span = d?.start && d.end ? ((+new Date(d.end) - Date.now()) / (+new Date(d.end) - +new Date(d.start))) * 100 : 50
  return (
    <Page kind="gate" ground={live ? { a: MINT, b: GREY, s: Math.max(6, Math.min(100, span)) } : { a: GREY, b: GREY }} stage={<div className="tm">{!d ? <><h1>{err ? '불러오지 못했습니다' : '내 계정'}</h1><b className="ko" /><p role="status">{err ? '잠시 뒤 다시 시도해 주세요.' : '확인하고 있습니다.'}</p>{err && <button type="button" className="btn" onClick={load}>다시 시도</button>}</>
      : <><h1>{{ trial: short ? '무료 체험 남은 시간' : '프리미엄 남은 기간', pass: auto ? '다음 결제까지' : '이용권이 끝날 때까지', free: '지금 등급', ended: '구독이 끝났습니다' }[k!]}</h1><b className={short ? '' : 'ko'} role={short ? 'timer' : undefined} aria-live="off">{short ? clock(hrs * 36e5) : live ? `${days}일` : '무료회원'}</b><p>{k === 'trial' ? `${stamp(d.end!)}까지` : k === 'pass' ? `${ymd(d.end!)}에 ${auto ? '저절로 갱신됩니다.' : '끝납니다.'}` : k === 'ended' && d.end ? `${ymd(d.end)}에 끝났습니다.` : 'AI 분석은 경기 2시간 전에 열립니다.'}</p>{auto ? <a className="btn" href={manage}>{HOW[d.pay!]}에서 구독 관리</a> : <Link className="btn" href="/premium/pricing">{live ? '이어서 보기' : k === 'ended' ? '다시 시작하기' : '프리미엄 보기'}</Link>}</>}</div>}>
      {d && <><section className="b two"><div><h2>구독</h2></div><div>{k === 'free' ? <p className="lead sm">아직 구독이 없습니다. 월 4,900원부터 시작합니다.</p> : <KV L={[['종류', k === 'trial' ? (short ? '48시간 무료 체험' : '프리미엄 이용권') : `프리미엄 ${d.months}개월`], ...(d.start ? [['시작', ymd(d.start)] as const] : []), ...(d.end ? [[auto ? '다음 결제일' : '끝', k === 'trial' ? stamp(d.end) : ymd(d.end)] as const] : []), ...(d.price ? [['결제', `${won(d.price)}, ${HOW[d.pay!]}`] as const] : []), auto ? ['해지', `${HOW[d.pay!]} 구독 메뉴에서 언제든`] : ['끝난 뒤', '무료회원, 결제되는 것 없음']]} />}</div></section>
        <section className="b two" id="tg"><TelegramBox live={live} /></section>
        {d.pay === 'web' && live && <section className="b two"><div><h2>웹에서 산 이용권</h2></div><p className="lead sm">남은 기간까지 그대로 볼 수 있고, 저절로 갱신되지 않습니다. 끝난 뒤에는 앱에서 이어서 결제하면 됩니다.</p></section>}
        <section className="b two"><div><h2>계정</h2></div><div><KV L={[['이메일', d.email]]} /><div className="ln"><button type="button" onClick={() => signOut({ callbackUrl: '/' })}>로그아웃</button><Link href="/contact">문의하기</Link><button type="button" onClick={() => { setWord(''); setBye(''); dlg.current?.showModal() }}>회원 탈퇴</button></div></div></section>
        <dialog id="bye" ref={dlg} aria-labelledby="byh"><form method="dialog" onSubmit={(e) => e.preventDefault()}><h2 id="byh">탈퇴하면 되돌릴 수 없습니다</h2><ul><li>{auto ? <>구독은 저절로 해지되지 않습니다. <a href={manage}>{HOW[d.pay!]}에서 먼저 해지</a>해 주세요.</> : live ? '남은 이용 기간이 사라집니다.' : '계정과 저장한 기록이 모두 지워집니다.'}</li><li>7일 동안 같은 계정으로 다시 가입할 수 없습니다.</li><li>다시 가입해도 무료 체험은 받을 수 없습니다.</li></ul><label htmlFor="byi">확인을 위해 <b>탈퇴</b>라고 적어 주세요</label><input id="byi" autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} />{bye === 'err' && <p className="err" role="alert">탈퇴하지 못했습니다. 잠시 뒤 다시 시도하거나 문의해 주세요.</p>}<div><button type="button" className="btn k" onClick={() => dlg.current?.close()}>그대로 두기</button><button type="button" className="btn out" disabled={word.trim() !== '탈퇴' || bye === 'busy'} onClick={quit}>{bye === 'busy' ? '처리하는 중' : '탈퇴하기'}</button></div></form></dialog></>}
      <section className="b" />
    </Page>)
}
