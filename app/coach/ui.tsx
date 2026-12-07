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
        <div style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.6, maxWidth: 250, marginBottom: 20 }}>{sub || 'TrendSoccer 계정으로 로그인하면 나의 시그널·기록·CLV를 볼 수 있어요.'}</div>
        <a href={href} style={{ display: 'block', width: '100%', maxWidth: 280, textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#3282e2)', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 13, borderRadius: 12, textDecoration: 'none', boxShadow: '0 6px 18px rgba(41,120,220,.32)' }}>TrendSoccer 계정으로 로그인</a>
      </div>
    </div>
  );
}

// 멤버쉽 게이트 (비회원 페이월) — 기록·리포트 등 회원 전용 화면 공통.
export function MemberGate({ title = '멤버쉽 전용', sub }: { title?: string; sub?: string }) {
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
        <div style={{ fontSize: 12.5, color: '#aebccd', lineHeight: 1.6, maxWidth: 250, marginBottom: 20 }}>{sub || 'KSM 시그널·CLV·리포트를 전부 이용할 수 있어요.'}</div>
        <a href="/coach/pricing" className="tc-press" style={{ display: 'block', width: '100%', maxWidth: 280, textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#2f74d0)', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 13, borderRadius: 12, textDecoration: 'none', boxShadow: '0 6px 18px rgba(41,120,220,.34)' }}>멤버쉽 시작하기</a>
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

export function MatchCard({ m, member, onAdd, featured, index }: { m: MatchSignal; member: boolean; onAdd: (m: MatchSignal) => void; featured?: boolean; index?: number }) {
  const s = m.signal;
  const hasOdds = m.odds.home != null && m.odds.draw != null && m.odds.away != null;
  const cart = useSlipCart();
  const inCart = cart.has(m.matchId);
  const recPick = m.pick?.side ?? (s && s.recommendation !== 'WATCH' ? s.recommendation : 'HOME');
  const addToSlip = () => {
    haptic();
    inCart ? cart.remove(m.matchId)
      : cart.add({ matchId: m.matchId, home: m.home, away: m.away, league: m.league, kickoff: m.kickoff, grade: s?.grade, odds: m.odds, pick: recPick as any });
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
            hasOdds ? (
              <>
                <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
                  <Link href={`/coach/match/${m.matchId}`} style={{ flex: 1, textAlign: 'center', border: '1px solid #383835', background: '#232320', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, textDecoration: 'none' }}>세부 데이터</Link>
                  <button onClick={addToSlip} style={{ flex: 1, border: `1px solid ${inCart ? 'rgba(57,135,229,.5)' : 'transparent'}`, background: inCart ? 'rgba(57,135,229,.14)' : '#3987e5', color: inCart ? '#9cc4f4' : '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, cursor: 'pointer' }}>
                    {inCart ? '조합에 담김 ✓' : '＋ 조합 담기'}
                  </button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', gap: 8, marginTop: 13, alignItems: 'stretch' }}>
                <Link href={`/coach/match/${m.matchId}`} style={{ flex: 1, textAlign: 'center', border: '1px solid #383835', background: '#232320', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: 11, borderRadius: 11, textDecoration: 'none' }}>세부 데이터</Link>
                <div style={{ flex: 1, textAlign: 'center', border: '1px dashed rgba(255,255,255,.14)', color: '#898781', fontWeight: 700, fontSize: 12, padding: 11, borderRadius: 11 }}>조합 준비 중</div>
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

export function BetSheet({ m, onClose, onSaved }: { m: MatchSignal; onClose: () => void; onSaved: () => void }) {
  const rec = m.signal && m.signal.recommendation !== 'WATCH' ? m.signal.recommendation : 'HOME';
  const oddsOf = (p: string) => (p === 'HOME' ? m.odds.home : p === 'DRAW' ? m.odds.draw : m.odds.away) ?? 2.0;
  const [pick, setPick] = useState<string>(rec);
  const [odds, setOdds] = useState<string>(String(oddsOf(rec)));
  const [stake, setStake] = useState<string>('15000');
  // 설정(뱅크롤)에서 저장한 단위 베팅을 반영 — 칩·기본 스테이크가 최신 단위로 계산됨
  const [unit, setUnit] = useState<number>(15000);
  useEffect(() => {
    try {
      const u = parseInt((localStorage.getItem('coach_unit') || '15000').replace(/[^0-9]/g, '')) || 0;
      const v = u > 0 ? u : 15000;
      setUnit(v);
      setStake(String(v));
    } catch { /* localStorage 불가 시 기본값 유지 */ }
  }, []);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const { dragHandlers, sheetStyle } = useDragToClose(onClose);

  const o = parseFloat(odds) || 0;
  const st = parseInt(stake.replace(/[^0-9]/g, '')) || 0;
  const total = Math.round(st * o), profit = total - st;

  const choose = (p: string) => { setPick(p); setOdds(String(oddsOf(p))); };
  const save = async () => {
    setSaving(true); setErr('');
    try {
      await coachApi.createBet({ matchId: m.matchId, pick, stake: st, betOdds: o });
      showToast('기록이 저장됐어요');
      onSaved(); onClose();
    } catch (e: any) { setErr(e.message || '저장 실패'); showToast(e.message || '저장 실패', 'err'); setSaving(false); }
  };

  const pillBtn = (p: string) => (
    <div onClick={() => choose(p)} style={{ flex: 1, textAlign: 'center', border: `1.5px solid ${pick === p ? '#3987e5' : 'rgba(255,255,255,.1)'}`, background: pick === p ? 'rgba(57,135,229,.12)' : '#232320', borderRadius: 13, padding: '12px 8px', cursor: 'pointer' }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: pick === p ? '#79b0f0' : '#fff' }}>{PICK_KO[p]}</div>
      <div style={{ fontSize: 12, color: '#898781', marginTop: 5 }}>{oddsOf(p).toFixed(2)}</div>
    </div>
  );
  const chip = (v: number, label: string) => (
    <span onClick={() => setStake(String(v))} style={{ border: `1px solid ${st === v ? '#3987e5' : 'rgba(255,255,255,.1)'}`, color: st === v ? '#79b0f0' : '#c3c2b7', background: st === v ? 'rgba(57,135,229,.12)' : '#232320', fontSize: 11.5, fontWeight: 700, padding: '7px 11px', borderRadius: 9, cursor: 'pointer' }}>{label}</span>
  );

  const content = (
    <>
      <div onClick={onClose} className="tc-scrim" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 45 }} />
      <div className="tc-sheet" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, maxWidth: 480, margin: '0 auto', zIndex: 46, background: '#1a1a19', color: '#fff', fontFamily: 'system-ui, "Malgun Gothic", sans-serif', borderRadius: '22px 22px 0 0', borderTop: '1px solid rgba(255,255,255,.1)', padding: '14px 16px 24px', maxHeight: '90%', overflowY: 'auto', ...sheetStyle }}>
        <div {...dragHandlers} style={{ padding: '2px 0 12px', touchAction: 'none', cursor: 'grab' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: '#383835', margin: '0 auto' }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>기록 추가</div>
          <button onClick={onClose} style={{ width: 30, height: 30, border: '1px solid rgba(255,255,255,.1)', borderRadius: 9, background: '#232320', color: '#fff', cursor: 'pointer' }}>✕</button>
        </div>
        <div style={{ background: '#232320', borderRadius: 12, padding: 12, marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 800 }}>
            <Emblem id={m.homeId} name={m.home} size={22} />{m.home}
            <span style={{ color: '#898781', fontWeight: 700, fontSize: 11 }}>vs</span>
            <Emblem id={m.awayId} name={m.away} size={22} />{m.away}
          </div>
          <div style={{ fontSize: 11, color: '#898781', marginTop: 6 }}>{m.league} · {kickoffStr(m.kickoff)}{m.signal ? ` · KSM ${m.signal.grade}등급` : ''}</div>
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#c3c2b7', marginBottom: 9 }}>픽 선택</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>{pillBtn('HOME')}{pillBtn('DRAW')}{pillBtn('AWAY')}</div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#c3c2b7', marginBottom: 9 }}>내 배당</div>
        <input value={odds} onChange={(e) => setOdds(e.target.value)} inputMode="decimal" style={{ width: '100%', background: '#232320', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '13px 14px', color: '#fff', fontSize: 16, fontWeight: 700, marginBottom: 16 }} />
        <div style={{ fontSize: 12, fontWeight: 700, color: '#c3c2b7', marginBottom: 9 }}>스테이크 (원)</div>
        <input value={Number(st).toLocaleString()} onChange={(e) => setStake(e.target.value)} inputMode="numeric" style={{ width: '100%', background: '#232320', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '13px 14px', color: '#fff', fontSize: 16, fontWeight: 700 }} />
        <div style={{ display: 'flex', gap: 7, marginTop: 9, marginBottom: 16 }}>{chip(unit, `1단위 ${unit.toLocaleString()}`)}{chip(unit * 2, `2단위 ${(unit * 2).toLocaleString()}`)}{chip(unit * 3, `3단위 ${(unit * 3).toLocaleString()}`)}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', background: '#232320', borderRadius: 12, padding: '13px 14px', marginBottom: 16 }}>
          <div><div style={{ fontSize: 11, color: '#898781' }}>적중 시 순수익</div><div style={{ fontSize: 17, fontWeight: 800, color: '#e6e5df', marginTop: 4 }}>{profit >= 0 ? '+' : ''}{profit.toLocaleString()}</div></div>
          <div style={{ textAlign: 'right' }}><div style={{ fontSize: 11, color: '#898781' }}>적중 시 총 회수</div><div style={{ fontSize: 17, fontWeight: 800, marginTop: 4 }}>{total.toLocaleString()}</div></div>
        </div>
        <div style={{ fontSize: 11, color: '#c3c2b7', lineHeight: 1.55, background: 'rgba(57,135,229,.08)', border: '1px solid rgba(57,135,229,.25)', borderRadius: 10, padding: 11, marginBottom: 16 }}>
          이 기록에 지금의 <b style={{ color: '#9cc4f4' }}>KSM 시그널·마감배당</b>이 함께 저장돼, 경기 후 <b style={{ color: '#9cc4f4' }}>CLV로 자동 채점</b>됩니다.
        </div>
        {err && <div style={{ color: '#e66767', fontSize: 12, marginBottom: 10, textAlign: 'center' }}>{err}</div>}
        <button onClick={save} disabled={saving} style={{ width: '100%', border: 0, background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 14, padding: 14, borderRadius: 13, cursor: 'pointer', opacity: saving ? .6 : 1 }}>{saving ? '저장 중…' : '기록 저장'}</button>
      </div>
    </>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}
