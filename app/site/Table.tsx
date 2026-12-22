import { Link } from '@/i18n/navigation'
import { indexBoard, table, upcoming } from '@/lib/site/data'
import { GREY, LEAGUES, md2, tint, when, type Team } from './core'
import { Chips, Em, Page, Title } from './ui'

const TL = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'KL1', 'J1', 'ELC', 'DED', 'PPL', 'SPL', 'SD', 'BL2', 'SB', 'FL2', 'KL2', 'TSL', 'SAL'], IL = ['PL', 'PD', 'SA', 'BL1', 'FL1', 'J1']
/** 이 순위 바로 위에 굵은 선을 긋는다: 유럽 대회, 승격, 강등처럼 자리가 갈리는 곳 */
const CUT: Record<string, number[]> = { PL: [5, 6, 18], PD: [5, 6, 7, 18], SA: [5, 6, 7, 18], BL1: [5, 6, 7, 16, 17], FL1: [4, 5, 6, 7, 16, 17], ELC: [3, 7, 22], PPL: [3, 4, 5, 6, 16, 17], SPL: [7], KL1: [7] }
/** 가을에 시작하는 리그는 두 해에 걸친다 */
const season = (l: string, s: string) => (/^(KL1|KL2)$/.test(l) ? `${s} 시즌` : l === 'J1' ? `${+s - 1}–${s.slice(2)}` : `${s}–${String(+s + 1).slice(2)}`)
export const Chg = ({ v }: { v: number }) => <span className={v >= 0 ? 'up' : 'dn'}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(1)}</span>
const T = ({ t }: { t: Team }) => <Link className="tk" href={`/stocks/${t.id}`}>{t.n}</Link>
const Spark = ({ v, up }: { v: number[]; up: boolean }) => { if (v.length < 2) return <i />; const a = Math.min(...v), b = Math.max(...v) - a || 1; return <svg className="spark" viewBox="0 0 120 32" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" vectorEffect="non-scaling-stroke" stroke={up ? 'var(--up)' : 'var(--dn)'} strokeWidth="2" points={v.map((x, i) => `${((i / (v.length - 1)) * 120).toFixed(1)},${(29 - ((x - a) / b) * 26).toFixed(1)}`).join(' ')} /></svg> }
const two = (a?: Team, b?: Team) => ({ a: a ? tint(a) : GREY, b: b ? tint(b) : GREY })
const Head = ({ a, b }: { a?: Team; b?: Team }) => <><Title>순위</Title>{a && b && <span className="duo" aria-hidden="true"><Em t={a} c="l" eager /><Em t={b} c="r" eager /></span>}</>

export default async function Table({ league = 'PL', view }: { league?: string; view?: string }) {
  const ix = view === 'index', set = ix ? IL : TL, l = set.includes(league) ? league : 'PL'
  const tabs = <nav className="tabs" aria-label="순위와 팀 지수"><Link href={`/stocks?league=${l}`} scroll={false} aria-current={ix ? undefined : 'true'}>순위</Link><Link href={`/stocks?league=${l}&view=index`} scroll={false} aria-current={ix ? 'true' : undefined}>팀 지수</Link></nav>
  const chips = <Chips on={l} set={set} all={false} href={(k) => `/stocks?league=${k}${ix ? '&view=index' : ''}`} />
  if (ix) {
    const B = await indexBoard(l), S = [...B].sort((a, b) => b.c - a.c), li = (x: (typeof B)[0]) => <li key={x.t.id}><Em t={x.t} /><b><T t={x.t} /></b><Chg v={x.c} /></li>
    return <Page kind="inner" ground={two(B[0]?.t, B[1]?.t)} stage={<Head a={B[0]?.t} b={B[1]?.t} />}><section className="b">{tabs}{chips}
      <div className="mv"><div><h2 className="day">이번 라운드에 오른 팀</h2><ul>{S.filter((x) => x.c > 0).slice(0, 5).map(li)}</ul></div><div><h2 className="day">내린 팀</h2><ul>{S.filter((x) => x.c < 0).slice(-5).reverse().map(li)}</ul></div></div>
      <h2 className="day">{LEAGUES[l]} 팀 지수</h2><ol className="ix">{B.map((x, i) => <li key={x.t.id}><span>{i + 1}</span><Em t={x.t} /><b><T t={x.t} /></b><Spark v={x.s} up={x.c >= 0} /><strong>{x.v}</strong><Chg v={x.c} /></li>)}</ol>
      <p className="sub" style={{ marginTop: 22 }}>경기 결과, 홈 이점, 득실 차를 반영한 실력 점수(Elo)입니다. 1500점이 평균이고, 강팀을 이기면 많이 오릅니다.</p></section></Page>
  }
  const [D, N] = await Promise.all([table(l), upcoming().catch(() => [])]), R = D.rows, cut = CUT[l] || []
  return <Page kind="inner" ground={two(R[0]?.t, R[1]?.t)} stage={<Head a={R[0]?.t} b={R[1]?.t} />}><section className="b">{tabs}{chips}
    {R.length ? <><div className="head"><h2>{LEAGUES[l]} {season(l, D.season)}</h2><span className="sub">{D.round}라운드까지</span></div>
      <table className="pt"><thead><tr><th>순위</th><th>팀</th><th>승점</th><th>승-무-패</th><th>득실</th><th>다음 경기</th></tr></thead><tbody>{R.map((t) => { const m = N.find((x) => x.l === l && (x.h.id === t.t.id || x.a.id === t.t.id)), home = m?.h.id === t.t.id, g = t.gf - t.ga; return <tr key={t.t.id} className={cut.includes(t.r) ? 'cut' : ''}><td>{t.r}</td><td><span className="tm"><Em t={t.t} /><T t={t.t} /></span></td><td><b>{t.p}</b></td><td>{t.w}-{t.d}-{t.l}</td><td>{g > 0 ? `+${g}` : g}</td><td>{m && <Link href={`/matches/${m.id}`}>{(home ? m.a : m.h).n} {home ? '홈' : '원정'}, {md2(m.t)} {when(m.t).h}</Link>}</td></tr> })}</tbody></table>
      <p className="sub" style={{ marginTop: 22 }}>{cut.length > 0 && '굵은 선은 유럽 대회나 승격, 강등처럼 시즌이 끝났을 때 자리가 갈리는 곳입니다. '}경기 결과로 바로 계산한 순위라 공식 순위와 순서가 잠시 다를 수 있습니다.</p></> : <p className="lead sm">이번 시즌 경기 기록이 아직 없습니다.</p>}
  </section></Page>
}
