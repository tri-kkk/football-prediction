import { Link } from '@/i18n/navigation'
import { featured, resultsOn, upcoming } from '@/lib/site/data'
import AdSlot from './AdSlot'
import { GREY, LEAGUES, hit, lgSort, when } from './core'
import { Chips, Page, Rows, Title, wear } from './ui'

const Tabs = ({ on }: { on: 'next' | 'last' }) => (
  <nav className="tabs" aria-label="일정과 결과"><Link href="/matches" aria-current={on === 'next' ? 'true' : undefined}>일정</Link><Link href="/results" aria-current={on === 'last' ? 'true' : undefined}>결과</Link></nav>
)
/** 휴식기라 경기가 없어도 탭에서 빼지 않는 리그 */
const KEEP = ['PL', 'PD', 'SA', 'BL1', 'FL1']
const leagues = (L: { l: string }[]) => [...new Set(L.map((m) => m.l))].sort(lgSort)

export async function Schedule({ league = 'ALL', all }: { league?: string; all?: boolean }) {
  const A = await upcoming(), set = leagues([...A, ...KEEP.map((l) => ({ l }))]), on = set.includes(league) ? league : 'ALL', L = A.filter((m) => on === 'ALL' || m.l === on), S = all ? L : L.slice(0, 60), top = on === 'ALL' ? featured(A)[0] : L[0]
  return (
    <Page kind="inner" ground={top ? wear(top) : { a: GREY, b: GREY }} stage={<Title m={top}>경기</Title>}>
      <section className="b"><Tabs on="next" />
        <Chips on={on} set={set} href={(l) => (l === 'ALL' ? '/matches' : `/matches?league=${l}`)} />
        {S.length ? <Rows list={S} ad={<AdSlot />} /> : <div><p className="lead sm">앞으로 3주 안에 잡힌 {on === 'ALL' ? '' : `${LEAGUES[on]} `}경기가 없습니다. 휴식기일 수 있습니다.</p>{on !== 'ALL' && <Link className="btn k" style={{ marginTop: 28 }} href={`/stocks?league=${on}`}>{LEAGUES[on]} 순위 보기</Link>}</div>}
        {L.length > S.length && <Link className="btn k" style={{ marginTop: 48 }} scroll={false} href={`/matches?${on === 'ALL' ? '' : `league=${on}&`}all=1`}>{L.length - S.length}경기 더 보기</Link>}
        <p className="sub" style={{ marginTop: 22 }}>시간은 모두 한국 시간입니다. 퍼센트는 배당에서 계산한 확률입니다. 다음 일정이 아직 없는 리그는 일정이 들어오면 나타납니다.</p>
      </section>
    </Page>
  )
}

const dayKey = (n: number) => new Date(Date.now() + 324e5 - n * 864e5).toISOString().slice(0, 10)
export async function Results({ date, league = 'ALL' }: { date?: string; league?: string }) {
  const days = Array.from({ length: 7 }, (_, i) => dayKey(i)), valid = /^\d{4}-\d{2}-\d{2}$/.test(date || '') && !Number.isNaN(+new Date(date!)) && date! <= days[0]
  let day = valid ? date! : days[0], A = await resultsOn(day)
  if (!valid) for (let i = 1; !A.length && i < 7; i++) { day = days[i]; A = await resultsOn(day) }
  const set = leagues(A), on = set.includes(league) ? league : 'ALL', L = A.filter((m) => on === 'ALL' || m.l === on), g = L.filter((m) => m.g), n = g.filter(hit).length, top = [...A].sort((a, b) => lgSort(a.l, b.l))[0]
  const url = (d: string, l: string) => `/results?date=${d}${l === 'ALL' ? '' : `&league=${l}`}`, show = days.includes(day) ? days : [day, ...days]
  return (
    <Page kind="inner" ground={top ? wear(top) : { a: GREY, b: GREY }} stage={<Title m={top}>경기</Title>}>
      <section className="b"><Tabs on="last" />
        <nav className="days" aria-label="날짜 고르기">{show.map((d) => { const w = when(`${d}T03:00:00Z`); return <Link key={d} href={url(d, on)} scroll={false} aria-current={d === day ? 'true' : undefined}>{w.m}월 {w.d}일 {w.w}</Link> })}</nav>
        <Chips on={on} set={set} href={(l) => url(day, l)} />
        {g.length > 0 && <p className="lead sm">예상한 {g.length}경기 가운데 {n}경기를 맞혔습니다.</p>}
        {L.length ? <Rows list={L} ad={<AdSlot />} /> : <p className="lead sm">이날 끝난 경기가 없습니다.</p>}
        <p className="sub" style={{ marginTop: 22 }}>예상은 배당에서 가장 높았던 결과입니다. 승무패가 맞았을 때만 적중으로 셉니다.</p>
      </section>
    </Page>
  )
}
