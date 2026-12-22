'use client'
import { useEffect, useRef, useState } from 'react'
import { SUBS } from './Member'
import { GREY, MINT } from './core'
import { Page } from './ui'

const MAIL = 'trikilab2025@gmail.com', TOPICS = ['결제와 구독', '계정', '분석 내용', '오류 신고', '광고와 제휴']
const NEED: [string, string][] = [['name', '이름을 적어 주세요.'], ['email', '답변받을 이메일을 정확히 적어 주세요.'], ['subject', '제목을 적어 주세요.'], ['message', '내용을 적어 주세요.']]
export default function Contact() {
  const [tp, setTp] = useState(''), [f, set] = useState<Record<string, string>>({ name: '', email: '', subject: '', message: '' }), [bad, setBad] = useState<string[]>([]), [err, setErr] = useState(''), [st, setSt] = useState<'' | 'busy' | 'sent'>(''), form = useRef<HTMLFormElement>(null)
  const pick = (t: string) => { setTp(t); set((v) => (!v.subject || v.subject === `${tp} 문의` ? { ...v, subject: `${t} 문의` } : v)) }
  useEffect(() => { if (new URLSearchParams(location.search).get('topic') === 'ad') { setTp(TOPICS[4]); set((v) => ({ ...v, subject: `${TOPICS[4]} 문의` })) } }, [])
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (st) return
    const B = NEED.filter(([k]) => (k === 'email' ? !/^\S+@\S+\.\S+$/.test(f.email.trim()) : !f[k].trim())); setBad(B.map((x) => x[0]))
    if (B.length) { setErr(B[0][1]); (form.current?.elements.namedItem(B[0][0]) as HTMLElement)?.focus(); return }
    setErr(''); setSt('busy')
    const r = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, subject: tp ? `[${tp}] ${f.subject}` : f.subject }) }).catch(() => null)
    if (r?.ok) setSt('sent'); else { setSt(''); setErr(`보내지 못했습니다. 잠시 뒤 다시 누르거나 ${MAIL}으로 보내 주세요.`) }
  }
  const p = (k: string) => ({ name: k, value: f[k], 'aria-invalid': bad.includes(k), onChange: (e: { target: { value: string } }) => set({ ...f, [k]: e.target.value }) })
  return (
    <Page kind="gate" ground={{ a: MINT, b: GREY, s: 58 }} stage={<div className="gt"><h1 className="t">문의하기</h1><div className="act"><p>영업일 기준 1~2일 안에 답변드립니다.</p><a className="big ml" href={`mailto:${MAIL}`}>{MAIL}</a><p>전화 070-5029-3063<br />평일 10:00–17:00</p></div></div>}>
      <section className="b two"><div><h2>무엇을 도와드릴까요</h2><p className="sub">결제나 계정 문의는 가입한 이메일로 보내 주시면 빨리 찾을 수 있습니다.</p></div>
        {st === 'sent' ? <div className="sent" role="status"><h2>문의를 받았습니다</h2><p>적어 주신 {f.email} 주소로 영업일 기준 1~2일 안에 답변드립니다.</p></div>
          : <form id="cf" ref={form} noValidate onSubmit={send}><div className="tps" role="group" aria-label="문의 종류">{TOPICS.map((t) => <button key={t} type="button" aria-pressed={t === tp} onClick={() => pick(t)}>{t}</button>)}</div><div className="fd2"><label>이름<input {...p('name')} autoComplete="name" /></label><label>이메일<input {...p('email')} type="email" autoComplete="email" inputMode="email" /></label></div><label>제목<input {...p('subject')} /></label><label>내용<textarea {...p('message')} rows={7} /></label><p className="err" role="alert">{err}</p><button className="btn k w" disabled={st === 'busy'}>{st === 'busy' ? '보내는 중' : '보내기'}</button></form>}</section>
      <section className="b two"><div><h2>먼저 확인해 보세요</h2></div><div className="faq">{([['앱에서 결제했는데 웹이 잠겨 있어요', '웹과 앱에 같은 계정으로 로그인했는지 확인해 주세요. 계정은 이메일로 구분합니다.'], ['구독을 해지하고 싶어요', <><a href={SUBS}>구글플레이 구독 메뉴</a>에서 해지합니다. 결제한 기간이 끝날 때까지는 계속 볼 수 있습니다.</>], ['탈퇴했다가 다시 가입하고 싶어요', '탈퇴하고 7일이 지나면 같은 계정으로 다시 가입할 수 있습니다.'], ['픽이 없는 날도 있나요', '있습니다. 조건을 통과한 경기가 없으면 고르지 않습니다.']] as const).map((x) => <details key={x[0]}><summary>{x[0]}</summary><p>{x[1]}</p></details>)}</div></section><section className="b" />
    </Page>)
}
