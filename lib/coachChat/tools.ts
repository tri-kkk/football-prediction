// lib/coachChat/tools.ts
// AI 코치 도구. LLM 은 숫자를 만들지 않고, 이 도구들이 DB·ksmModel 에서 가져온 값만 인용한다.
// 확률은 사이트·코치 화면과 같은 단일 진실원(getMatchesWithSignals → ksmModel)을 쓴다.
import type Anthropic from '@anthropic-ai/sdk';
import { getMatchesWithSignals, getMatchSignal, type MatchSignal } from '../coachMatchService';
import { gateMatches } from '../coachGate';
import { getCoachProfile, type CoachProfile } from '../coachProfile';
import { LEAGUES } from '../ksmModel';
import { SECOND_TIER } from '../coachTier';
import { loadStatRows, memo } from './data';
import {
  summarize, streaks, todayFigures, recentAvgStake, stakeWarnings,
  type Period, type GroupBy, type StatRow,
} from './stats';

type Pick = 'HOME' | 'DRAW' | 'AWAY';
const PICKS: Pick[] = ['HOME', 'DRAW', 'AWAY'];
const pickKey = (p: Pick) => (p === 'HOME' ? 'home' : p === 'DRAW' ? 'draw' : 'away') as 'home' | 'draw' | 'away';

const MAX_MATCH_CARDS = 3;
const MAX_DRAFTS = 3;

export type ChatCard =
  | { type: 'bet_draft'; draft: { matchId: string; home: string; away: string; league: string; kickoff: string; pick: Pick; betOdds: number | null; stake: number } }
  | { type: 'match'; match: MatchSignal };

// ── 도구 정의 (Anthropic tool use) ──
export const TOOL_DEFS: Anthropic.Tool[] = [
  {
    name: 'find_matches',
    description:
      '시작 전 경기 목록과 KSM 시그널을 가져온다. 팀 이름으로 경기를 찾거나, 오늘/이번 주 볼 만한 경기를 고를 때 쓴다. ' +
      'team 없이 부르면 추천라인 있는 상위 3경기(top)는 상세(근거·시장 확률 포함)까지 오고 화면에 경기 카드로 자동 표시된다 — top 경기에 get_match_signal 을 다시 부르지 않는다. ' +
      'team 으로 못 찾으면 candidates 에 "matchId|홈 vs 원정|리그|시각" 목록이 오니 별칭(맨유=맨체스터 유나이티드 등)으로 다시 맞춰 본다.',
    input_schema: {
      type: 'object',
      properties: {
        league: { type: 'string', enum: ['ALL', ...Object.keys(LEAGUES).filter((c) => !SECOND_TIER.has(c))], description: '리그 코드. 모르면 ALL' },
        team: { type: 'string', description: '팀 이름(한글/영문 일부). 없으면 전체' },
        within_hours: { type: 'integer', description: '지금부터 몇 시간 안 경기만. 오늘=24, 이번 주=168. 기본 168' },
        limit: { type: 'integer', description: '최대 개수(기본 12, 최대 30)' },
      },
    },
  },
  {
    name: 'get_match_signal',
    description:
      '한 경기의 KSM 시그널 상세(등급·점수·추천라인·근거 문장·모델 확률·시장 확률·갭·배당)를 가져온다. ' +
      '이 도구로 조회한 경기는 사용자 화면에 경기 카드로 함께 표시된다(최대 3개). 특정 경기를 설명할 때 쓴다(find_matches 의 top 에 이미 있으면 생략).',
    input_schema: {
      type: 'object',
      properties: { match_id: { type: 'string', description: 'find_matches 결과의 matchId' } },
      required: ['match_id'],
    },
  },
  {
    name: 'draft_bet',
    description:
      '사용자가 말한 베팅을 기록 초안으로 만든다. 저장은 하지 않는다 — 사용자 화면에 확인 카드가 뜨고, 사용자가 저장을 눌러야 기록된다. ' +
      '배당을 말하지 않았으면 비워 두면 현재 배당으로, 금액을 말하지 않았으면 비워 두면 사용자의 단위 베팅으로 채운다. 경기가 애매하면 호출하지 말고 되묻는다.',
    input_schema: {
      type: 'object',
      properties: {
        match_id: { type: 'string' },
        pick: { type: 'string', enum: PICKS, description: 'HOME=홈팀 승, DRAW=무승부, AWAY=원정팀 승' },
        bet_odds: { type: 'number', description: '사용자가 말한 배당(1.01~1000). 말 안 했으면 생략' },
        stake: { type: 'number', description: '원 단위 금액(3만원=30000). 말 안 했으면 생략' },
      },
      required: ['match_id', 'pick'],
    },
  },
  {
    name: 'get_my_stats',
    description:
      '사용자 본인의 베팅 성적(적중률·손익·ROI·평균 CLV·연패/연승·최근 5건)을 가져온다. ' +
      `정산 ${30}건 이상일 때만 group_by 세부 분해가 나온다.`,
    input_schema: {
      type: 'object',
      properties: {
        period: { type: 'string', enum: ['today', 'week', 'month', 'all'], description: '기본 month' },
        group_by: { type: 'string', enum: ['league', 'odds_band', 'grade'], description: '리그별/배당구간별/시그널등급별' },
      },
    },
  },
  {
    name: 'get_bankroll',
    description: '사용자의 단위 베팅·뱅크롤·일 손실 한도 설정과 오늘 손익, 연패 상태, 관련 경고를 가져온다.',
    input_schema: { type: 'object', properties: {} },
    cache_control: { type: 'ephemeral' }, // 도구 정의 + 고정 시스템 프롬프트를 캐시
  },
];

// ── 표시용 헬퍼 ──
const kstFmt = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
});
/** '12/5(토) 04:30' */
export const kstLabel = (iso: string) => {
  const p = Object.fromEntries(kstFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const hour = p.hour === '24' ? '00' : p.hour;
  return `${p.month}/${p.day}(${p.weekday}) ${hour}:${p.minute}`;
};
const pct = (v: number | null | undefined) => (v == null ? null : Math.round(v * 1000) / 10);
const leagueName = (code: string) => LEAGUES[code]?.name ?? code;
const norm = (s: string) => s.replace(/\s+/g, '').toLowerCase();

function compact(m: MatchSignal) {
  const s = m.signal;
  return {
    matchId: m.matchId,
    league: leagueName(m.league),
    kickoffKST: kstLabel(m.kickoff),
    home: m.home,
    away: m.away,
    signal: m.locked
      ? 'LOCKED(멤버십 전용)'
      : s
        ? { grade: s.grade, score: Math.round(s.score), recommendation: s.recommendation }
        : null,
    modelPct: m.locked ? null : { home: pct(m.model.home), draw: pct(m.model.draw), away: pct(m.model.away) },
    odds: m.odds,
  };
}

/** 목록의 나머지 경기: 이름·등급·추천 쪽만 */
function brief(m: MatchSignal) {
  const s = m.signal;
  return {
    matchId: m.matchId,
    league: leagueName(m.league),
    kickoffKST: kstLabel(m.kickoff),
    home: m.home,
    away: m.away,
    grade: m.locked ? 'LOCKED' : s?.grade ?? null,
    recommendation: m.locked ? null : s?.recommendation ?? null,
  };
}

function detail(m: MatchSignal) {
  if (m.locked) return { ...compact(m), note: '비회원이라 이 경기의 시그널은 잠겨 있음. 멤버십에서 열린다고만 안내할 것.' };
  const s = m.signal;
  const gapPp = (k: 'home' | 'draw' | 'away') =>
    m.market ? Math.round((m.model[k] - m.market[k]) * 1000) / 10 : null;
  return {
    ...compact(m),
    signal: s && {
      grade: s.grade,
      score: Math.round(s.score),
      recommendation: s.recommendation,
      recommendationText: s.recommendationText,
      formType: s.formType,
      similarPatternHitPct: pct(s.histRate),
      sampleMatches: s.totalMatches,
      confidence: s.confidence,
    },
    marketPct: m.market ? { home: pct(m.market.home), draw: pct(m.market.draw), away: pct(m.market.away) } : null,
    modelMinusMarketPp: { home: gapPp('home'), draw: gapPp('draw'), away: gapPp('away') },
    started: new Date(m.kickoff).getTime() < Date.now(),
  };
}

// ── 실행기 ──
export interface ToolContext {
  userId: string;
  member: boolean;
  now?: Date;
}

export function createToolRunner(ctx: ToolContext) {
  const now = () => ctx.now ?? new Date();
  const cards: ChatCard[] = [];
  const cardMatchIds = new Set<string>();
  let drafts = 0;
  let lastListed: MatchSignal[] = []; // 팀 지정 없이 find_matches 로 본 목록(카드 보충용)

  function addMatchCard(m: MatchSignal) {
    if (m.locked || cardMatchIds.has(m.matchId) || cardMatchIds.size >= MAX_MATCH_CARDS) return;
    cardMatchIds.add(m.matchId);
    cards.push({ type: 'match', match: m });
  }

  const rows = memo<StatRow[]>(() => loadStatRows(ctx.userId));
  const profile = memo<CoachProfile>(() => getCoachProfile(ctx.userId));
  const allRaw = memo(() => getMatchesWithSignals('ALL'));
  const allGated = memo(async () => gateMatches(await allRaw(), ctx.member));

  async function findMatch(matchId: string, gated: boolean): Promise<MatchSignal | null> {
    const list = gated ? await allGated() : await allRaw();
    const hit = list.find((m) => m.matchId === String(matchId));
    if (hit) return hit;
    const one = await getMatchSignal(String(matchId)); // 목록 밖(지원 리그 외 등)
    if (!one) return null;
    return gated ? gateMatches([one], ctx.member)[0] : one;
  }

  const handlers: Record<string, (input: any) => Promise<unknown>> = {
    async find_matches(input) {
      const league = typeof input.league === 'string' ? input.league : 'ALL';
      const within = Math.min(Math.max(Number(input.within_hours) || 168, 1), 24 * 14);
      const limit = Math.min(Math.max(Number(input.limit) || 12, 1), 30);
      const t0 = now().getTime();
      const upcoming = (await allGated())
        .filter((m) => league === 'ALL' || m.league === league)
        .filter((m) => {
          const k = new Date(m.kickoff).getTime();
          return k > t0 && k <= t0 + within * 3600_000;
        })
        .sort((a, b) => a.kickoff.localeCompare(b.kickoff));

      if (input.team) {
        const t = norm(String(input.team));
        const hits = upcoming.filter((m) => {
          const h = norm(m.home), a = norm(m.away);
          return h.includes(t) || a.includes(t) || (t.length >= 2 && (t.includes(h) || t.includes(a)));
        });
        if (!hits.length) {
          return {
            found: 0,
            note: '팀 이름이 그대로 일치하는 경기가 없음. 아래 candidates 에서 별칭으로 맞는 경기를 찾고, 없거나 여러 개면 사용자에게 되물을 것.',
            candidates: upcoming.slice(0, 60).map((m) => `${m.matchId}|${m.home} vs ${m.away}|${leagueName(m.league)}|${kstLabel(m.kickoff)}`),
          };
        }
        return { found: hits.length, matches: hits.slice(0, limit).map(compact) };
      }

      // 팀 지정 없으면 시그널 점수 높은 순(관망·잠금은 뒤로)
      const rank = (m: MatchSignal) => (m.signal && m.signal.recommendation !== 'WATCH' ? m.signal.score : -1);
      const sorted = [...upcoming].sort((a, b) => rank(b) - rank(a));
      lastListed = sorted;
      const top = sorted.filter((m) => !m.locked && m.signal && m.signal.recommendation !== 'WATCH').slice(0, MAX_MATCH_CARDS);
      for (const m of top) addMatchCard(m);
      const topIds = new Set(top.map((m) => m.matchId));
      return {
        member: ctx.member,
        total: upcoming.length,
        top: top.map(detail),
        topNote: top.length ? 'top 은 화면에 경기 카드로 이미 표시됨' : '추천라인을 낼 수 있는 공개 경기가 없음',
        others: sorted.filter((m) => !topIds.has(m.matchId)).slice(0, Math.max(limit - top.length, 0)).map(brief),
      };
    },

    async get_match_signal(input) {
      const m = await findMatch(String(input.match_id ?? ''), true);
      if (!m) return { error: '경기를 찾을 수 없음' };
      addMatchCard(m);
      return detail(m);
    },

    async draft_bet(input) {
      if (drafts >= MAX_DRAFTS) return { error: `한 번에 초안은 ${MAX_DRAFTS}개까지` };
      const pick = String(input.pick) as Pick;
      if (!PICKS.includes(pick)) return { error: 'pick 은 HOME/DRAW/AWAY' };
      const m = await findMatch(String(input.match_id ?? ''), false); // 팀·배당만 쓰므로 게이팅 전 원본
      if (!m) return { error: '경기를 찾을 수 없음' };
      if (new Date(m.kickoff).getTime() < now().getTime()) return { error: '이미 시작된 경기라 기록할 수 없음' };

      const odds = input.bet_odds == null ? m.odds[pickKey(pick)] ?? null : Number(input.bet_odds);
      if (odds != null && (!Number.isFinite(odds) || odds < 1.01 || odds > 1000)) return { error: '배당 범위(1.01~1000) 밖' };

      const p = await profile();
      const stakeGiven = input.stake != null && Number(input.stake) > 0;
      const stake = stakeGiven ? Math.round(Number(input.stake)) : p.unitStake;

      const r = await rows();
      const warnings = stakeWarnings({
        stake,
        unitStake: p.unitStake,
        bankroll: p.bankroll,
        dailyLossLimit: p.dailyLossLimit,
        losingStreak: streaks(r).losingStreak,
        recentAvgStake: recentAvgStake(r),
        todayPnl: todayFigures(r, now()).pnl,
      });

      drafts++;
      cards.push({
        type: 'bet_draft',
        draft: { matchId: m.matchId, home: m.home, away: m.away, league: m.league, kickoff: m.kickoff, pick, betOdds: odds, stake },
      });
      return {
        ok: true,
        shownToUser: '확인 카드가 화면에 표시됨. 아직 저장 전 — 사용자가 카드에서 저장을 눌러야 기록된다.',
        draft: {
          match: `${m.home} vs ${m.away}`,
          kickoffKST: kstLabel(m.kickoff),
          pick,
          betOdds: odds,
          oddsFrom: input.bet_odds == null ? '현재 배당으로 채움' : '사용자가 말한 값',
          stake,
          stakeFrom: stakeGiven ? '사용자가 말한 값' : `단위 베팅(${p.unitStake}원)으로 채움`,
          currentOdds: m.odds[pickKey(pick)] ?? null,
        },
        warnings,
        canSave: ctx.member,
        ...(ctx.member ? {} : { note: '기록 저장은 TrendCoach 멤버십 전용이라 저장 시 멤버십 안내가 뜬다.' }),
      };
    },

    async get_my_stats(input) {
      const period: Period = ['today', 'week', 'month', 'all'].includes(input.period) ? input.period : 'month';
      const groupBy: GroupBy | undefined = ['league', 'odds_band', 'grade'].includes(input.group_by) ? input.group_by : undefined;
      const r = await rows();
      if (!r.length) return { empty: true, note: '아직 기록이 없음. 말로 기록하는 법을 안내할 것.' };
      return summarize(r, { period, groupBy, now: now() });
    },

    async get_bankroll() {
      const [p, r] = await Promise.all([profile(), rows()]);
      const today = todayFigures(r, now());
      const { losingStreak } = streaks(r);
      const warnings: string[] = [];
      if (losingStreak >= 3) warnings.push(`${losingStreak}연패 중. 스테이크를 늘리지 말고 단위를 지킬 것.`);
      if (p.dailyLossLimit && -today.pnl >= p.dailyLossLimit) warnings.push('오늘 손실이 일 한도에 닿음. 오늘은 쉬기를 권할 것.');
      return {
        unitStake: p.unitStake,
        bankroll: p.bankroll,
        dailyLossLimit: p.dailyLossLimit,
        settingsSaved: p.saved,
        today,
        losingStreak,
        warnings,
        ...(p.saved ? {} : { note: '아직 설정 전이라 기본 단위(15,000원)를 쓰는 중. 설정 화면에서 바꿀 수 있다고 안내 가능.' }),
      };
    },
  };

  async function run(name: string, input: unknown): Promise<{ content: string; isError: boolean }> {
    const h = handlers[name];
    if (!h) return { content: JSON.stringify({ error: `알 수 없는 도구: ${name}` }), isError: true };
    try {
      const out = await h(input ?? {});
      const isError = !!(out && typeof out === 'object' && 'error' in (out as object));
      return { content: JSON.stringify(out), isError };
    } catch (e: any) {
      console.error('[coach-chat] tool failed', name, e?.message);
      return { content: JSON.stringify({ error: '데이터를 가져오지 못함. 숫자를 추측하지 말고 확인 불가라고 답할 것.' }), isError: true };
    }
  }

  /** 목록을 보여 줬는데 경기 카드가 하나도 없으면 추천라인 있는 상위 경기를 카드로 붙인다(프롬프트 규칙의 안전망). */
  function fillMatchCards() {
    if (cards.length) return;
    for (const m of lastListed) {
      if (cards.length >= MAX_MATCH_CARDS) break;
      if (m.locked || !m.signal || m.signal.recommendation === 'WATCH') continue;
      cards.push({ type: 'match', match: m });
    }
  }

  /** 시작 전 경기(게이팅 전 원본) — 말로 기록 빠른 길의 팀 판정용 */
  async function upcoming(): Promise<MatchSignal[]> {
    const t0 = now().getTime();
    return (await allRaw()).filter((m) => new Date(m.kickoff).getTime() > t0);
  }

  return { run, cards, fillMatchCards, upcoming };
}
