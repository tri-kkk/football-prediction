'use client';
// app/coach/record/page.tsx — 성적표(누구나): 회원제에서 비회원이 보는 유일한 화면 = 가입 이유.
//   ① 한 줄 결론(매우 유력 적중률) + 다 찍기 대비  ② 업적  ③ 월별 꾸준함  ④ 확률 구간별  ⑤ 실제 공개 기록(공개 시각 포함, 틀린 것도)
//   ⑥ 리그별  ⑦ 멤버십 안내.
// 검증 기록(백테스트)과 실제 공개 기록은 섞지 않고 나눠 보여 준다.
import { useEffect, useState } from 'react';
import { coachApi, type TrackRecord } from '@/lib/coachApi';
import { PageTitle, Skeleton, kickoffStr, leagueLabel, TIER_KO } from '../ui';

const GROUPS: { key: 'main' | 'ref_low' | 'ref_small'; title: string; sub: string }[] = [
  { key: 'main', title: '주요 리그', sub: '매우 유력 + 유력 공개' },
  { key: 'ref_low', title: '참고 리그 · 정확도 낮음', sub: '매우 유력만 공개' },
  { key: 'ref_small', title: '참고 리그 · 표본 적음', sub: '매우 유력만 공개' },
];
const sideKo = (s: string, h: string, a: string) => (s === 'HOME' ? `${h} 승` : s === 'AWAY' ? `${a} 승` : '무승부');
const rate = (n: number, h: number) => (n ? h / n : 0);
const p1 = (v: number) => `${(v * 100).toFixed(1)}%`;
const p0 = (v: number) => `${Math.round(v * 100)}%`;
const C = { card: '#1a1a19', line: 'rgba(255,255,255,.08)', mute: '#898781', sub: '#c3c2b7', blue: '#3987e5', blueT: '#9cc4f4', grn: '#4bd14b', red: '#e66767', track: '#232320' };

const Section = ({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) => (
  <section style={{ marginTop: 22 }}>
    <div style={{ margin: '0 2px 9px' }}>
      <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: -.2 }}>{title}</div>
      {sub && <div style={{ fontSize: 11.5, color: C.mute, marginTop: 3, lineHeight: 1.5 }}>{sub}</div>}
    </div>
    {children}
  </section>
);
const Box = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 14, ...style }}>{children}</div>
);

export default function RecordPage() {
  const [d, setD] = useState<TrackRecord | null>(null);
  const [member, setMember] = useState<boolean | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    coachApi.trackRecord().then(setD).catch((e) => setErr(e.message));
    coachApi.matches('ALL').then((r) => setMember(r.member)).catch(() => setMember(false));
  }, []);

  return (
    <div style={{ paddingBottom: 24 }}>
      <PageTitle title="성적표" sub="결과를 보고 고르지 않아요. 경기 전에 공개한 픽 그대로, 틀린 것까지 남겨요." />
      {err && <p style={{ color: C.red, textAlign: 'center', marginTop: 40 }}>{err}</p>}
      {!d && !err && <><Skeleton h={190} /><Skeleton h={150} /><Skeleton h={200} /></>}
      {d && <Body d={d} member={member} />}
    </div>
  );
}

function Body({ d, member }: { d: TrackRecord; member: boolean | null }) {
  const v = d.validation;
  const strongR = rate(...v.strong), pickR = rate(...v.picks), baseR = rate(...v.baseline);
  const months = v.monthly.filter(([, n]) => n >= 10);
  const live = d.live;

  return (
    <>
      {/* ① 한 줄 결론 */}
      <div style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(155deg,#1f2c40,#161a20 68%)', border: '1px solid rgba(57,135,229,.32)', borderRadius: 20, padding: '18px 16px 16px', marginTop: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: C.blueT, letterSpacing: .4 }}>매우 유력 적중률</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
          <span style={{ fontSize: 46, fontWeight: 800, letterSpacing: -1.5, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{p1(strongR)}</span>
          <span style={{ fontSize: 12.5, color: C.sub }}>{v.strong[0].toLocaleString()}경기 중 {v.strong[1].toLocaleString()}경기</span>
        </div>
        <div style={{ marginTop: 18, display: 'grid', gap: 9 }}>
          {[
            { k: '모든 경기를 다 찍으면', r: baseR, n: v.baseline[0], c: '#5d5c57' },
            { k: '트렌드코치가 고른 경기', r: pickR, n: v.picks[0], c: C.blue },
          ].map((x) => (
            <div key={x.k}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 5 }}>
                <span style={{ color: C.sub }}>{x.k} <span style={{ color: C.mute }}>· {x.n.toLocaleString()}경기</span></span>
                <b style={{ fontVariantNumeric: 'tabular-nums' }}>{p1(x.r)}</b>
              </div>
              <div style={{ height: 8, borderRadius: 5, background: 'rgba(255,255,255,.06)', overflow: 'hidden' }}>
                <div style={{ width: `${x.r * 100}%`, height: '100%', background: x.c, borderRadius: 5 }} />
              </div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 10.5, color: C.mute, marginTop: 12, lineHeight: 1.5 }}>검증 기록 · {v.period} · 경기 전 데이터만으로 예측해 채점</div>
      </div>

      {/* ② 업적 */}
      <Section title="쌓아 온 기록">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {[
            { big: `${v.longestStreak.strong}경기`, k: '연속 적중', sub: '매우 유력 최장 기록' },
            { big: `${v.months.qualified}개월 중 ${v.months.above65}`, k: '월 적중률 65% 이상', sub: '공개 픽 10경기 이상인 달' },
            { big: `2년 연속 ${p0(rate(...v.picks))}`, k: '해가 바뀌어도 그대로', sub: `2025년 ${p1(rate(...v.years['2025']))} · 2026년 ${p1(rate(...v.years['2026']))}` },
            { big: `${v.weeks.qualified}주 중 ${v.weeks.above70}`, k: '주간 적중률 70% 이상', sub: '공개 픽 5경기 이상인 주' },
          ].map((a) => (
            <Box key={a.k} style={{ padding: '14px 13px' }}>
              <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -.5, fontVariantNumeric: 'tabular-nums', color: '#eef3f9' }}>{a.big}</div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 6 }}>{a.k}</div>
              <div style={{ fontSize: 10.5, color: C.mute, marginTop: 3 }}>{a.sub}</div>
            </Box>
          ))}
        </div>
      </Section>

      {/* ③ 월별 */}
      <Section title="매달 꾸준히" sub="공개 픽 10경기 이상인 달의 적중률. 점선은 65%.">
        <Box style={{ padding: '14px 12px 10px' }}>
          <div style={{ position: 'relative', height: 120, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
            <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, bottom: `${(0.65 - 0.4) / 0.6 * 100}%`, borderTop: '1px dashed rgba(255,255,255,.22)' }} />
            {months.map(([m, n, h]) => {
              const r = rate(n, h);
              return (
                <div key={m} title={`${m} · ${n}경기 ${p0(r)}`} style={{ flex: 1, height: `${Math.max(0, (r - 0.4) / 0.6) * 100}%`, background: r >= 0.65 ? C.blue : '#5d5c57', borderRadius: '3px 3px 0 0', minHeight: 4 }} />
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: C.mute, marginTop: 6 }}>
            <span>{months[0]?.[0].replace('-', '.')}</span>
            <span>{months[months.length - 1]?.[0].replace('-', '.')}</span>
          </div>
        </Box>
      </Section>

      {/* ④ 확률 구간 */}
      <Section title="말한 확률만큼 맞았어요" sub="모델이 본 확률과 실제 적중률. 높게 볼수록 더 자주 맞아요.">
        <Box style={{ padding: '6px 14px' }}>
          {v.bands.map((b, i) => (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '11px 0', borderTop: i ? '1px solid #252523' : 'none' }}>
              <span style={{ width: 92, fontSize: 12, color: C.sub, whiteSpace: 'nowrap' }}>모델 {b.label}</span>
              <span style={{ flex: 1, height: 7, borderRadius: 4, background: C.track, overflow: 'hidden' }}>
                <span style={{ display: 'block', height: '100%', width: `${rate(b.n, b.hits) * 100}%`, background: C.blue }} />
              </span>
              <span style={{ width: 50, textAlign: 'right', fontSize: 13, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{p1(rate(b.n, b.hits))}</span>
              <span style={{ width: 48, textAlign: 'right', fontSize: 10.5, color: C.mute, fontVariantNumeric: 'tabular-nums' }}>{b.n}경기</span>
            </div>
          ))}
        </Box>
      </Section>

      {/* ⑤ 실제 공개 기록 */}
      <Section title="실제 공개 기록" sub={`경기 시작 ${d.revealHours}시간 전에 멤버에게 공개하고, 그 픽 그대로 채점해요.`}>
        {live.all.n === 0 ? (
          <Box><div style={{ fontSize: 12.5, color: C.sub, lineHeight: 1.6 }}>2026년 12월부터 실제 공개 기록을 쌓고 있어요. 공개한 경기가 끝나면 2시간쯤 뒤 여기에 맞음·틀림이 채워져요.</div></Box>
        ) : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
              {[
                { k: '적중률', v: p0(rate(live.all.n, live.all.hits)), s: `${live.all.n}경기` },
                { k: '매우 유력', v: live.strong.n ? p0(rate(live.strong.n, live.strong.hits)) : '—', s: `${live.strong.n}경기` },
                { k: '지금 연속 적중', v: `${live.streak.current}`, s: `최장 ${live.streak.longest}` },
              ].map((x) => (
                <Box key={x.k} style={{ padding: '12px 10px', textAlign: 'center' }}>
                  <div style={{ fontSize: 21, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{x.v}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, marginTop: 4 }}>{x.k}</div>
                  <div style={{ fontSize: 10.5, color: C.mute, marginTop: 2 }}>{x.s}</div>
                </Box>
              ))}
            </div>
            {live.avgHoursBefore != null && <div style={{ fontSize: 11, color: C.mute, margin: '8px 2px 0' }}>평균 킥오프 {live.avgHoursBefore}시간 전에 공개했어요.</div>}
          </>
        )}
        {d.recent.length > 0 && (
          <Box style={{ marginTop: 10, padding: '4px 14px' }}>
            {d.recent.map((r, i) => (
              <div key={r.matchId} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: i ? '1px solid #252523' : 'none' }}>
                <span style={{ width: 22, height: 22, borderRadius: 6, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 900, flex: '0 0 auto',
                  background: r.hit == null ? C.track : r.hit ? 'rgba(75,209,75,.16)' : 'rgba(230,103,103,.16)', color: r.hit == null ? C.mute : r.hit ? C.grn : C.red }}>
                  {r.hit == null ? '–' : r.hit ? '✓' : '✕'}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{TIER_KO[r.tier]} · {sideKo(r.pick, r.home, r.away)}</div>
                  <div style={{ fontSize: 11, color: C.mute, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.home} vs {r.away}{r.score ? ` ${r.score}` : ''}{r.result === 'VOID' ? ' · 취소' : ''} · {leagueLabel(r.league)} · {kickoffStr(r.kickoff)}</div>
                </div>
                <span style={{ fontSize: 10.5, color: C.mute, textAlign: 'right', flex: '0 0 auto', lineHeight: 1.35 }}>킥오프<br />{r.hoursBefore}시간 전 공개</span>
              </div>
            ))}
          </Box>
        )}
      </Section>

      {/* ⑥ 리그별 */}
      <Section title="리그별 적중률" sub="정확도가 낮거나 표본이 적은 리그는 참고 리그로 나눠, 매우 유력만 공개해요.">
        {GROUPS.map((g) => {
          const ls = d.leagues.filter((l) => l.group === g.key);
          if (!ls.length) return null;
          return (
            <details key={g.key} open={g.key === 'main'} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: '11px 12px', marginBottom: 8 }}>
              <summary style={{ cursor: 'pointer', display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 13.5, fontWeight: 800, color: g.key === 'main' ? '#eef3f9' : '#e5a93a' }}>{g.title}</span>
                <span style={{ fontSize: 11, color: '#6e6d68' }}>{g.sub} · {ls.length}개</span>
              </summary>
              <div style={{ marginTop: 6 }}>
                {ls.map((l, i) => (
                  <div key={l.code} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i ? '1px solid #252523' : 'none' }}>
                    <span style={{ flex: '0 0 44%', fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{leagueLabel(l.code)}</span>
                    <span style={{ flex: 1, height: 6, borderRadius: 4, background: C.track, overflow: 'hidden' }}>
                      <span style={{ display: 'block', height: '100%', width: `${Math.round((l.rate ?? 0) * 100)}%`, background: g.key === 'main' ? C.blue : '#6b6a64' }} />
                    </span>
                    <span style={{ width: 38, textAlign: 'right', fontSize: 12.5, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{l.rate != null ? p0(l.rate) : '—'}</span>
                    <span style={{ width: 46, textAlign: 'right', fontSize: 10.5, color: '#6e6d68', fontVariantNumeric: 'tabular-nums' }}>{l.n}경기</span>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
      </Section>

      {/* ⑦ 멤버십 */}
      {member === false && (
        <div style={{ marginTop: 22, background: 'linear-gradient(160deg,#1f2b3d,#15191f 70%)', border: '1px solid rgba(57,135,229,.3)', borderRadius: 18, padding: 18, textAlign: 'center' }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>다음 유력 경기는 멤버에게 먼저</div>
          <p style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.6, margin: '8px 0 14px' }}>경기 시작 {d.revealHours}시간 전에 매우 유력·유력 경기를 공개해요.</p>
          <a href="/coach/pricing" className="tc-press" style={{ display: 'block', background: 'linear-gradient(180deg,#4491ea,#2f74d0)', color: '#fff', fontWeight: 800, fontSize: 14, padding: 13, borderRadius: 12, textDecoration: 'none' }}>멤버십 시작하기</a>
        </div>
      )}

      <p style={{ fontSize: 10.5, color: '#6b6a64', textAlign: 'center', lineHeight: 1.6, margin: '18px 8px 0' }}>
        검증 기록은 지난 경기를 그 시점 이전 데이터만으로 예측해 채점한 결과이고, 실제 공개 기록과 따로 집계해요. 적중률은 앞으로의 결과를 보장하지 않아요.
      </p>
    </>
  );
}
