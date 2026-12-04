'use client';
// app/coach/leagues.tsx — 경기 목록 리그 선택: 즐겨찾기 칩 줄 + 전체 리그 시트(지역 묶음·검색·경기 수).
// 앱(mobile/trendcoach .../domain/leagues.dart)과 같은 목록·지역·기본 즐겨찾기.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDragToClose } from './useDragToClose';

type Region = 'big5' | 'europe' | 'second' | 'asia' | 'americas' | 'africa';
export const REGIONS: { key: Region; label: string }[] = [
  { key: 'big5', label: '유럽 빅5' },
  { key: 'europe', label: '유럽 기타' },
  { key: 'second', label: '유럽 2부' },
  { key: 'asia', label: '아시아·오세아니아' },
  { key: 'americas', label: '미주' },
  { key: 'africa', label: '아프리카' },
];

export type LeagueInfo = { code: string; short: string; name: string; en: string; flag: string; region: Region };
const L = (code: string, short: string, name: string, en: string, flag: string, region: Region): LeagueInfo => ({ code, short, name, en, flag, region });

export const LEAGUE_CATALOG: LeagueInfo[] = [
  L('PL', 'EPL', '프리미어리그', 'Premier League', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'big5'),
  L('PD', '라리가', '라리가', 'La Liga', '🇪🇸', 'big5'),
  L('BL1', '분데스', '분데스리가', 'Bundesliga', '🇩🇪', 'big5'),
  L('SA', '세리에A', '세리에A', 'Serie A', '🇮🇹', 'big5'),
  L('FL1', '리그1', '리그1', 'Ligue 1', '🇫🇷', 'big5'),
  L('DED', '에레디비시', '에레디비시', 'Eredivisie', '🇳🇱', 'europe'),
  L('PPL', '프리메이라', '프리메이라리가', 'Primeira Liga', '🇵🇹', 'europe'),
  L('TSL', '튀르키예', '쉬페르리그', 'Super Lig', '🇹🇷', 'europe'),
  L('JPL', '벨기에', '벨기에 프로리그', 'Belgian Pro League', '🇧🇪', 'europe'),
  L('SPL', '스코틀랜드', '스코틀랜드 프리미어십', 'Scottish Premiership', '🏴󠁧󠁢󠁳󠁣󠁴󠁿', 'europe'),
  L('ABL', '오스트리아', '오스트리아 분데스리가', 'Austrian Bundesliga', '🇦🇹', 'europe'),
  L('SSL', '스위스', '스위스 슈퍼리그', 'Swiss Super League', '🇨🇭', 'europe'),
  L('DSL', '덴마크', '덴마크 수페르리가', 'Danish Superliga', '🇩🇰', 'europe'),
  L('GSL', '그리스', '그리스 슈퍼리그', 'Greek Super League', '🇬🇷', 'europe'),
  L('ELC', '챔피언십', '챔피언십', 'Championship', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'second'),
  L('SB', '세리에B', '세리에B', 'Serie B', '🇮🇹', 'second'),
  L('FL2', '리그2', '리그2', 'Ligue 2', '🇫🇷', 'second'),
  L('BL2', '분데스2', '분데스리가2', '2. Bundesliga', '🇩🇪', 'second'),
  L('SD', '라리가2', '라리가2', 'La Liga 2', '🇪🇸', 'second'),
  L('KL1', 'K리그1', 'K리그1', 'K League 1', '🇰🇷', 'asia'),
  L('KL2', 'K리그2', 'K리그2', 'K League 2', '🇰🇷', 'asia'),
  L('J1', 'J1', 'J1리그', 'J1 League', '🇯🇵', 'asia'),
  L('J2', 'J2', 'J2리그', 'J2 League', '🇯🇵', 'asia'),
  L('CSL', '중국', '중국 슈퍼리그', 'Chinese Super League', '🇨🇳', 'asia'),
  L('SAL', '사우디', '사우디 프로리그', 'Saudi Pro League', '🇸🇦', 'asia'),
  L('ALG', 'A리그', 'A리그', 'A-League', '🇦🇺', 'asia'),
  L('MLS', 'MLS', 'MLS', 'MLS', '🇺🇸', 'americas'),
  L('LMX', '리가MX', '리가 MX', 'Liga MX', '🇲🇽', 'americas'),
  L('BSA', '브라질', '브라질 세리에A', 'Brasileirão', '🇧🇷', 'americas'),
  L('ARG', '아르헨티나', '아르헨티나 리가', 'Liga Profesional', '🇦🇷', 'americas'),
  L('EGY', '이집트', '이집트 프리미어리그', 'Egyptian Premier League', '🇪🇬', 'africa'),
  L('RSA', '남아공', '남아공 프리미어리그', 'South African Premiership', '🇿🇦', 'africa'),
  L('MAR', '모로코', '모로코 보톨라', 'Botola Pro', '🇲🇦', 'africa'),
];
const BY_CODE: Record<string, LeagueInfo> = Object.fromEntries(LEAGUE_CATALOG.map((l) => [l.code, l]));
export const DEFAULT_FAVORITES = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'KL1'];

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');
export const leagueMatches = (l: LeagueInfo, q: string) => {
  const n = norm(q);
  return !n || [l.code, l.short, l.name, l.en].some((t) => norm(t).includes(n));
};

const FAV_KEY = 'coach_fav_leagues';
/** 즐겨찾기 리그(이 브라우저에만 저장). 한 번도 고르지 않았으면 기본값. */
export function useFavoriteLeagues(): [string[], (code: string) => void] {
  const [favs, setFavs] = useState<string[]>(DEFAULT_FAVORITES);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavs((JSON.parse(raw) as string[]).filter((c) => BY_CODE[c]));
    } catch { /* 저장소 불가 시 기본값 */ }
  }, []);
  const toggle = (code: string) => setFavs((cur) => {
    const set = new Set(cur);
    if (!set.delete(code)) set.add(code);
    const next = LEAGUE_CATALOG.filter((l) => set.has(l.code)).map((l) => l.code); // 목록 순서 유지
    try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch { /* noop */ }
    return next;
  });
  return [favs, toggle];
}

export const countByLeague = (ms: { league: string }[]) => {
  const c: Record<string, number> = {};
  for (const m of ms) c[m.league] = (c[m.league] || 0) + 1;
  return c;
};

const chipStyle = (on: boolean, empty: boolean): React.CSSProperties => ({
  flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 5,
  border: `1px solid ${on ? '#383835' : 'rgba(255,255,255,.1)'}`, background: on ? '#232320' : '#1a1a19',
  color: on ? '#fff' : empty ? '#5f5e59' : '#898781', fontWeight: 700, fontSize: 12.5, padding: '8px 12px', borderRadius: 11, cursor: 'pointer',
});
const Num = ({ n, on }: { n?: number; on: boolean }) =>
  n == null ? null : <span style={{ color: on ? '#c3c2b7' : '#6e6d68', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{n}</span>;

/** 상단 줄: 전체 · (즐겨찾기 밖에서 고른 리그) · 즐겨찾기 | 오른쪽 고정 "리그" 버튼 */
export function LeagueChipBar({ selected, counts, favs, onSelect, onOpen }: {
  selected: string; counts: Record<string, number> | null; favs: string[]; onSelect: (c: string) => void; onOpen: () => void;
}) {
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;
  const codes = [...(selected !== 'ALL' && !favs.includes(selected) ? [selected] : []), ...favs];
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  useEffect(() => { refs.current[selected]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, [selected]);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 0 4px', marginBottom: 10 }}>
      <div className="tc-snap tc-hidebar" style={{ display: 'flex', gap: 7, overflowX: 'auto', flex: 1, minWidth: 0, paddingRight: 18, WebkitMaskImage: 'linear-gradient(90deg,#000 calc(100% - 22px),transparent)', maskImage: 'linear-gradient(90deg,#000 calc(100% - 22px),transparent)' }}>
        <button ref={(el) => { refs.current.ALL = el; }} onClick={() => onSelect('ALL')} style={chipStyle(selected === 'ALL', false)}>전체 <Num n={total} on={selected === 'ALL'} /></button>
        {codes.map((c) => {
          const l = BY_CODE[c]; if (!l) return null;
          const n = counts ? counts[c] || 0 : undefined;
          return (
            <button key={c} ref={(el) => { refs.current[c] = el; }} onClick={() => onSelect(c)} style={chipStyle(selected === c, n === 0)}>
              <span aria-hidden>{l.flag}</span>{l.short} <Num n={n} on={selected === c} />
            </button>
          );
        })}
      </div>
      <button onClick={onOpen} aria-label="전체 리그에서 고르기" style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 6, border: '1px solid rgba(57,135,229,.35)', background: 'rgba(57,135,229,.10)', color: '#9cc4f4', fontWeight: 800, fontSize: 12.5, padding: '8px 12px', borderRadius: 11, cursor: 'pointer' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
        리그 {LEAGUE_CATALOG.length}
      </button>
    </div>
  );
}

/** 전체 리그 시트: 검색 · 지역 묶음 · 경기 수 · ★ 고정. 행을 누르면 그 리그로. */
export function LeagueSheet({ selected, counts, favs, onToggleFav, onPick, onClose }: {
  selected: string; counts: Record<string, number> | null; favs: string[];
  onToggleFav: (c: string) => void; onPick: (c: string) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const { dragHandlers, sheetStyle } = useDragToClose(onClose);
  const total = counts ? Object.values(counts).reduce((a, b) => a + b, 0) : undefined;
  const hits = LEAGUE_CATALOG.filter((l) => leagueMatches(l, q));

  const row = (key: string, flag: string, name: string, n: number | undefined, fav?: boolean) => {
    const on = selected === key, empty = n === 0;
    return (
      <div key={key} onClick={() => onPick(key)} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 46, padding: '0 6px 0 10px', borderRadius: 11, cursor: 'pointer', background: on ? 'rgba(57,135,229,.12)' : 'transparent' }}>
        <span aria-hidden style={{ width: 24, fontSize: 17 }}>{flag}</span>
        <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14, fontWeight: on ? 800 : 600, color: empty ? '#6e6d68' : '#e8e7e0' }}>{name}</span>
        {n != null && <span style={{ fontSize: 12, color: empty ? '#6e6d68' : '#c3c2b7', fontVariantNumeric: 'tabular-nums' }}>{empty ? '경기 없음' : `${n}경기`}</span>}
        {on && <span aria-hidden style={{ color: '#5aa0f0', fontWeight: 900 }}>✓</span>}
        {fav === undefined ? <span style={{ width: 36 }} /> : (
          <button onClick={(e) => { e.stopPropagation(); onToggleFav(key); }} aria-label={fav ? '칩에서 빼기' : '칩에 고정'} style={{ width: 36, height: 36, border: 0, background: 'transparent', cursor: 'pointer', fontSize: 18, color: fav ? '#e5a93a' : '#5f5e59' }}>{fav ? '★' : '☆'}</button>
        )}
      </div>
    );
  };

  const content = (
    <>
      <div onClick={onClose} className="tc-scrim" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.55)', zIndex: 45 }} />
      <div className="tc-sheet" role="dialog" aria-label="리그 선택" style={{ position: 'fixed', left: 0, right: 0, bottom: 0, maxWidth: 480, margin: '0 auto', zIndex: 46, background: '#1a1a19', color: '#fff', fontFamily: 'system-ui, "Malgun Gothic", sans-serif', borderRadius: '22px 22px 0 0', borderTop: '1px solid rgba(255,255,255,.1)', padding: '14px 12px 0', height: '82%', display: 'flex', flexDirection: 'column', ...sheetStyle }}>
        <div {...dragHandlers} style={{ padding: '2px 0 12px', touchAction: 'none', cursor: 'grab' }}><div style={{ width: 40, height: 4, borderRadius: 2, background: '#383835', margin: '0 auto' }} /></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px 10px' }}>
          <div style={{ fontSize: 16, fontWeight: 800 }}>리그 선택</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 11.5, color: '#898781' }}>★ 누르면 위 칩에 고정</span>
            <button onClick={onClose} aria-label="닫기" style={{ width: 30, height: 30, border: '1px solid rgba(255,255,255,.1)', borderRadius: 9, background: '#232320', color: '#fff', cursor: 'pointer' }}>✕</button>
          </div>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="리그·나라 검색" style={{ background: '#232320', border: '1px solid rgba(255,255,255,.1)', borderRadius: 12, padding: '11px 13px', color: '#fff', fontSize: 15, marginBottom: 6 }} />
        <div style={{ overflowY: 'auto', flex: 1, paddingBottom: 24 }}>
          {!q && row('ALL', '🌐', '전체 리그', total)}
          {!hits.length && <p style={{ textAlign: 'center', color: '#898781', fontSize: 13, marginTop: 36 }}>맞는 리그가 없어요.</p>}
          {REGIONS.map((r) => {
            const ls = hits.filter((l) => l.region === r.key);
            if (!ls.length) return null;
            return (
              <div key={r.key}>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#898781', letterSpacing: .4, padding: '14px 10px 4px' }}>{r.label}</div>
                {ls.map((l) => row(l.code, l.flag, l.name, counts ? counts[l.code] || 0 : undefined, favs.includes(l.code)))}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
  return typeof document !== 'undefined' ? createPortal(content, document.body) : null;
}
