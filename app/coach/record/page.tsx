'use client';
// app/coach/record/page.tsx — 성적표: 단계별 적중률 → 리그별 정확도 → (접힘) 최근 7일 공개 픽 결과.
// 숫자 = 과거 데이터 검증(백테스트) + 실제 공개 기록. 출처를 나눠 보여 준다.
import { useEffect, useState } from 'react';
import { coachApi, type TrackRecord } from '@/lib/coachApi';
import { PageTitle, Skeleton, pct, kickoffStr, leagueLabel, TIER_KO } from '../ui';

const GROUPS: { key: 'main' | 'ref_low' | 'ref_small'; title: string; sub: string }[] = [
  { key: 'main', title: '주요 리그', sub: '매우 유력 + 유력 공개' },
  { key: 'ref_low', title: '참고 리그 · 정확도 낮음', sub: '매우 유력만 공개' },
  { key: 'ref_small', title: '참고 리그 · 표본 적음', sub: '30경기 미만 · 매우 유력만 공개' },
];
const sideKo = (s: string) => (s === 'HOME' ? '홈 승' : s === 'AWAY' ? '원정 승' : '무승부');

export default function RecordPage() {
  const [d, setD] = useState<TrackRecord | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { coachApi.trackRecord().then(setD).catch((e) => setErr(e.message)); }, []);

  return (
    <div style={{ paddingBottom: 24 }}>
      <PageTitle title="성적표" sub="배당과 상관없이 이길 쪽만 골라요. 틀린 픽까지 모두 공개해요." />
      {err && <p style={{ color: '#e66767', textAlign: 'center', marginTop: 40 }}>{err}</p>}
      {!d && !err && <><Skeleton h={120} /><Skeleton h={260} /></>}
      {d && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '12px 0' }}>
            {(['strong', 'likely'] as const).map((t) => {
              const r = d.tiers[t];
              return (
                <div key={t} style={{ background: '#1a1a19', border: `1px solid ${t === 'strong' ? 'rgba(57,135,229,.4)' : 'rgba(255,255,255,.1)'}`, borderRadius: 16, padding: 14 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: t === 'strong' ? '#9cc4f4' : '#c3c2b7' }}>{TIER_KO[t]}</div>
                  <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: -.5, marginTop: 6, fontVariantNumeric: 'tabular-nums' }}>{r.rate != null ? pct(r.rate) : '—'}</div>
                  <div style={{ fontSize: 11.5, color: '#898781', marginTop: 4 }}>{r.n.toLocaleString()}경기 중 {r.hits.toLocaleString()} 적중</div>
                  <div style={{ fontSize: 11, color: '#6e6d68', marginTop: 6 }}>모델 확률 {Math.round((t === 'strong' ? d.thresholds.strong : d.thresholds.likely) * 100)}%{t === 'likely' ? `~${Math.round(d.thresholds.strong * 100)}%` : ' 이상'}</div>
                </div>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: '#898781', lineHeight: 1.6, margin: '0 2px 16px' }}>
            과거 데이터 검증({d.backtestPeriod}, 경기 전 데이터만 사용)
            {d.tiers.strong.liveN + d.tiers.likely.liveN > 0
              ? <> + 실제 공개 {(d.tiers.strong.liveN + d.tiers.likely.liveN).toLocaleString()}경기를 합친 숫자예요.</>
              : <> 숫자예요. 실제 공개 기록이 쌓이면 자동으로 합쳐져요.</>}
            {' '}적중률은 앞으로의 결과를 보장하지 않아요.
          </div>

          {GROUPS.map((g) => {
            const ls = d.leagues.filter((l) => l.group === g.key);
            if (!ls.length) return null;
            return (
              <section key={g.key} style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '0 2px 8px' }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: g.key === 'main' ? '#eef3f9' : '#e5a93a' }}>{g.title}</div>
                  <div style={{ fontSize: 11, color: '#6e6d68' }}>{g.sub}</div>
                </div>
                <div style={{ background: '#1a1a19', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '4px 12px' }}>
                  {ls.map((l, i) => (
                    <div key={l.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderTop: i ? '1px solid #252523' : 'none' }}>
                      <span style={{ flex: '0 0 46%', fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{leagueLabel(l.code)}</span>
                      <span style={{ flex: 1, height: 6, borderRadius: 4, background: '#232320', overflow: 'hidden' }}>
                        <span style={{ display: 'block', height: '100%', width: `${Math.round((l.rate ?? 0) * 100)}%`, background: g.key === 'main' ? '#3987e5' : '#6b6a64' }} />
                      </span>
                      <span style={{ width: 40, textAlign: 'right', fontSize: 12.5, fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: g.key === 'ref_small' ? '#898781' : '#eef3f9' }}>{l.rate != null ? pct(l.rate) : '—'}</span>
                      <span style={{ width: 50, textAlign: 'right', fontSize: 11, color: '#6e6d68', fontVariantNumeric: 'tabular-nums' }}>{l.n}경기</span>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          <details style={{ background: '#1a1a19', border: '1px solid rgba(255,255,255,.08)', borderRadius: 14, padding: '12px 14px' }}>
            <summary style={{ fontSize: 13.5, fontWeight: 800, cursor: 'pointer' }}>최근 7일 공개 픽 결과 ({d.recent.length})</summary>
            {!d.recent.length && <div style={{ fontSize: 12, color: '#898781', marginTop: 10 }}>아직 채점된 픽이 없어요. 경기가 끝나면 2시간쯤 뒤에 채워져요.</div>}
            {d.recent.map((r) => (
              <div key={r.matchId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: '1px solid #252523', marginTop: 2 }}>
                <span style={{ width: 22, height: 22, borderRadius: 6, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 900, flex: '0 0 auto',
                  background: r.hit == null ? '#232320' : r.hit ? 'rgba(75,209,75,.16)' : 'rgba(230,103,103,.16)', color: r.hit == null ? '#898781' : r.hit ? '#4bd14b' : '#e66767' }}>
                  {r.hit == null ? '–' : r.hit ? '✓' : '✕'}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.home} vs {r.away}</div>
                  <div style={{ fontSize: 11, color: '#898781', marginTop: 2 }}>{leagueLabel(r.league)} · {kickoffStr(r.kickoff)} · {TIER_KO[r.tier]} {sideKo(r.pick)}{r.score ? ` · ${r.score}` : ''}{r.result === 'VOID' ? ' · 취소' : ''}</div>
                </div>
              </div>
            ))}
          </details>
        </>
      )}
    </div>
  );
}
