// lib/coachChat/tools.ts
// AI 코치 도구(픽 전용). LLM 은 숫자를 만들지 않고, 이 도구들이 DB·예측 모델에서 가져온 값만 인용한다.
// 배당·시장 확률·금액은 도구 결과에 아예 넣지 않는다(앱이 배당을 보여 주지 않으므로 코치도 말하지 않게).
// 확률·단계는 경기 화면과 같은 공개 고정 값(lib/coachReveal.ts → coach_picks.revealed_*)을 쓴다. 비회원은 다가오는 픽 0경기.
import type Anthropic from '@anthropic-ai/sdk';
import type { MatchSignal } from '../coachMatchService';
import { publicView } from '../coachGate';
import { getPublishedMatches, getPublishedMatch } from '../coachReveal';
import { LEAGUES } from '../ksmModel';
import { SECOND_TIER, TIER_KO, GROUP_KO, BACKTEST_PERIOD, BACKTEST_BASE, TIER_BASE, type Tier } from '../coachTier';
import { loadRecords } from '../coachLeagueGroups';
import { getServerSupabase } from '../mobile-auth';
import { memo } from './data';

const MAX_MATCH_CARDS = 3;

export type ChatCard = { type: 'match'; match: MatchSignal };

// ── 도구 정의 (Anthropic tool use) ──
export const TOOL_DEFS: Anthropic.Tool[] = [
  {
    name: 'find_matches',
    description:
      '다가오는 경기를 찾는다. team 을 주면 그 팀 경기, 없으면 공개 픽(매우 유력·유력)이 높은 순 목록. ' +
      '팀 없이 부르면 상위 최대 3경기는 상세(top)와 함께 화면에 경기 카드로 자동 표시된다.',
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
    name: 'get_match_pick',
    description: '경기 하나의 픽(단계·어느 쪽·모델 확률)과 그 단계·리그의 과거 적중 기록, 근거를 가져온다. 화면에 경기 카드로 표시된다.',
    input_schema: {
      type: 'object',
      properties: { match_id: { type: 'string', description: 'find_matches 결과의 matchId' } },
      required: ['match_id'],
    },
  },
  {
    name: 'get_track_record',
    description: '트렌드코치 전체 성적표: 단계(매우 유력·유력)별 적중률과 리그별 표본·적중률, 리그 구분(주요/참고).',
    input_schema: {
      type: 'object',
      properties: { league: { type: 'string', description: '리그 코드 하나만 볼 때. 없으면 전체' } },
    },
  },
  {
    name: 'get_my_picks',
    description: '사용자가 담아 둔 내 픽: 경기 단위 맞음·틀림, 조합(2경기 이상) 결과, 결과 대기 중인 픽.',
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

const sideText = (side: string | null | undefined, m: { home: string; away: string }) =>
  side === 'HOME' ? `${m.home} 승` : side === 'AWAY' ? `${m.away} 승` : side === 'DRAW' ? '무승부' : null;

/** 경기의 공개 픽 요약. 잠금이면 단계만, 공개 기준 미달이면 그렇게 표시. */
function pickInfo(m: MatchSignal) {
  const p = m.pick;
  if (!p) return { status: '픽 없음(데이터 부족)' };
  const tier = p.tier ? TIER_KO[p.tier as Tier] : null;
  if (m.locked) return { status: 'LOCKED(멤버십 전용)', tier };
  if (!p.tier) return { status: '공개 기준 미달(픽을 내지 않음)' };
  return {
    status: '공개',
    tier,
    pickText: sideText(p.side, m),
    modelPct: pct(p.prob),
    tierRecord: p.tierN != null && p.tierRate != null ? { matches: p.tierN, hitPct: pct(p.tierRate) } : null,
    leagueGroup: GROUP_KO[p.group],
  };
}

function compact(m: MatchSignal) {
  return {
    matchId: m.matchId,
    league: leagueName(m.league),
    kickoffKST: kstLabel(m.kickoff),
    home: m.home,
    away: m.away,
    pick: pickInfo(m),
  };
}

/** 목록의 나머지 경기: 이름·단계·어느 쪽만 */
function brief(m: MatchSignal) {
  const p = m.pick;
  return {
    matchId: m.matchId,
    league: leagueName(m.league),
    kickoffKST: kstLabel(m.kickoff),
    home: m.home,
    away: m.away,
    tier: p?.tier ? TIER_KO[p.tier as Tier] : '공개 기준 미달',
    pickText: m.locked ? 'LOCKED' : sideText(p?.side, m),
  };
}

function detail(m: MatchSignal) {
  if (m.locked) return { ...compact(m), note: '비회원이라 이 경기의 픽은 잠겨 있음. 단계만 말하고, 어느 쪽인지는 멤버십에서 열린다고 안내할 것.' };
  const s = m.signal;
  return {
    ...compact(m),
    modelPct: { home: pct(m.model.home), draw: pct(m.model.draw), away: pct(m.model.away) },
    evidence: s && {
      flow: s.formType,                     // 두 팀 최근 흐름 유형
      similarFlowMatches: s.totalMatches,   // 비슷한 흐름의 과거 경기 수
      similarFlowHitPct: pct(s.histRate),   // 그 경기들에서 같은 쪽이 맞은 비율
    },
    started: new Date(m.kickoff).getTime() < Date.now(),
  };
}

const tierRank = (m: MatchSignal) => (m.locked ? 3 : m.pick?.tier === 'strong' ? 0 : m.pick?.tier === 'likely' ? 1 : 2);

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
  let lastListed: MatchSignal[] = []; // 팀 지정 없이 find_matches 로 본 목록(카드 보충용)

  function addMatchCard(m: MatchSignal) {
    if (m.locked || cardMatchIds.has(m.matchId) || cardMatchIds.size >= MAX_MATCH_CARDS) return;
    cardMatchIds.add(m.matchId);
    cards.push({ type: 'match', match: publicView(m) });
  }

  // 회원: 공개(고정)된 픽만. 비회원: 다가오는 픽 0경기(성적표만).
  const allGated = memo(async () => (ctx.member ? getPublishedMatches() : []));
  const records = memo(() => loadRecords());

  async function findMatch(matchId: string): Promise<MatchSignal | null> {
    if (!ctx.member) return null;
    const hit = (await allGated()).find((m) => m.matchId === String(matchId));
    if (hit) return hit;
    return getPublishedMatch(String(matchId)); // 목록 밖·공개 전(픽 비어 있음)
  }

  const handlers: Record<string, (input: any) => Promise<unknown>> = {
    async find_matches(input) {
      if (!ctx.member) return { member: false, note: '다가오는 경기 픽은 멤버십 전용. 성적표(get_track_record)는 누구나 볼 수 있다고 안내할 것.' };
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

      // 팀 지정 없으면 매우 유력 → 유력 → 나머지, 같은 단계면 모델 확률 높은 순
      const sorted = [...upcoming].sort((a, b) => tierRank(a) - tierRank(b) || (b.pick?.prob ?? 0) - (a.pick?.prob ?? 0));
      lastListed = sorted;
      const top = sorted.filter((m) => !m.locked && m.pick?.tier).slice(0, MAX_MATCH_CARDS);
      for (const m of top) addMatchCard(m);
      const topIds = new Set(top.map((m) => m.matchId));
      const publicCount = upcoming.filter((m) => m.pick?.tier).length;
      return {
        member: ctx.member,
        total: upcoming.length,
        publicPicks: publicCount,
        top: top.map(detail),
        topNote: top.length ? 'top 은 화면에 경기 카드로 이미 표시됨' : '이 범위에는 공개 기준(유력 이상)을 넘는 경기가 없음',
        others: sorted.filter((m) => !topIds.has(m.matchId) && (m.pick?.tier || m.locked)).slice(0, Math.max(limit - top.length, 0)).map(brief),
      };
    },

    async get_match_pick(input) {
      const m = await findMatch(String(input.match_id ?? ''));
      if (!m) return ctx.member ? { error: '경기를 찾을 수 없음' } : { member: false, note: '경기 픽은 멤버십 전용.' };
      if (!m.pick?.tier) return { ...compact(m), note: m.revealAt ? `아직 공개 전. ${kstLabel(m.revealAt)}에 공개 기준을 넘으면 열린다고 안내할 것.` : '공개 기준 미달' };
      addMatchCard(m);
      const rec = await records();
      const lr = rec.leagues[m.league];
      const bt = BACKTEST_BASE[m.league];
      return {
        ...detail(m),
        // 리그 기록은 검증 기록(백테스트)만. 실제 공개 기록과 섞지 않는다(성적표와 같은 숫자).
        leagueBacktest: bt && lr ? { matches: bt[0], hitPct: pct(bt[0] ? bt[1] / bt[0] : null), group: GROUP_KO[lr.group] } : null,
      };
    },

    async get_track_record(input) {
      // 검증 기록(백테스트)과 실제 공개 기록은 따로 준다. 합친 숫자를 만들지 않는다(성적표와 같은 숫자).
      const rec = await records();
      const backtest = Object.fromEntries((Object.keys(TIER_BASE) as Tier[]).map((t) => {
        const [n, hits] = TIER_BASE[t];
        return [TIER_KO[t], { matches: n, hits, hitPct: pct(n ? hits / n : null) }];
      }));
      const live = Object.fromEntries((Object.keys(rec.tiers) as Tier[]).map((t) => {
        const r = rec.tiers[t];
        return [TIER_KO[t], { matches: r.liveN, hits: r.liveHits, hitPct: r.liveN ? pct(r.liveHits / r.liveN) : null }];
      }));
      const code = typeof input.league === 'string' ? input.league : null;
      const leagues = Object.entries(BACKTEST_BASE)
        .filter(([c]) => !SECOND_TIER.has(c) && (!code || c === code))
        .map(([c, [n, hits]]) => ({
          league: leagueName(c),
          matches: n,
          hitPct: pct(n ? hits / n : null),
          group: rec.leagues[c] ? GROUP_KO[rec.leagues[c].group] : null,
        }))
        .sort((a, b) => (b.hitPct ?? 0) - (a.hitPct ?? 0));
      return {
        backtest: { period: `${BACKTEST_PERIOD} 백테스트(그 시점까지의 데이터로만 예측)`, tiers: backtest, leagues },
        live: { note: '킥오프 72시간 전 멤버에게 공개·고정한 픽의 실제 채점. 표본이 적으면 적다고 말할 것.', tiers: live },
        rule: '매우 유력=모델 확률 72% 이상, 유력=65% 이상(주요 리그만). 참고 리그는 매우 유력만 공개. 검증 기록과 실제 기록 숫자를 합치거나 섞어 말하지 말 것.',
      };
    },

    async get_my_picks() {
      const { data, error } = await getServerSupabase()
        .from('user_slips')
        .select('status, legs_count, combined_prob, created_at, legs:user_slip_legs(home_team, away_team, pick, tier, model_prob, leg_status)')
        .eq('user_id', ctx.userId)
        .order('created_at', { ascending: false })
        .limit(300);
      if (error) throw new Error(error.message);
      const slips = data ?? [];
      if (!slips.length) return { empty: true, note: '아직 담은 픽이 없음. 경기 화면에서 "내 픽 담기"로 담을 수 있다고 안내할 것.' };
      const legs = slips.flatMap((x: any) => x.legs || []);
      const done = legs.filter((l: any) => l.leg_status === 'won' || l.leg_status === 'lost');
      const won = done.filter((l: any) => l.leg_status === 'won').length;
      const combos = slips.filter((x: any) => (x.legs_count ?? 0) > 1 && (x.status === 'won' || x.status === 'lost'));
      const byTier = (t: Tier) => {
        const d = done.filter((l: any) => l.tier === t);
        return { matches: d.length, hitPct: d.length ? pct(d.filter((l: any) => l.leg_status === 'won').length / d.length) : null };
      };
      return {
        settledMatches: done.length,
        hitPct: done.length ? pct(won / done.length) : null,
        sampleEnough: done.length >= 30,
        byTier: { [TIER_KO.strong]: byTier('strong'), [TIER_KO.likely]: byTier('likely') },
        combos: { settled: combos.length, won: combos.filter((x: any) => x.status === 'won').length },
        waiting: slips.filter((x: any) => x.status === 'open').length,
        recent: done.slice(0, 5).map((l: any) => ({ match: `${l.home_team} vs ${l.away_team}`, pickText: sideText(l.pick, { home: l.home_team, away: l.away_team }), result: l.leg_status === 'won' ? '맞음' : '틀림' })),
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

  /** 목록을 보여 줬는데 경기 카드가 하나도 없으면 공개 픽 상위 경기를 카드로 붙인다(프롬프트 규칙의 안전망). */
  function fillMatchCards() {
    if (cards.length) return;
    for (const m of lastListed) {
      if (cards.length >= MAX_MATCH_CARDS) break;
      if (m.locked || !m.pick?.tier) continue;
      cards.push({ type: 'match', match: publicView(m) });
    }
  }

  return { run, cards, fillMatchCards };
}
