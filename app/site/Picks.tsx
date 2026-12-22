import { Link } from '@/i18n/navigation'
import { openPicks, record, upcoming } from '@/lib/site/data'
import { GREY, LEAGUES } from './core'
import { RecordLine, pct } from './parts'
import TelegramBand from './Telegram'
import { Done, Lem, Page, Plug, Rows, Title, wear } from './ui'

export default async function Picks() {
  const [P, O, U] = await Promise.all([record(), openPicks().catch(() => []), upcoming(5).catch(() => [])]), K = U.filter((m) => m.k).slice(0, 12), top = O[0] ?? P.last[0]
  return (
    <Page kind="inner" ground={top ? wear(top) : { a: GREY, b: GREY }} stage={<Title m={top}>픽</Title>}>
      <section className="b">
        {O.length ? O.map((m) => <Link key={m.id} className="now" style={{ marginBottom: O.length > 1 ? 0 : undefined }} href={`/premium/${m.id}`}><span>오늘의 픽</span><strong>{m.h.n} 대 {m.a.n}</strong><b>픽 보기</b></Link>) : P.last[0] && <Link className="now" href={`/premium/${P.last[0].id}`}><span>가장 최근 픽</span><strong>{P.last[0].h.n} 대 {P.last[0].a.n}</strong><b>픽 보기</b></Link>}
        {O.length > 1 && <div style={{ height: 'clamp(40px,5vw,72px)' }} />}
        <RecordLine r={P} />
        <div className="dots" role="img" aria-label={`최근 픽 ${P.dots.length}개 가운데 ${P.dots.filter(Boolean).length}개 적중`}>{P.dots.map((x, i) => <i key={i} className={x ? 'w' : ''} />)}</div>
        <p className="sub">최근 픽 {P.dots.length}개입니다. 채운 칸이 적중, 오른쪽이 최신입니다.</p>
        <TelegramBand />
      </section>
      <section className="b two"><div><h2>리그별 적중률</h2><p className="sub">20개 이상 나온 리그만 모았습니다.</p></div><ul className="lb">{P.lg.map(([l, n, w]) => <li key={l}><Lem l={l} /><b>{LEAGUES[l]}</b><i><u style={{ width: pct(w, n) + '%' }} /></i><strong>{pct(w, n)}%</strong><span>{n}개 중 {w}개</span></li>)}</ul></section>
      {K.length > 0 && <section className="b"><div className="head"><h2>곧 열리는 AI 분석</h2><span className="sub">{K.length}경기</span></div><Rows list={K} to="/premium" /></section>}
      <section className="b"><div className="head"><h2>지난 픽</h2></div><div className="rows">{P.last.map((m) => <Done key={m.id} m={m} day />)}</div></section>
      <section className="b" /><Plug />
    </Page>
  )
}
