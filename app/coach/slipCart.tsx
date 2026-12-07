'use client';
// app/coach/slipCart.tsx — 내 픽 담기: 컨텍스트 + 하단 바 + 저장 시트.
// 금액·배당 없이 픽만 담는다. 1경기 = 단일 픽, 2경기 이상 = 조합. "모두 맞을 확률"(모델)만 보여 준다.
import { createContext, useContext, useEffect, useState } from 'react';
import { coachApi } from '@/lib/coachApi';
import { useDragToClose } from './useDragToClose';
import { showToast } from './toast';

type Pick = 'HOME' | 'DRAW' | 'AWAY';
export interface CartLeg {
  matchId: string; home: string; away: string; league: string; kickoff: string;
  pick: Pick;
  prob: number | null;               // 담을 때 그 쪽 모델 확률
  tier: 'strong' | 'likely' | null;  // 공개 단계
}
const TIER_KO: Record<string, string> = { strong: '매우 유력', likely: '유력' };
const sideKo = (l: CartLeg) => (l.pick === 'HOME' ? `${l.home} 승` : l.pick === 'AWAY' ? `${l.away} 승` : '무승부');
const allProb = (legs: CartLeg[]) => (legs.every((l) => l.prob != null) ? legs.reduce((a, l) => a * (l.prob as number), 1) : null);
const pct = (v: number) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;

interface Ctx {
  legs: CartLeg[];
  has: (matchId: string) => boolean;
  add: (leg: CartLeg) => void;
  remove: (matchId: string) => void;
  clear: () => void;
  open: () => void;
}
const SlipCtx = createContext<Ctx | null>(null);
export const useSlipCart = () => {
  const c = useContext(SlipCtx);
  if (!c) throw new Error('useSlipCart must be used within SlipCartProvider');
  return c;
};

const KEY = 'coach_picks_cart'; // 예전 'coach_slip'(배당 포함)과 섞이지 않게 새 키

export function SlipCartProvider({ children }: { children: React.ReactNode }) {
  const [legs, setLegs] = useState<CartLeg[]>([]);
  const [sheet, setSheet] = useState(false);

  useEffect(() => {
    try {
      localStorage.removeItem('coach_slip');
      const s = localStorage.getItem(KEY);
      if (s) setLegs((JSON.parse(s) as CartLeg[]).filter((l) => new Date(l.kickoff).getTime() > Date.now()));
    } catch {}
  }, []);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(legs)); } catch {}
  }, [legs]);

  const ctx: Ctx = {
    legs,
    has: (id) => legs.some((l) => l.matchId === id),
    add: (leg) => setLegs((p) => (p.some((l) => l.matchId === leg.matchId) ? p : p.length >= 12 ? p : [...p, leg])),
    remove: (id) => setLegs((p) => p.filter((l) => l.matchId !== id)),
    clear: () => setLegs([]),
    open: () => setSheet(true),
  };

  return (
    <SlipCtx.Provider value={ctx}>
      {children}
      <SlipBar onOpen={() => setSheet(true)} />
      {sheet && <SlipSheet onClose={() => setSheet(false)} />}
    </SlipCtx.Provider>
  );
}

function SlipBar({ onOpen }: { onOpen: () => void }) {
  const { legs } = useSlipCart();
  if (!legs.length) return null;
  const p = allProb(legs);
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(env(safe-area-inset-bottom) + 70px)', maxWidth: 480, margin: '0 auto', zIndex: 40, padding: '0 12px' }}>
      <button onClick={onOpen} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: 0, borderRadius: 13, padding: '12px 16px', background: 'linear-gradient(135deg,#3987e5,#2b6fc4)', color: '#fff', cursor: 'pointer', boxShadow: '0 8px 24px rgba(57,135,229,.35)' }}>
        <span style={{ fontSize: 13, fontWeight: 800 }}>내 픽 {legs.length}경기 담음</span>
        <span style={{ fontSize: 13, fontWeight: 800 }}>{p != null && legs.length > 1 ? `모두 맞을 확률 ${pct(p)} ›` : '저장하기 ›'}</span>
      </button>
    </div>
  );
}

function SlipSheet({ onClose }: { onClose: () => void }) {
  const { legs, remove, clear } = useSlipCart();
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const { dragHandlers, sheetStyle } = useDragToClose(onClose);
  const p = allProb(legs);

  const save = async () => {
    if (!legs.length) return;
    setSaving(true); setErr('');
    try {
      await coachApi.createSlip({ legs: legs.map((l) => ({ matchId: l.matchId, pick: l.pick })) });
      showToast(legs.length > 1 ? '조합이 저장됐어요' : '픽이 저장됐어요');
      clear(); onClose();
    } catch (e: any) { setErr(e.message || '저장 실패'); showToast(e.message || '저장 실패', 'err'); setSaving(false); }
  };

  return (
    <>
      <div onClick={onClose} className="tc-scrim" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 50 }} />
      <div className="tc-sheet" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, maxWidth: 480, margin: '0 auto', zIndex: 51, background: '#1a1a19', color: '#fff', fontFamily: 'system-ui, "Malgun Gothic", sans-serif', borderRadius: '22px 22px 0 0', borderTop: '1px solid rgba(255,255,255,.1)', padding: '14px 16px 24px', maxHeight: '88%', overflowY: 'auto', ...sheetStyle }}>
        <div {...dragHandlers} style={{ padding: '2px 0 12px', touchAction: 'none', cursor: 'grab' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: '#383835', margin: '0 auto' }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>{legs.length > 1 ? `조합 · ${legs.length}경기` : '내 픽 저장'}</div>
          <button onClick={clear} style={{ border: '1px solid rgba(255,255,255,.1)', background: '#232320', color: '#e66767', fontWeight: 700, fontSize: 11.5, padding: '6px 11px', borderRadius: 9, cursor: 'pointer' }}>비우기</button>
        </div>

        {legs.map((l) => (
          <div key={l.matchId} style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#232320', border: '1px solid rgba(255,255,255,.06)', borderRadius: 12, padding: '11px 12px', marginBottom: 8 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, color: '#898781', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.home} vs {l.away}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 5 }}>
                {l.tier && <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 7px', borderRadius: 6, background: l.tier === 'strong' ? '#3987e5' : 'rgba(57,135,229,.16)', color: l.tier === 'strong' ? '#fff' : '#9cc4f4' }}>{TIER_KO[l.tier]}</span>}
                <span style={{ fontSize: 14, fontWeight: 800, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sideKo(l)}</span>
              </div>
            </div>
            {l.prob != null && <span style={{ fontSize: 13, fontWeight: 700, color: '#9cc4f4', fontVariantNumeric: 'tabular-nums' }}>{pct(l.prob)}</span>}
            <button onClick={() => remove(l.matchId)} aria-label="빼기" style={{ border: 0, background: 'transparent', color: '#898781', fontSize: 16, cursor: 'pointer', flex: '0 0 auto', lineHeight: 1 }}>✕</button>
          </div>
        ))}

        {legs.length > 1 && p != null && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', background: '#232320', borderRadius: 12, padding: '13px 14px', margin: '12px 0' }}>
            <div style={{ fontSize: 12, color: '#c3c2b7', fontWeight: 700 }}>모두 맞을 확률 (모델)</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#eef3f9', fontVariantNumeric: 'tabular-nums' }}>{pct(p)}</div>
          </div>
        )}

        <div style={{ fontSize: 11.5, color: '#c3c2b7', lineHeight: 1.6, background: 'rgba(57,135,229,.08)', border: '1px solid rgba(57,135,229,.25)', borderRadius: 10, padding: 11, margin: '12px 0 14px' }}>
          {legs.length > 1 ? <>경기를 더할수록 모두 맞을 확률은 낮아져요. </> : null}
          경기가 끝나면 맞음·틀림이 자동으로 채워져요. 이 앱에서는 베팅할 수 없어요.
        </div>
        {err && <div style={{ color: '#e66767', fontSize: 12, marginBottom: 10, textAlign: 'center' }}>{err}</div>}
        <button onClick={save} disabled={saving || !legs.length} style={{ width: '100%', border: 0, background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 14, padding: 14, borderRadius: 13, cursor: 'pointer', opacity: saving || !legs.length ? .6 : 1 }}>{saving ? '저장 중…' : legs.length > 1 ? '조합 저장' : '픽 저장'}</button>
      </div>
    </>
  );
}
