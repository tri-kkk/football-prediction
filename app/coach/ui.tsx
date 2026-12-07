'use client';
// app/coach/ui.tsx — 코치 앱 공통 UI (시그널 링·경기 카드·기록 추가 시트). 홈/경기 화면 공유.
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { coachApi, type MatchSignal } from '@/lib/coachApi';
import { useSlipCart } from './slipCart';
import { haptic } from './haptic';
import { useDragToClose } from './useDragToClose';
import { showToast } from './toast';

export const GRADE_COLOR: Record<string, string> = { S: '#3987e5', A: '#0ca30c', B: '#eda100', C: '#898781' };

// 리그 코드 → 국기 + 한글 리그명
const LEAGUE_META: Record<string, { flag: string; name: string }> = {
  PL: { flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', name: '프리미어리그' },
  PD: { flag: '🇪🇸', name: '라리가' },
  BL1: { flag: '🇩🇪', name: '분데스리가' },
  SA: { flag: '🇮🇹', name: '세리에A' },
  FL1: { flag: '🇫🇷', name: '리그1' },
  PPL: { flag: '🇵🇹', name: '프리메이라리가' },
  DED: { flag: '🇳🇱', name: '에레디비시' },
  CL: { flag: '🇪🇺', name: '챔피언스리그' },
  EL: { flag: '🇪🇺', name: '유로파리그' },
  ELC: { flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', name: '챔피언십' },
  J1: { flag: '🇯🇵', name: 'J1리그' },
  KL1: { flag: '🇰🇷', name: 'K리그1' },
  J2: { flag: '🇯🇵', name: 'J2리그' },
  KL2: { flag: '🇰🇷', name: 'K리그2' },
  SB: { flag: '🇮🇹', name: '세리에B' },
  FL2: { flag: '🇫🇷', name: '리그2' },
  BL2: { flag: '🇩🇪', name: '분데스리가2' },
  SD: { flag: '🇪🇸', name: '라리가2' },
  TSL: { flag: '🇹🇷', name: '쉬페르리그' },
  JPL: { flag: '🇧🇪', name: '벨기에 프로리그' },
  SPL: { flag: '🏴󠁧󠁢󠁳󠁣󠁴󠁿', name: '스코틀랜드 프리미어십' },
  ABL: { flag: '🇦🇹', name: '오스트리아 분데스리가' },
  SSL: { flag: '🇨🇭', name: '스위스 슈퍼리그' },
  DSL: { flag: '🇩🇰', name: '덴마크 수페르리가' },
  GSL: { flag: '🇬🇷', name: '그리스 슈퍼리그' },
  SAL: { flag: '🇸🇦', name: '사우디 프로리그' },
  ALG: { flag: '🇦🇺', name: 'A리그' },
  MLS: { flag: '🇺🇸', name: 'MLS' },
  LMX: { flag: '🇲🇽', name: '리가 MX' },
  BSA: { flag: '🇧🇷', name: '브라질 세리에A' },
  ARG: { flag: '🇦🇷', name: '아르헨티나 리가' },
  CSL: { flag: '🇨🇳', name: '중국 슈퍼리그' },
  EGY: { flag: '🇪🇬', name: '이집트 프리미어리그' },
  RSA: { flag: '🇿🇦', name: '남아공 프리미어리그' },
  MAR: { flag: '🇲🇦', name: '모로코 보톨라' },
};
export const leagueLabel = (code?: string) => {
  const m = code ? LEAGUE_META[code] : null;
  return m ? `${m.flag} ${m.name}` : (code || '');
};
export const leagueNameKo = (code?: string) => {
  const m = code ? LEAGUE_META[code] : null;
  return m ? m.name : (code || '');
};

// 섹션 헤더: 제목 + 미니 스탯바 (기능형)
type Tone = 'blue' | 'grn' | 'crit';
const toneColor = (t?: Tone) => (t === 'blue' ? '#79b0f0' : t === 'grn' ? '#3ecb3e' : t === 'crit' ? '#e66767' : '#fff');
// 탭 상단 요약용 헤더 밴드 (배경 에셋 + 글로우 + 글래스 콘텐츠). 밋밋한 상단을 브랜드 배경과 통일.
export function HeaderBand({ title, children, style, action }: { title: string; children: React.ReactNode; style?: React.CSSProperties; action?: React.ReactNode }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', border: '1px solid rgba(57,135,229,.22)', borderRadius: 18, padding: 16, margin: '16px 0 2px', ...style }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/coach-header.webp)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(16,21,29,.28),rgba(16,21,29,.52))' }} />
      <div style={{ position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 }}>
          <div style={{ fontSize: 15, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 7, letterSpacing: -.2 }}>
            <span aria-hidden style={{ width: 6, height: 6, borderRadius: '50%', background: '#5aa0f0', boxShadow: '0 0 7px #5aa0f0', flex: '0 0 auto' }} />{title}
          </div>
          {action}
        </div>
        {children}
      </div>
    </div>
  );
}
export function StatStrip({ title, stats, help }: { title: string; stats: { k: string; v: string; tone?: Tone }[]; help?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <HeaderBand title={title} action={help ? (
      <button onClick={() => setOpen((v) => !v)} className="tc-press" aria-label="도움말" style={{ WebkitAppearance: 'none', appearance: 'none', WebkitTapHighlightColor: 'transparent', boxSizing: 'border-box', width: 12, height: 12, flex: '0 0 auto', borderRadius: '50%', border: `1px solid ${open ? 'rgba(250,178,25,.7)' : 'rgba(250,178,25,.45)'}`, background: open ? 'rgba(250,178,25,.2)' : 'transparent', color: '#fab219', fontSize: 8, fontWeight: 800, lineHeight: 1, cursor: 'pointer', display: 'grid', placeItems: 'center', padding: 0 }}>{open ? '✕' : '?'}</button>
    ) : undefined}>
      <div style={{ display: 'flex', gap: 8 }}>
        {stats.map((s, i) => (
          <div key={i} style={{ flex: 1, minWidth: 0, background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '10px 12px', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}>
            <div style={{ fontSize: 10.5, color: '#a7b6c8', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.k}</div>
            <div style={{ fontSize: 17, fontWeight: 800, marginTop: 4, letterSpacing: -.4, color: toneColor(s.tone), fontVariantNumeric: 'tabular-nums' }}>{s.v}</div>
          </div>
        ))}
      </div>
      {help && open && (
        <div className="tc-fade" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,.1)' }}>{help}</div>
      )}
    </HeaderBand>
  );
}
export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div style={{ margin: '16px 2px 4px' }}>
      <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: -.5 }}>{title}</div>
      {sub && <div style={{ fontSize: 12, color: '#77756f', fontWeight: 600, marginTop: 4 }}>{sub}</div>}
    </div>
  );
}
export const pct = (v: number) => `${Math.round(v * 100)}%`;
export const PICK_KO: Record<string, string> = { HOME: '홈', DRAW: '무', AWAY: '원정' };
export const kickoffStr = (iso: string) => {
  try { return new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return iso; }
};
// "Regular Season - 12" → "12R", 그 외(그룹/토너먼트)는 원문 유지
export const roundLabel = (round?: string) => {
  if (!round) return '';
  const m = round.match(/(\d+)\s*$/);
  return m ? `${m[1]}R` : round;
};

// 링 채움은 등급 단계 기준(S>A>B>C) — 신뢰도 점수만으로는 B/C가 비슷하게 차서 등급 구분이 안 됨.
// 단계별 고정값에 점수로 미세 변주(±)를 줘 같은 등급끼리도 완전히 동일하진 않게.
const GRADE_FILL: Record<string, number> = { S: 0.95, A: 0.72, B: 0.5, C: 0.28 };
export function Ring({ score, grade }: { score: number; grade: string }) {
  const c = 2 * Math.PI * 27;
  const base = GRADE_FILL[grade] ?? 0.15;
  const nudge = (Math.max(0, Math.min(100, score)) / 100 - 0.5) * 0.08; // 점수 기반 미세 변주
  const frac = Math.max(0.1, Math.min(1, base + nudge));
  const dash = frac * c;
  const color = GRADE_COLOR[grade] || '#898781';
  const hot = grade === 'S' || grade === 'A'; // 상위 등급만 글로우
  return (
    <div style={{ position: 'relative', width: 66, textAlign: 'center', flex: '0 0 auto' }}>
      <svg width={66} height={66} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={33} cy={33} r={27} fill="none" stroke="#232320" strokeWidth={6} />
        <circle cx={33} cy={33} r={27} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${dash} ${c}`} className={hot ? 'tc-grade-hot' : undefined} style={hot ? { color } : undefined} />
      </svg>
      <div className={hot ? 'tc-grade-pop' : undefined} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 66, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 25, fontWeight: 800, color, textShadow: hot ? `0 0 12px ${color}66` : undefined }}>{grade}</div>
      <div style={{ fontSize: 10, color: '#898781', fontWeight: 700, marginTop: 6 }}>시그널 점수 <b style={{ color: '#c3c2b7' }}>{Math.round(score)}</b></div>
    </div>
  );
}

export const Dots = ({ n }: { n: number }) => (
  <span style={{ display: 'inline-flex', gap: 3, verticalAlign: 'middle' }}>
    {[1, 2, 3, 4, 5].map((i) => <i key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i <= n ? '#fab219' : '#2c2c2a', display: 'inline-block' }} />)}
  </span>
);

// 스켈레톤 로더 (네이티브 느낌 로딩)
export function Skeleton({ h = 150, r = 16, mb = 11 }: { h?: number; r?: number; mb?: number }) {
  return <div className="tc-skel" style={{ height: h, borderRadius: r, marginBottom: mb }} />;
}

// 로그인 필요 화면 (헤더 글로우 배경 + 잠금 아이콘 + CTA). 텍스트만 있던 auth 상태를 고급지게.
export function LoginRequired({ href, sub }: { href: string; sub?: string }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', marginTop: 26, borderRadius: 20, border: '1px solid rgba(57,135,229,.3)', padding: '42px 24px 28px', textAlign: 'center' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/coach-header.webp)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(16,21,29,.42),rgba(13,13,13,.72))' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: 78, height: 78, marginBottom: 18, display: 'grid', placeItems: 'center' }}>
          <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle,rgba(57,135,229,.4),transparent 68%)' }} />
          <div style={{ position: 'relative', width: 64, height: 64, borderRadius: '50%', background: 'rgba(57,135,229,.16)', border: '1px solid rgba(90,160,240,.4)', display: 'grid', placeItems: 'center', color: '#7fb4f5' }}>
            <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </div>
        </div>
        <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 9, letterSpacing: -.3 }}>로그인이 필요해요</div>
        <div style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.6, maxWidth: 250, marginBottom: 20 }}>{sub || 'TrendSoccer 계정으로 로그인하면 유력 경기와 내 픽을 볼 수 있어요.'}</div>
        <a href={href} style={{ display: 'block', width: '100%', maxWidth: 280, textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#3282e2)', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 13, borderRadius: 12, textDecoration: 'none', boxShadow: '0 6px 18px rgba(41,120,220,.32)' }}>TrendSoccer 계정으로 로그인</a>
      </div>
    </div>
  );
}

// 멤버십 게이트 (비회원 페이월) — 기록·리포트 등 회원 전용 화면 공통.
export function MemberGate({ title = '멤버십 전용', sub }: { title?: string; sub?: string }) {
  return (
    <div style={{ position: 'relative', overflow: 'hidden', marginTop: 26, borderRadius: 20, border: '1px solid rgba(57,135,229,.32)', padding: '40px 24px 26px', textAlign: 'center' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/coach-header.webp)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg,rgba(16,21,29,.5),rgba(13,13,13,.78))' }} />
      <div aria-hidden style={{ position: 'absolute', top: -50, right: -30, width: 180, height: 180, background: 'radial-gradient(circle, rgba(57,135,229,.3), transparent 68%)', filter: 'blur(4px)' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ position: 'relative', width: 78, height: 78, marginBottom: 15, display: 'grid', placeItems: 'center' }}>
          <div aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: 'radial-gradient(circle,rgba(57,135,229,.45),transparent 68%)' }} />
          <div style={{ position: 'relative', width: 64, height: 64, borderRadius: '50%', background: 'linear-gradient(160deg,rgba(57,135,229,.22),rgba(57,135,229,.06))', border: '1px solid rgba(90,160,240,.45)', display: 'grid', placeItems: 'center', color: '#7fb4f5' }}>
            <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d="M3 8l4.5 3L12 5l4.5 6L21 8l-1.5 10h-15L3 8z" /></svg>
          </div>
        </div>
        <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 1.2, color: '#7fb4f5', background: 'rgba(57,135,229,.16)', border: '1px solid rgba(57,135,229,.35)', padding: '2px 9px', borderRadius: 999, marginBottom: 11 }}>PREMIUM</span>
        <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 9, letterSpacing: -.3 }}>{title}</div>
        <div style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.6, maxWidth: 250, marginBottom: 20 }}>{sub || '유력 경기 전체와 내 픽 자동 채점, 성적표를 이용할 수 있어요.'}</div>
        <a href="/coach/pricing" className="tc-press" style={{ display: 'block', width: '100%', maxWidth: 280, textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#2f74d0)', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 13, borderRadius: 12, textDecoration: 'none', boxShadow: '0 6px 18px rgba(41,120,220,.34)' }}>멤버십 시작하기</a>
        <div style={{ fontSize: 11, color: '#8a99ab', marginTop: 12 }}>월 <b style={{ color: '#c8d6e6' }}>₩9,900</b> · 프리미엄 회원 ₩6,900</div>
      </div>
    </div>
  );
}

// 빈 상태 (아이콘 + 안내 + 액션). 텍스트만 있던 empty를 브랜드 톤으로.
export function EmptyState({ title, sub, action, icon }: { title: string; sub?: string; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div style={{ textAlign: 'center', padding: '54px 24px 36px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ position: 'relative', width: 96, height: 96, marginBottom: 20, display: 'grid', placeItems: 'center' }}>
        <div aria-hidden className="tc-empty-glow" style={{ position: 'absolute', inset: -4, borderRadius: '50%', background: 'radial-gradient(circle,rgba(57,135,229,.30),transparent 66%)' }} />
        <div aria-hidden style={{ position: 'absolute', inset: 10, borderRadius: '50%', border: '1px solid rgba(57,135,229,.14)' }} />
        <div style={{ position: 'relative', width: 66, height: 66, borderRadius: '50%', background: 'linear-gradient(160deg,rgba(57,135,229,.17),rgba(57,135,229,.04))', border: '1px solid rgba(57,135,229,.32)', display: 'grid', placeItems: 'center', color: '#7fb4f5' }}>
          {icon || (
            <svg width={28} height={28} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
              <rect x="3.2" y="5" width="17.6" height="15.5" rx="2.6" />
              <path d="M3.2 9.4h17.6M8 3.2v3.6M16 3.2v3.6" />
              <path d="M8.4 14.2h3.4" opacity="0.65" />
            </svg>
          )}
        </div>
      </div>
      <div style={{ fontSize: 15.5, fontWeight: 800, marginBottom: 8, letterSpacing: -.3 }}>{title}</div>
      {sub && <div style={{ fontSize: 12.5, color: '#8f8d85', lineHeight: 1.65, maxWidth: 248, marginBottom: action ? 20 : 0 }}>{sub}</div>}
      {action}
    </div>
  );
}

// 팀 엠블럼(API-Football). 로고 로드 실패 시 이니셜 배지로 폴백.
export function Emblem({ id, name, size = 26 }: { id?: number; name: string; size?: number }) {
  const [err, setErr] = useState(false);
  if (!id || err) {
    return <div style={{ width: size, height: size, borderRadius: 8, background: '#232320', display: 'grid', placeItems: 'center', fontSize: size * 0.38, fontWeight: 800, color: '#c3c2b7', flex: '0 0 auto' }}>{name.slice(0, 3).toUpperCase()}</div>;
  }
  return <img src={`https://media.api-sports.io/football/teams/${id}.png`} alt="" width={size} height={size} loading="lazy" onError={() => setErr(true)} style={{ objectFit: 'contain', flex: '0 0 auto' }} />;
}

export const TIER_KO: Record<string, string> = { strong: '매우 유력', likely: '유력' };
export const GROUP_KO: Record<string, string> = { main: '주요 리그', ref_low: '참고 리그 · 정확도 낮음', ref_small: '참고 리그 · 표본 적음' };
const sideLabel = (side: string, m: { home: string; away: string }) => (side === 'HOME' ? `${m.home} 승` : side === 'AWAY' ? `${m.away} 승` : '무승부');

/** 공개 픽 한 줄: 단계 배지 + 어느 쪽 + 모델 확률, 그 아래 이 단계 적중 기록과 참고 리그 라벨. */
export function PickLine({ m }: { m: MatchSignal }) {
  const p = m.pick;
  if (!p || !p.tier || !p.side || p.prob == null) {
    return <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #2c2c2a', fontSize: 12, color: '#898781' }}>공개 기준 미달 — 픽 없음</div>;
  }
  const strong = p.tier === 'strong';
  return (
    <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #2c2c2a' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11.5, fontWeight: 800, padding: '4px 9px', borderRadius: 7, background: strong ? '#3987e5' : 'rgba(57,135,229,.16)', color: strong ? '#fff' : '#9cc4f4' }}>{TIER_KO[p.tier]}</span>
        <span style={{ fontSize: 15, fontWeight: 800, color: '#eef3f9' }}>{sideLabel(p.side, m)}</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#9cc4f4', marginLeft: 'auto', fontVariantNumeric: 'tabular-nums' }}>{pct(p.prob)}</span>
      </div>
      <div style={{ fontSize: 11.5, color: '#898781', marginTop: 7, lineHeight: 1.5 }}>
        {p.tierRate != null && p.tierN != null && <>이 단계 과거 <b style={{ color: '#c3c2b7' }}>{p.tierN.toLocaleString()}경기</b> 중 <b style={{ color: '#c3c2b7' }}>{pct(p.tierRate)}</b> 적중</>}
        {p.group !== 'main' && <span style={{ display: 'inline-block', marginLeft: 6, padding: '1px 7px', borderRadius: 6, border: '1px solid rgba(229,169,58,.35)', color: '#e5a93a', fontWeight: 700 }}>{GROUP_KO[p.group]}</span>}
      </div>
    </div>
  );
}

export function MatchCard({ m, member, onAdd, featured, index }: { m: MatchSignal; member: boolean; onAdd?: (m: MatchSignal) => void; featured?: boolean; index?: number }) {
  const s = m.signal;
  const cart = useSlipCart();
  const inCart = cart.has(m.matchId);
  const recPick = m.pick?.side ?? (s && s.recommendation !== 'WATCH' ? s.recommendation : 'HOME');
  const addToSlip = () => {
    haptic();
    inCart ? cart.remove(m.matchId)
      : cart.add({ matchId: m.matchId, home: m.home, away: m.away, league: m.league, kickoff: m.kickoff, pick: recPick as any,
          prob: m.pick?.prob ?? null,
          tier: m.pick?.tier ?? null });
  };
  // 카드 stagger 등장: 인덱스별 지연(최대 6장까지만 단계적, 이후 동일).
  const delay = index != null ? Math.min(index, 6) * 45 : 0;
  return (
    <div className="tc-press tc-card-in" style={{ animationDelay: `${delay}ms`, position: 'relative', overflow: 'hidden', background: '#1a1a19', border: `1px solid ${featured ? 'rgba(57,135,229,.35)' : 'rgba(255,255,255,.1)'}`, borderRadius: 16, padding: 14, marginBottom: 11 }}>
      {featured ? (<>
        <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/card-pitch.webp)', backgroundSize: 'cover', backgroundPosition: 'right center' }} />
        <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg,#1a1a19 26%,rgba(26,26,25,.35) 62%,rgba(26,26,25,.62))' }} />
      </>) : (
        <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/card-mesh.webp)', backgroundSize: 'cover', backgroundPosition: 'center', opacity: .46 }} />
      )}
      <div style={{ position: 'relative' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 10.5, color: '#898781' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ background: '#232320', padding: '3px 8px', borderRadius: 6, fontWeight: 700, color: '#c3c2b7' }}>{leagueLabel(m.league)}</span>
          {roundLabel(m.round) && <span style={{ background: 'rgba(57,135,229,.12)', padding: '3px 8px', borderRadius: 6, fontWeight: 700, color: '#9cc4f4' }}>{roundLabel(m.round)}</span>}
        </span>
        <span>{kickoffStr(m.kickoff)}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 4px', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          <Emblem id={m.homeId} name={m.home} />
          <span style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.home}</span>
        </div>
        <span style={{ fontSize: 10.5, color: '#898781', fontWeight: 700, flex: '0 0 auto' }}>VS</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, justifyContent: 'flex-end' }}>
          <span style={{ fontWeight: 700, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'right' }}>{m.away}</span>
          <Emblem id={m.awayId} name={m.away} />
        </div>
      </div>
      {s && (
        <>
          <div style={{ display: 'flex', height: 9, borderRadius: 6, overflow: 'hidden', background: '#232320', gap: 2, marginTop: 12 }}>
            <span style={{ width: `${m.model.home * 100}%`, background: '#3987e5' }} />
            <span style={{ width: `${m.model.draw * 100}%`, background: '#6b6a64' }} />
            <span style={{ width: `${m.model.away * 100}%`, background: '#d95926' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7, fontSize: 11, fontWeight: 700 }}>
            <span style={{ color: '#79b0f0' }}>홈 {pct(m.model.home)}</span>
            <span style={{ color: '#b8b7b0' }}>무 {pct(m.model.draw)}</span>
            <span style={{ color: '#eb8a5f' }}>원정 {pct(m.model.away)}</span>
          </div>
          <PickLine m={m} />
          {member ? (
            m.pick?.tier ? (
              <>
                <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
                  <Link href={`/coach/match/${m.matchId}`} style={{ flex: 1, textAlign: 'center', border: '1px solid #383835', background: '#232320', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, textDecoration: 'none' }}>세부 데이터</Link>
                  <button onClick={addToSlip} style={{ flex: 1, border: `1px solid ${inCart ? 'rgba(57,135,229,.5)' : 'transparent'}`, background: inCart ? 'rgba(57,135,229,.14)' : '#3987e5', color: inCart ? '#9cc4f4' : '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, cursor: 'pointer' }}>
                    {inCart ? '담김 ✓' : '＋ 내 픽 담기'}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 8, marginTop: 13, alignItems: 'stretch' }}>
                <Link href={`/coach/match/${m.matchId}`} style={{ flex: 1, textAlign: 'center', border: '1px solid #383835', background: '#232320', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, textDecoration: 'none' }}>세부 데이터</Link>
                <div style={{ flex: 1, textAlign: 'center', border: '1px dashed rgba(255,255,255,.14)', color: '#898781', fontWeight: 700, fontSize: 12, padding: 11, borderRadius: 11 }}>공개 기준 미달</div>
              </div>
            )
          ) : (
            <a href="/coach/pricing" style={{ display: 'block', textAlign: 'center', marginTop: 13, background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, textDecoration: 'none' }}>멤버십으로 모든 픽 보기</a>
          )}
        </>
      )}
      </div>
      {m.locked && (
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(20,20,19,.6)', backdropFilter: 'blur(3px)', WebkitBackdropFilter: 'blur(3px)', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, color: '#aebccd' }}>
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          <span style={{ fontSize: 12, fontWeight: 800 }}>{m.pick?.tier ? `${TIER_KO[m.pick.tier]} · 멤버십 전용` : '멤버십 전용'}</span>
        </div>
      )}
    </div>
  );
}

/** 회원제 잠금: 비회원에게 다가오는 픽 대신 보여 주는 안내(성적표 · 멤버십). */
export function PicksLocked({ revealHours = 72, compact }: { revealHours?: number; compact?: boolean }) {
  return (
    <div className="tc-fade" style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(160deg,#1f2b3d,#15191f 70%)', border: '1px solid rgba(57,135,229,.3)', borderRadius: 18, padding: compact ? 18 : 24, margin: '12px 0', textAlign: 'center' }}>
      <div style={{ width: 46, height: 46, borderRadius: 14, margin: '0 auto 12px', display: 'grid', placeItems: 'center', background: 'rgba(57,135,229,.16)', color: '#79b0f0' }}>
        <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
      </div>
      <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: -.3 }}>유력 경기는 멤버에게만 공개돼요</div>
      <p style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.65, margin: '8px auto 16px', maxWidth: 290 }}>
        경기 시작 {revealHours}시간 전에 매우 유력·유력 경기를 공개하고, 공개한 픽 그대로 채점해요. 지난 결과는 누구나 성적표에서 볼 수 있어요.
      </p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <a href="/coach/record" className="tc-press" style={{ border: '1px solid rgba(255,255,255,.14)', background: 'rgba(255,255,255,.04)', color: '#e6e5df', fontWeight: 800, fontSize: 13, padding: '11px 18px', borderRadius: 11, textDecoration: 'none' }}>성적표 보기</a>
        <a href="/coach/pricing" className="tc-press" style={{ background: 'linear-gradient(180deg,#4491ea,#2f74d0)', color: '#fff', fontWeight: 800, fontSize: 13, padding: '11px 18px', borderRadius: 11, textDecoration: 'none' }}>멤버십 시작하기</a>
      </div>
    </div>
  );
}

/** '12/8(화) 20:40' 형식(사용자 기기 시간대) */
export const revealStr = (iso: string) => new Date(iso).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
