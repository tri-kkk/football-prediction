// lib/coachChat/stats.ts
// AI 코치 성적·습관 계산 (순수 함수 — DB·LLM 없음, 테스트 대상).
// LLM 은 여기서 나온 숫자만 인용한다.

export type BetState = 'open' | 'won' | 'lost' | 'void';

export interface StatRow {
  kind: 'single' | 'slip';
  status: BetState;
  stake: number;
  payout: number | null;
  clv: number | null;
  odds: number;
  league: string | null;
  grade: string | null;
  label: string;          // "아스널 vs 첼시 · 아스널 승" / "조합 3폴더"
  createdAt: string;
  settledAt: string | null;
}

export type Period = 'today' | 'week' | 'month' | 'all';
export type GroupBy = 'league' | 'odds_band' | 'grade';

/** 표본이 이보다 작으면 ROI·적중률은 운의 영향이 커서 CLV·습관 위주로 코칭한다. */
export const MIN_SAMPLE = 30;

const KST_OFFSET_MS = 9 * 3600_000;

/** KST 기준 오늘 0시(UTC Date) */
export function kstDayStart(now: Date): Date {
  const kst = new Date(now.getTime() + KST_OFFSET_MS);
  kst.setUTCHours(0, 0, 0, 0);
  return new Date(kst.getTime() - KST_OFFSET_MS);
}

export function periodStart(period: Period, now: Date): Date | null {
  switch (period) {
    case 'today': return kstDayStart(now);
    case 'week': return new Date(now.getTime() - 7 * 86400_000);
    case 'month': return new Date(now.getTime() - 30 * 86400_000);
    default: return null;
  }
}

export const oddsBand = (o: number) => (o < 1.5 ? '~1.5' : o < 2.0 ? '1.5–2.0' : o < 3.0 ? '2.0–3.0' : '3.0+');

const isSettled = (r: StatRow) => r.status === 'won' || r.status === 'lost';
const profitOf = (r: StatRow) => (r.payout ?? 0) - r.stake;
const round = (v: number, d = 4) => Math.round(v * 10 ** d) / 10 ** d;

function block(rows: StatRow[]) {
  const settled = rows.filter(isSettled);
  const won = settled.filter((r) => r.status === 'won').length;
  const staked = settled.reduce((s, r) => s + r.stake, 0);
  const returned = settled.reduce((s, r) => s + (r.payout ?? 0), 0);
  const clvs = rows.map((r) => r.clv).filter((v): v is number => v != null);
  return {
    settled: settled.length,
    hitRate: settled.length ? round(won / settled.length) : null,
    profit: Math.round(returned - staked),
    roi: staked ? round((returned - staked) / staked) : null,
    avgClv: clvs.length ? round(clvs.reduce((s, v) => s + v, 0) / clvs.length) : null,
    clvSample: clvs.length,
    avgOdds: settled.length ? round(settled.reduce((s, r) => s + r.odds, 0) / settled.length, 2) : null,
  };
}

/** 정산된 기록을 최신순으로 봤을 때의 연속 기록 */
export function streaks(rows: StatRow[]) {
  const settled = rows
    .filter(isSettled)
    .sort((a, b) => (b.settledAt ?? b.createdAt).localeCompare(a.settledAt ?? a.createdAt));
  let losing = 0;
  let winning = 0;
  for (const r of settled) {
    if (r.status === 'lost' && winning === 0) losing++;
    else if (r.status === 'won' && losing === 0) winning++;
    else break;
  }
  return { losingStreak: losing, winningStreak: winning };
}

export function summarize(rows: StatRow[], opts: { period: Period; groupBy?: GroupBy; now: Date }) {
  const start = periodStart(opts.period, opts.now);
  const inPeriod = start
    ? rows.filter((r) => new Date(isSettled(r) ? r.settledAt ?? r.createdAt : r.createdAt) >= start)
    : rows;

  const open = inPeriod.filter((r) => r.status === 'open');
  const base = block(inPeriod);
  const sampleEnough = base.settled >= MIN_SAMPLE;

  let breakdown: Array<{ key: string } & ReturnType<typeof block>> | undefined;
  if (opts.groupBy && sampleEnough) {
    const keyOf = (r: StatRow): string | null =>
      opts.groupBy === 'odds_band' ? oddsBand(r.odds)
        : r.kind === 'slip' ? '조합'
        : opts.groupBy === 'league' ? r.league : r.grade;
    const groups = new Map<string, StatRow[]>();
    for (const r of inPeriod) {
      const k = keyOf(r);
      if (!k) continue;
      groups.set(k, [...(groups.get(k) ?? []), r]);
    }
    breakdown = [...groups.entries()]
      .map(([key, list]) => ({ key, ...block(list) }))
      .filter((g) => g.settled > 0)
      .sort((a, b) => (b.roi ?? -Infinity) - (a.roi ?? -Infinity));
  }

  const recent = rows
    .filter(isSettled)
    .sort((a, b) => (b.settledAt ?? '').localeCompare(a.settledAt ?? ''))
    .slice(0, 5)
    .map((r) => ({ label: r.label, result: r.status === 'won' ? '적중' : '실패', odds: r.odds, stake: r.stake, profit: profitOf(r) }));

  return {
    period: opts.period,
    ...base,
    open: { count: open.length, stake: open.reduce((s, r) => s + r.stake, 0) },
    sampleEnough,
    minSample: MIN_SAMPLE,
    ...streaks(rows),
    breakdown,
    breakdownSkippedReason: opts.groupBy && !sampleEnough ? `정산 ${base.settled}건 < ${MIN_SAMPLE}건이라 세부 분해는 의미가 약함` : undefined,
    recent,
  };
}

/** 오늘(KST) 정산 손익·오늘 건 스테이크 */
export function todayFigures(rows: StatRow[], now: Date) {
  const start = kstDayStart(now);
  const settledToday = rows.filter((r) => isSettled(r) && r.settledAt && new Date(r.settledAt) >= start);
  const placedToday = rows.filter((r) => new Date(r.createdAt) >= start);
  return {
    pnl: Math.round(settledToday.reduce((s, r) => s + profitOf(r), 0)),
    staked: placedToday.reduce((s, r) => s + r.stake, 0),
    count: placedToday.length,
  };
}

/** 최근 정산 10건 평균 스테이크(연패 후 증액 판단 기준) */
export function recentAvgStake(rows: StatRow[]): number | null {
  const last = rows
    .filter(isSettled)
    .sort((a, b) => (b.settledAt ?? '').localeCompare(a.settledAt ?? ''))
    .slice(0, 10);
  return last.length ? last.reduce((s, r) => s + r.stake, 0) / last.length : null;
}

export interface StakeContext {
  stake: number;
  unitStake: number;
  bankroll: number | null;
  dailyLossLimit: number | null;
  losingStreak: number;
  recentAvgStake: number | null;
  todayPnl: number;
}

/** 과다 스테이크·연패 후 증액·손실 한도 경고. 증액을 권하는 문구는 만들지 않는다. */
export function stakeWarnings(c: StakeContext): string[] {
  const w: string[] = [];
  const x = c.stake / c.unitStake;
  if (x > 3) w.push(`설정한 단위(${c.unitStake.toLocaleString()}원)의 ${x.toFixed(1)}배예요.`);
  if (c.bankroll && c.stake > c.bankroll * 0.05) {
    w.push(`뱅크롤의 ${((c.stake / c.bankroll) * 100).toFixed(1)}%를 한 번에 거는 금액이에요.`);
  }
  if (c.losingStreak >= 3 && c.recentAvgStake && c.stake > c.recentAvgStake * 1.2) {
    w.push(`${c.losingStreak}연패 뒤 최근 정산 10건 평균(${Math.round(c.recentAvgStake).toLocaleString()}원)보다 큰 금액이에요. 추격 베팅이 아닌지 확인해 보세요.`);
  }
  if (c.dailyLossLimit && -c.todayPnl >= c.dailyLossLimit) {
    w.push(`오늘 손실(${(-c.todayPnl).toLocaleString()}원)이 정해 둔 일 한도에 닿았어요.`);
  }
  return w;
}
