import { Link } from '@/i18n/navigation'
import { record, table } from '@/lib/site/data'
import Contact from './Contact'
import { GREY, LEAGUES, MINT, type Team } from './core'
import legal from './legal.json'
import { RecordLine } from './parts'
import { Em, Lem, Page, wear } from './ui'
import type { Match } from './core'
import type { ReactNode } from 'react'

export { Contact }
const Why = ({ L }: { L: string[][] }) => <ul className="why">{L.map((x) => <li key={x[0]}><b className="wd">{x[0]}</b><div><p>{x[1]}</p></div></li>)}</ul>
export async function About() {
  const Ls = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'ELC'], [R, ...T] = await Promise.all([record().catch(() => null), ...Ls.map((l) => table(l).then((x) => x.rows).catch(() => []))]), N: Team[] = []
  for (let i = 0; i < 7; i++) for (const r of T) if (r[i] && !r[i].t.x) N.push(r[i].t)
  return (
    <Page kind="gate" ground={{ a: MINT, b: GREY, s: 64 }} stage={<><div className="wall" aria-hidden="true">{[0, 1, 2].map((k) => <div key={k}>{N.filter((_, i) => i % 3 === k).slice(0, 13).map((t) => <Em key={t.id} t={t} eager />)}</div>)}</div><h1 className="t">데이터로 읽는<br />축구의 흐름</h1></>}>
      <section className="b"><p className="lead">축구 팬이 경기를 더 깊이 이해하고 즐길 수 있도록 만듭니다. 득점과 실점, 최근 흐름, 배당의 움직임을 모아 경기마다 확률로 정리합니다.</p></section>
      <section className="b"><h2 style={{ marginBottom: 34 }}>이렇게 만듭니다</h2><Why L={[['모으기', '경기 결과와 순위, 배당 변화, 상대 전적을 계속 쌓습니다.'], ['계산하기', '조건이 비슷했던 과거 경기를 찾아 승, 무, 패 확률을 냅니다.'], ['고르기', '매일 오후 6시, 조건을 통과한 경기만 픽으로 남깁니다. 없는 날은 고르지 않습니다.'], ['남기기', '맞은 픽도 빗나간 픽도 지우지 않고 그대로 공개합니다.']]} /></section>
      {R && <section className="b"><div className="head"><h2>지금까지의 성적</h2><Link className="more" href="/premium">전체 성적</Link></div><RecordLine r={R} /></section>}
      <section className="b"><div className="head"><h2>다루는 리그</h2><Link className="more" href="/stocks">순위 보기</Link></div><ul className="lgw">{['PL', 'PD', 'SA', 'BL1', 'FL1', 'CL', 'EL', 'KL1', 'J1', 'ELC', 'DED', 'PPL'].map((l) => <li key={l}><Lem l={l} /><b>{LEAGUES[l]}</b></li>)}</ul><p className="sub" style={{ marginTop: 22 }}>야구는 KBO, MLB, NPB를 시즌 중에 다룹니다.</p></section>
      <section className="b"><div className="free"><div><h2>궁금한 것이 있나요</h2><p>영업일 기준 1~2일 안에 답변드립니다.</p></div><Link className="btn k" href="/contact">문의하기</Link></div></section><section className="b" />
    </Page>)
}
export function Advertise({ m }: { m?: Match }) {
  const mk: Record<string, ReactNode> = { mid: <><i /><i /><u>광고</u><i /><i /></>, end: <><em /><i /><i /><u>광고</u></>, bar: <><i /><i /><i /><i /><u>광고</u></> }
  return (
    <Page kind="gate" ground={m ? wear(m) : { a: MINT, b: GREY }} stage={<><h1 className="t">당신의 브랜드를<br />경기의 중심에</h1>{m && <div className="slot" aria-hidden="true"><Em t={m.h} eager /><b>광고</b><Em t={m.a} eager /></div>}</>}>
      <section className="b"><p className="lead">축구 팬은 경기 전에 순위와 확률을 보고, 경기 뒤에 결과를 확인하러 다시 옵니다. 그 사이에 브랜드를 놓습니다.</p></section>
      <section className="b"><h2 style={{ marginBottom: 34 }}>광고가 나오는 자리</h2><ul className="mks">{[['mid', '경기 목록 사이', '경기를 고르는 동안 자연스럽게 지나가는 자리입니다.'], ['end', '첫 화면', '사이트를 연 사람이 가장 먼저 지나가는 화면입니다.'], ['bar', '리포트 목록', '읽을 분석을 고르는 사람이 보는 자리입니다.']].map((x) => <li key={x[0]}><div className={`mk ${x[0]}`} aria-hidden="true">{mk[x[0]]}</div><h3>{x[1]}</h3><p>{x[2]}</p></li>)}</ul><p className="sub" style={{ marginTop: 24 }}>프리미엄 회원에게는 광고가 나오지 않습니다.</p></section>
      <section className="b two"><div><h2>이렇게 진행합니다</h2></div><ol className="tl">{[['문의', '브랜드와 원하는 기간을 알려 주세요'], ['제안', '방문자 자료와 자리별 견적을 보내 드립니다'], ['집행', '소재를 확인한 뒤 게재합니다'], ['보고', '노출과 클릭 결과를 정리해 드립니다']].map((x) => <li key={x[0]} className="on2"><b>{x[0]}</b><span>{x[1]}</span></li>)}</ol></section>
      <section className="b"><div className="free"><div><h2>함께할 브랜드를 찾습니다</h2><p>스포츠, 라이프스타일, 테크 브랜드를 환영합니다.</p></div><Link className="btn k" href="/contact?topic=ad">광고 문의하기</Link></div></section><section className="b" />
    </Page>)
}
const rich = (s: string) => s.split(/(\{[^|}]+\|[^}]+\})/).map((x, i) => { const m = /^\{([^|}]+)\|([^}]+)\}$/.exec(x); return m ? <a key={i} href={m[1]}>{m[2]}</a> : x })
export function Legal({ k }: { k: 'terms' | 'privacy' }) {
  const B = (legal as unknown as Record<string, [string, string][]>)[k], T = B.filter((x) => x[0] === 'h2').map((x) => x[1]), out: ReactNode[] = []; let ul: ReactNode[] = [], n = 0
  const flush = () => { if (ul.length) { out.push(<ul key={'u' + out.length}>{ul}</ul>); ul = [] } }
  B.forEach(([t, x], i) => { if (t === 'li') return void ul.push(<li key={i}>{rich(x)}</li>); flush(); const C = t as 'h3'; out.push(t === 'h2' ? <h2 key={i} id={`s${n++}`}>{x}</h2> : <C key={i}>{rich(x)}</C>) }); flush()
  return (
    <Page kind="inner" ground={{ a: GREY, b: MINT, s: 72 }} stage={<><h1 className="t">{k === 'terms' ? '이용약관' : '개인정보처리방침'}</h1><p className="ef">2026년 12월 7일부터 적용</p></>}>
      <section className="b lgl"><aside><details open><summary>목차</summary><ol>{T.map((x, i) => <li key={i}><a href={`#s${i}`}>{x}</a></li>)}</ol></details><Link className="more" href={`/${k}?old=1`}>지난 버전 보기</Link></aside><article>{out}</article></section><section className="b" />
    </Page>)
}
