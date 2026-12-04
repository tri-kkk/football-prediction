'use client';
// app/coach/matches/page.tsx — 경기 화면: 리그 선택(즐겨찾기 칩 + 전체 리그 시트) + KSM 시그널 카드 목록 + 기록 추가 시트.
// 전체(ALL)를 한 번 받아 리그는 화면에서 거른다(비회원 맛보기도 리그별 1경기라 결과가 같음) → 리그 전환 즉시.
import { useEffect, useState } from 'react';
import { coachApi, MembershipError, AuthError, mainLoginUrl, type MatchSignal } from '@/lib/coachApi';
import { MatchCard, BetSheet, StatStrip, Skeleton, EmptyState, LoginRequired } from '../ui';
import { PullToRefresh } from '../PullToRefresh';
import { LeagueChipBar, LeagueSheet, useFavoriteLeagues, countByLeague } from '../leagues';


export default function MatchesPage() {
  const [league, setLeague] = useState('ALL');
  const [data, setData] = useState<{ member: boolean; matches: MatchSignal[] } | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'guest' | 'auth' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [sheet, setSheet] = useState<MatchSignal | null>(null);
  const [picker, setPicker] = useState(false);
  const [favs, toggleFav] = useFavoriteLeagues();

  const load = (silent = false) => {
    if (!silent) setState('loading');
    return coachApi.matches('ALL', silent) // 당겨서 새로고침(silent)이면 캐시 무시하고 갱신
      .then((r) => { setData(r); setState(r.member ? 'ok' : 'guest'); })
      .catch((e) => {
        if (e instanceof MembershipError) setState('guest');
        else if (e instanceof AuthError) setState('auth');
        else { setErr(e.message); setState('error'); }
      });
  };
  useEffect(() => { load(); }, []);
  const counts = data ? countByLeague(data.matches) : null;
  const shown = data ? (league === 'ALL' ? data.matches : data.matches.filter((m) => m.league === league)) : [];

  return (
    <PullToRefresh onRefresh={() => load(true)}>
      {(() => {
        const ms = shown;
        const withGap = ms.filter((m) => m.signal?.gap);
        const avgGap = withGap.length ? withGap.reduce((s, m) => s + Math.abs(m.signal!.gap!.pp), 0) / withGap.length : null;
        const saCount = ms.filter((m) => m.signal && (m.signal.grade === 'S' || m.signal.grade === 'A')).length;
        return <StatStrip title="다가오는 경기" stats={[
          { k: '경기', v: `${ms.length}` },
          { k: 'S·A 시그널', v: `${saCount}`, tone: 'blue' },
          { k: '평균 이견', v: avgGap != null ? `${avgGap.toFixed(1)}%p` : '—' },
        ]} help={
          <div style={{ fontSize: 11.5, color: '#aebccd', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div><b style={{ color: '#9cc4f4' }}>S·A 시그널</b> · 시그널 점수 상위 등급(S·A) 경기 수예요. 등급은 맞힐 확률이 아니라 시그널 강도예요.</div>
            <div><b style={{ color: '#e6e5df' }}>평균 이견</b> · KSM 모델과 시장(배당)이 본 확률 차이의 절대값 평균(%p)이에요. 이견이 크다고 유리한 건 아니에요. 모델이 맞을 수도, 시장이 맞을 수도 있어요.</div>
          </div>
        } />;
      })()}

      <LeagueChipBar selected={league} counts={counts} favs={favs} onSelect={setLeague} onOpen={() => setPicker(true)} />

      {state === 'loading' && <><Skeleton /><Skeleton /><Skeleton /></>}
      {state === 'auth' && <LoginRequired href={mainLoginUrl()} />}
      {state === 'error' && <p style={{ color: '#e66767', marginTop: 40, textAlign: 'center' }}>{err}</p>}

      {(state === 'ok' || state === 'guest') && data && (
        <>
          {shown.map((m, i) => <MatchCard key={m.matchId} m={m} member={data.member} onAdd={setSheet} index={i} />)}
          {!shown.length && (
            <EmptyState
              title="예정 경기가 없어요"
              sub={league === 'ALL' ? '새 일정이 올라오면 여기에 표시돼요. 잠시 후 다시 확인해 주세요.' : '이 리그는 지금 쉬어가는 중이에요. 다른 리그를 확인해 보세요.'}
              action={
                <div style={{ display: 'flex', gap: 8 }}>
                  {league !== 'ALL' && (
                    <button onClick={() => setLeague('ALL')} className="tc-press" style={{ border: '1px solid rgba(255,255,255,.12)', background: '#1a1a19', color: '#c3c2b7', fontWeight: 800, fontSize: 12.5, padding: '10px 16px', borderRadius: 11, cursor: 'pointer' }}>전체 리그 보기</button>
                  )}
                  <button onClick={() => load(true)} className="tc-press" style={{ border: 0, background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 12.5, padding: '10px 16px', borderRadius: 11, cursor: 'pointer' }}>새로고침</button>
                </div>
              }
            />
          )}
        </>
      )}
      {sheet && <BetSheet m={sheet} onClose={() => setSheet(null)} onSaved={() => load(true)} />}
      {picker && <LeagueSheet selected={league} counts={counts} favs={favs} onToggleFav={toggleFav} onPick={(c) => { setLeague(c); setPicker(false); }} onClose={() => setPicker(false)} />}
    </PullToRefresh>
  );
}
