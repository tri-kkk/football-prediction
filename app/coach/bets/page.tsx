'use client';
// app/coach/bets/page.tsx — 내 픽: 담아 둔 픽(1경기)·조합(2경기 이상)의 맞음/틀림. 금액·배당 없음.
// 예전 금액 기록(user_bets)은 데이터만 남기고 여기서는 보여 주지 않는다.
import { useEffect, useState } from 'react';
import { coachApi, MembershipError, AuthError, mainLoginUrl } from '@/lib/coachApi';
import { StatStrip, Skeleton, EmptyState, LoginRequired, MemberGate, leagueLabel, roundLabel } from '../ui';
import { PullToRefresh } from '../PullToRefresh';

// 경기 날짜: "8.15(금) 04:00"
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const fmtKick = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}.${d.getDate()}(${WD[d.getDay()]}) ${p(d.getHours())}:${p(d.getMinutes())}`;
};
// 날짜 · 리그 · 라운드 (있는 것만)
const metaLine = (o: { kickoff?: string; league?: string; round?: string }) =>
  [fmtKick(o.kickoff), leagueLabel(o.league), roundLabel(o.round)].filter(Boolean).join(' · ');
const ST = {
  won: { t: '맞음', c: '#4bd14b', bg: 'rgba(12,163,12,.16)' },
  lost: { t: '틀림', c: '#e66767', bg: 'rgba(208,59,59,.16)' },
  void: { t: '취소', c: '#c3c2b7', bg: 'rgba(137,135,129,.16)' },
  open: { t: '결과 대기', c: '#9cc4f4', bg: 'rgba(57,135,229,.16)' },
} as const;
const LEG_C: Record<string, string> = { won: '#4bd14b', lost: '#e66767', void: '#898781' };

const RANGES = [
  { key: 'today', label: '오늘' },
  { key: '7d', label: '7일' },
  { key: '30d', label: '30일' },
  { key: 'all', label: '전체' },
] as const;
type RangeKey = typeof RANGES[number]['key'];

export default function BetsPage() {
  const [items, setItems] = useState<any[] | null>(null);
  const [tab, setTab] = useState<'open' | 'settled'>('open');
  const [range, setRange] = useState<RangeKey>('7d');
  const [state, setState] = useState<'loading' | 'ok' | 'guest' | 'auth' | 'error'>('loading');

  const load = (silent = false) => {
    if (!silent) setState('loading');
    return coachApi.slips()
      .then((s: any) => { setItems(s.slips || []); setState('ok'); })
      .catch((e) => setState(e instanceof MembershipError ? 'guest' : e instanceof AuthError ? 'auth' : 'error'));
  };
  useEffect(() => { load(); }, []);

  if (state === 'loading') return <div style={{ paddingTop: 16 }}><Skeleton h={58} r={12} /><Skeleton h={44} r={11} mb={12} /><Skeleton h={110} /><Skeleton h={110} /></div>;
  if (state === 'auth') return <LoginRequired href={mainLoginUrl()} sub="로그인하면 담아 둔 픽과 맞음·틀림이 여기에 쌓여요." />;
  if (state === 'guest') return <MemberGate title="내 픽은 멤버십 전용" sub="유력 경기를 담아 두면 경기 후 맞음·틀림이 자동으로 채워져요." />;
  if (state === 'error') return <p style={{ color: '#e66767', marginTop: 40, textAlign: 'center' }}>불러오기 실패</p>;

  const allRaw = items || [];
  // 날짜 범위 필터 (created_at 기준) — 기본 최근 7일
  const now = Date.now();
  let cutoff = 0;
  if (range === 'today') { const s = new Date(); s.setHours(0, 0, 0, 0); cutoff = s.getTime(); }
  else if (range === '7d') cutoff = now - 7 * 86400_000;
  else if (range === '30d') cutoff = now - 30 * 86400_000;
  const all = range === 'all' ? allRaw : allRaw.filter((b) => new Date(b.created_at).getTime() >= cutoff);

  const list = all.filter((b) => (tab === 'open' ? b.status === 'open' : b.status !== 'open'));
  const openCnt = all.filter((b) => b.status === 'open').length;
  const doneCnt = all.length - openCnt;
  // 경기 단위 적중(조합 안의 경기 포함) · 조합 단위 적중
  const legsDone = all.flatMap((x) => x.legs || []).filter((l: any) => l.leg_status === 'won' || l.leg_status === 'lost');
  const legHit = legsDone.length ? legsDone.filter((l: any) => l.leg_status === 'won').length / legsDone.length : null;
  const combosDone = all.filter((x) => (x.legs_count ?? 0) > 1 && (x.status === 'won' || x.status === 'lost'));
  const comboWon = combosDone.filter((x) => x.status === 'won').length;

  return (
    <PullToRefresh onRefresh={() => load(true)}>
      <StatStrip title="내 픽" stats={[
        { k: '결과 대기', v: `${openCnt}건` },
        { k: '경기 적중률', v: legHit != null ? `${(legHit * 100).toFixed(0)}%` : '—', tone: 'blue' },
        { k: '조합 적중', v: combosDone.length ? `${comboWon}/${combosDone.length}` : '—' },
      ]} />
      {/* 상단 컨트롤(범위 + 진행중/완료) 앱 헤더 아래에 고정 */}
      <div style={{ position: 'sticky', top: 'calc(env(safe-area-inset-top) + 58px)', zIndex: 10, margin: '12px -16px 0', padding: '10px 16px 10px', background: 'rgba(13,13,13,.9)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)', borderBottom: '1px solid rgba(255,255,255,.05)' }}>
        <div className="tc-hidebar" style={{ display: 'flex', gap: 7, marginBottom: 9, overflowX: 'auto' }}>
          {RANGES.map((r) => {
            const on = range === r.key;
            return (
              <button key={r.key} onClick={() => setRange(r.key)} className="tc-press" style={{ flex: '0 0 auto', border: `1px solid ${on ? 'rgba(90,160,240,.4)' : 'rgba(255,255,255,.1)'}`, background: on ? 'rgba(57,135,229,.16)' : '#1a1a19', color: on ? '#9cc4f4' : '#898781', fontWeight: 700, fontSize: 12, padding: '6px 13px', borderRadius: 999, cursor: 'pointer' }}>{r.label}</button>
            );
          })}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {(['open', 'settled'] as const).map((k) => (
            <button key={k} onClick={() => setTab(k)} style={{ flex: 1, border: `1px solid ${tab === k ? '#383835' : 'rgba(255,255,255,.1)'}`, background: tab === k ? '#232320' : '#1a1a19', color: tab === k ? '#fff' : '#898781', fontWeight: 700, fontSize: 12.5, padding: 9, borderRadius: 11, cursor: 'pointer' }}>
              {k === 'open' ? `결과 대기 ${openCnt}` : `결과 나옴 ${doneCnt}`}
            </button>
          ))}
        </div>
      </div>
      <div style={{ height: 12 }} />
      {!list.length && (
        <EmptyState
          icon={<svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 9.5h5M8 13.5h3.4" /><path d="m14.4 14.1 1.15 1.15 2.25-2.4" /></svg>}
          title={tab === 'open' ? '결과를 기다리는 픽이 없어요' : '결과가 나온 픽이 없어요'}
          sub={range !== 'all' ? '이 기간엔 담은 픽이 없어요. 기간을 넓혀서 확인해 보세요.' : tab === 'open' ? '유력 경기에서 "내 픽 담기"를 누르면 여기에 쌓여요.' : '경기가 끝나면 2시간쯤 뒤 결과가 채워져요.'}
          action={
            <div style={{ display: 'flex', gap: 8 }}>
              {range !== 'all' && (
                <button onClick={() => setRange('all')} className="tc-press" style={{ border: '1px solid rgba(255,255,255,.12)', background: '#1a1a19', color: '#c3c2b7', fontWeight: 800, fontSize: 12.5, padding: '10px 16px', borderRadius: 11, cursor: 'pointer' }}>전체 기간 보기</button>
              )}
              {tab === 'open' && (
                <a href="/coach/matches" className="tc-press" style={{ border: 0, background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: '10px 16px', borderRadius: 11, textDecoration: 'none', display: 'inline-block' }}>유력 경기 보러 가기</a>
              )}
            </div>
          }
        />
      )}
      {list.map((b) => <PickCard key={b.id} s={b} />)}
    </PullToRefresh>
  );
}

function statusTag(status: string, delta: React.ReactNode) {
  const st = ST[status as keyof typeof ST] || ST.open;
  return <span style={{ fontSize: 10.5, fontWeight: 800, padding: '3px 8px', borderRadius: 6, color: st.c, background: st.bg }}>{st.t}{delta}</span>;
}

const TIER_KO: Record<string, string> = { strong: '매우 유력', likely: '유력' };
const sideKo = (l: any) => (l.pick === 'HOME' ? `${l.home_team} 승` : l.pick === 'AWAY' ? `${l.away_team} 승` : '무승부');

/** 담아 둔 픽 한 묶음: 1경기면 단일 픽, 2경기 이상이면 조합(+ 모두 맞을 확률). 예전 금액 조합도 같은 모양으로(금액은 숨김). */
function PickCard({ s }: { s: any }) {
  const legs = s.legs || [];
  const combo = legs.length > 1;
  return (
    <div style={{ background: '#1a1a19', border: `1px solid ${combo ? 'rgba(57,135,229,.25)' : 'rgba(255,255,255,.1)'}`, borderRadius: 14, padding: 13, marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>
          {combo
            ? <><span style={{ fontSize: 10, fontWeight: 800, color: '#9cc4f4', background: 'rgba(57,135,229,.16)', padding: '2px 7px', borderRadius: 5, marginRight: 7 }}>조합</span>{legs.length}경기</>
            : <span style={{ color: '#898781', fontWeight: 700, fontSize: 12 }}>단일 픽</span>}
        </span>
        {statusTag(s.status, '')}
      </div>
      {combo && s.combined_prob != null && (
        <div style={{ fontSize: 11.5, color: '#898781', marginTop: 6 }}>모두 맞을 확률(담을 때 모델) <b style={{ color: '#c3c2b7' }}>{(Number(s.combined_prob) * 100).toFixed(Number(s.combined_prob) < 0.1 ? 1 : 0)}%</b></div>
      )}
      <div style={{ marginTop: 9, borderTop: '1px solid #2c2c2a', paddingTop: 7 }}>
        {legs.map((l: any) => {
          const meta = metaLine(l);
          return (
            <div key={l.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '7px 0' }}>
              <i style={{ width: 7, height: 7, borderRadius: '50%', flex: '0 0 auto', marginTop: 6, background: l.leg_status ? LEG_C[l.leg_status] : '#6b6a64' }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {l.tier && <span style={{ fontSize: 10.5, fontWeight: 800, padding: '1px 6px', borderRadius: 5, background: l.tier === 'strong' ? '#3987e5' : 'rgba(57,135,229,.16)', color: l.tier === 'strong' ? '#fff' : '#9cc4f4', flex: '0 0 auto' }}>{TIER_KO[l.tier]}</span>}
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#e8e7e0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sideKo(l)}</span>
                </span>
                <span style={{ display: 'block', color: '#6f6e68', fontSize: 10.5, marginTop: 3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.home_team} vs {l.away_team}{meta ? ` · ${meta}` : ''}</span>
              </span>
              {l.model_prob != null && <span style={{ fontSize: 12, color: '#9cc4f4', fontWeight: 700, flex: '0 0 auto', marginTop: 1, fontVariantNumeric: 'tabular-nums' }}>{Math.round(Number(l.model_prob) * 100)}%</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
