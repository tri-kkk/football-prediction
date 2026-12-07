'use client';
// app/coach/page.tsx — 홈: (미구독) 히어로 · (회원) 내 픽 요약 + 등급 적중률 · 오늘의 유력 경기.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { coachApi, MembershipError, AuthError, mainLoginUrl, type MatchSignal, type TrackRecord } from '@/lib/coachApi';
import { MatchCard, Skeleton, HeaderBand, LoginRequired, revealStr } from './ui';
import { PullToRefresh } from './PullToRefresh';
import { ExitGate } from './ExitGate';

interface PickSummary { legHit: number | null; legsDone: number; open: number; combosDone: number; comboWon: number }
const pct = (v: number | null | undefined, d = 0) => (v == null ? '—' : `${(v * 100).toFixed(d)}%`);

/** 내 픽(슬립) 목록 → 경기 단위 적중률 · 결과 대기 · 조합 적중. */
function summarize(slips: any[]): PickSummary {
  const legs = slips.flatMap((x) => x.legs || []);
  const done = legs.filter((l: any) => l.leg_status === 'won' || l.leg_status === 'lost');
  const combos = slips.filter((x) => (x.legs_count ?? (x.legs || []).length) > 1 && (x.status === 'won' || x.status === 'lost'));
  return {
    legHit: done.length ? done.filter((l: any) => l.leg_status === 'won').length / done.length : null,
    legsDone: done.length,
    open: slips.filter((x) => x.status === 'open').length,
    combosDone: combos.length,
    comboWon: combos.filter((x) => x.status === 'won').length,
  };
}

function Hero() {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(160deg,#233450,#16202e 58%,#141a24)', border: '1px solid rgba(57,135,229,.35)', borderRadius: 20, padding: 22, margin: '10px 0 14px' }}>
      {/* 배경 에셋: 와이어프레임 구체 (우하단) */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/coach-hero-bg.webp)', backgroundSize: 'cover', backgroundPosition: 'right bottom', opacity: .92 }} />
      {/* 텍스트 가독성용 좌측 어둡게 오버레이 */}
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(100deg,#141a24 22%,rgba(20,26,36,.66) 50%,rgba(20,26,36,.12) 100%)' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(0deg,rgba(16,21,29,.55),transparent 42%)' }} />
      <div style={{ position: 'relative' }}>
      <div style={{ fontSize: 23, fontWeight: 800, lineHeight: 1.28, letterSpacing: -.5, margin: '2px 0 10px', maxWidth: 270 }}>감이 아니라 <b style={{ color: '#5aa0f0' }}>데이터로</b><br />유력 경기를 고르세요</div>
      <div style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.62, marginBottom: 20, maxWidth: 236 }}>배당과 상관없이, 데이터가 유력하다고 보는 경기만 골라 드려요</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 22 }}>
        {[['경기 72시간 전 유력 경기 공개', false], ['공개한 픽 그대로 채점', false], ['틀린 픽까지 성적표에 공개', false]].map(([t, uniq], i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600, maxWidth: 290 }}>
            <span style={{ width: 24, height: 24, flex: '0 0 auto', borderRadius: 7, background: 'rgba(57,135,229,.16)', display: 'grid', placeItems: 'center', color: '#5aa0f0', fontWeight: 800, fontSize: 12 }}>✓</span>
            {t as string}{uniq && <span style={{ fontSize: 9, fontWeight: 800, background: 'rgba(12,163,12,.2)', color: '#54d854', padding: '2px 6px', borderRadius: 5, letterSpacing: .2 }}>국내 유일</span>}
          </div>
        ))}
      </div>
      <a href="/coach/pricing" style={{ display: 'block', textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#3282e2)', color: '#fff', fontWeight: 800, fontSize: 14, padding: 14, borderRadius: 12, textDecoration: 'none', boxShadow: '0 6px 18px rgba(41,120,220,.32)' }}>멤버십 시작하기 · 월 ₩9,900</a>
      <div style={{ textAlign: 'center', fontSize: 11, color: '#93a2b3', marginTop: 11 }}>TrendSoccer 프리미엄이면 번들가 <b style={{ color: '#c8d6e6', fontWeight: 700 }}>₩6,900</b></div>
      </div>
    </div>
  );
}

function Kpi({ label, value, sub, tone, empty, hero, onInfo, infoActive }: { label: string; value: string; sub?: string; tone?: 'good' | 'crit'; empty?: boolean; hero?: boolean; onInfo?: () => void; infoActive?: boolean }) {
  const color = empty ? '#6b7789' : tone === 'good' ? '#3ecb3e' : tone === 'crit' ? '#e66767' : '#fff';
  return (
    <div style={{
      background: hero ? 'linear-gradient(150deg,rgba(57,135,229,.18),rgba(57,135,229,.04))' : 'rgba(255,255,255,.05)',
      border: `1px solid ${hero ? 'rgba(57,135,229,.34)' : 'rgba(255,255,255,.1)'}`,
      borderRadius: 14, padding: '14px 15px 13px', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 11.5, color: '#a7b6c8', fontWeight: 700, letterSpacing: .2 }}>{label}</span>
        {onInfo && (
          <button onClick={onInfo} className="tc-press" aria-label={`${label} 설명`} style={{ WebkitAppearance: 'none', appearance: 'none', WebkitTapHighlightColor: 'transparent', boxSizing: 'border-box', width: 12, height: 12, flex: '0 0 auto', borderRadius: '50%', border: `1px solid ${infoActive ? 'rgba(250,178,25,.7)' : 'rgba(250,178,25,.45)'}`, background: infoActive ? 'rgba(250,178,25,.2)' : 'transparent', color: '#fab219', fontSize: 8, fontWeight: 800, lineHeight: 1, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }}>{infoActive ? '✕' : '?'}</button>
        )}
      </div>
      <div style={{ fontSize: 26, fontWeight: 800, marginTop: 9, letterSpacing: -.6, lineHeight: 1, color, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#8f9dae', marginTop: 7 }}>{sub}</div>}
    </div>
  );
}

const sect = (t: string, color = '#898781') => <div style={{ fontSize: 12, fontWeight: 700, color, margin: '18px 2px 10px', letterSpacing: .6 }}>{t}</div>;

export default function CoachHome() {
  const [data, setData] = useState<{ member: boolean; matches: MatchSignal[]; nextRevealAt?: string | null; revealHours?: number } | null>(null);
  const [mine, setMine] = useState<PickSummary | null>(null);
  const [rec, setRec] = useState<TrackRecord | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'guest' | 'auth' | 'error'>('loading');
  const [err, setErr] = useState('');

  const load = (silent = false) => {
    if (!silent) setState('loading');
    return coachApi.matches('ALL', silent) // 당겨서 새로고침(silent)이면 캐시 무시하고 갱신
      .then((r) => {
        setData(r); setState(r.member ? 'ok' : 'guest');
        if (r.member) coachApi.slips().then((x) => setMine(summarize(x.slips || []))).catch(() => {});
      })
      .catch((e) => {
        if (e instanceof MembershipError) setState('guest');
        else if (e instanceof AuthError) setState('auth');
        else { setErr(e.message); setState('error'); }
      });
  };
  useEffect(() => { load(); coachApi.trackRecord().then(setRec).catch(() => {}); }, []);

  // 오늘의 유력 경기: 매우 유력 → 유력, 같은 등급이면 확률 높은 순. 잠긴 경기(비회원)도 등급은 보이므로 포함.
  const tierRank = (m: MatchSignal) => (m.pick?.tier === 'strong' ? 0 : m.pick?.tier === 'likely' ? 1 : 2);
  const featured = (data?.matches || []).filter((m) => m.pick?.tier)
    .sort((a, b) => tierRank(a) - tierRank(b) || (b.pick?.prob ?? 0) - (a.pick?.prob ?? 0))[0] || null;

  return (
    <PullToRefresh onRefresh={() => load(true)}>
      <ExitGate />
      {state === 'loading' && <div style={{ paddingTop: 16 }}><Skeleton h={92} /><Skeleton h={150} /><Skeleton h={120} /></div>}
      {state === 'auth' && <LoginRequired href={mainLoginUrl()} />}
      {state === 'error' && <p style={{ color: '#e66767', marginTop: 40, textAlign: 'center' }}>{err}</p>}

      {state === 'guest' && <Hero />}
      {state === 'guest' && rec && (
        <a href="/coach/record" className="tc-press" style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#1a1a19', border: '1px solid rgba(255,255,255,.1)', borderRadius: 16, padding: '14px 15px', textDecoration: 'none', color: 'inherit', marginBottom: 12 }}>
          <div style={{ flex: '0 0 auto', textAlign: 'center' }}>
            <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: -.6, color: '#79b0f0', fontVariantNumeric: 'tabular-nums' }}>{(rec.validation.strong[1] / rec.validation.strong[0] * 100).toFixed(1)}%</div>
            <div style={{ fontSize: 10.5, color: '#898781', marginTop: 2 }}>매우 유력 적중률</div>
          </div>
          <div style={{ flex: 1, minWidth: 0, fontSize: 12, color: '#c3c2b7', lineHeight: 1.55 }}>
            {rec.validation.strong[0].toLocaleString()}경기 검증 · 최장 {rec.validation.longestStreak.strong}경기 연속 적중
            <div style={{ color: '#9cc4f4', fontWeight: 800, marginTop: 4 }}>성적표 보기 →</div>
          </div>
        </a>
      )}

      {state === 'ok' && (
        <>
          <HeaderBand title="내 픽 요약">
          {mine && mine.legsDone === 0 && mine.open === 0 ? (
            <div style={{ textAlign: 'center', padding: '6px 2px 4px' }}>
              <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 7 }}>아직 담은 픽이 없어요</div>
              <p style={{ fontSize: 12, color: '#c3c2b7', lineHeight: 1.65, margin: '0 0 15px' }}>유력 경기에서 “내 픽 담기”를 누르면, 경기 후 맞음·틀림이 여기에 쌓여요.</p>
              <Link href="/coach/matches" style={{ display: 'inline-block', background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 13, padding: '11px 20px', borderRadius: 11, textDecoration: 'none' }}>유력 경기 보러 가기 →</Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Kpi label="내 픽 적중률" hero empty={mine?.legHit == null} value={pct(mine?.legHit)} sub={mine ? `${mine.legsDone}경기 결과` : ''} />
              <Kpi label="결과 대기" empty={!mine || mine.open === 0} value={mine ? `${mine.open}건` : '—'} sub={mine && mine.open > 0 ? '경기 후 자동 채점' : '대기 중인 픽 없음'} />
              <Kpi label="조합 적중" empty={!mine || mine.combosDone === 0} value={mine && mine.combosDone ? `${mine.comboWon}/${mine.combosDone}` : '—'} sub="2경기 이상 묶음" />
              <Kpi label="매우 유력 적중률" empty={rec?.tiers.strong.rate == null} value={pct(rec?.tiers.strong.rate)} sub={rec ? `전체 ${rec.tiers.strong.n.toLocaleString()}경기` : ''} />
            </div>
          )}
          </HeaderBand>
          <Link href="/coach/record" style={{ display: 'block', textAlign: 'right', fontSize: 11.5, color: '#9cc4f4', fontWeight: 700, textDecoration: 'none', margin: '8px 2px 0' }}>등급·리그별 성적표 보기 →</Link>
        </>
      )}

      {state === 'ok' && !featured && data && (
        <div style={{ fontSize: 12, color: '#898781', textAlign: 'center', margin: '18px 0 6px', lineHeight: 1.6 }}>
          지금 공개된 유력 경기가 없어요.{data.nextRevealAt ? <><br />다음 공개 예정 {revealStr(data.nextRevealAt)}</> : null}
        </div>
      )}
      {state === 'ok' && featured && (
        <>
          {sect('지금 가장 유력한 경기')}
          <MatchCard m={featured} member={!!data?.member} featured />
          <Link href="/coach/matches" style={{ display: 'block', textAlign: 'center', border: '1px solid rgba(255,255,255,.1)', background: '#1a1a19', color: '#c3c2b7', fontWeight: 700, fontSize: 12.5, padding: 11, borderRadius: 12, textDecoration: 'none', marginBottom: 4 }}>유력 경기 전체 보기 →</Link>
        </>
      )}

    </PullToRefresh>
  );
}
