'use client';
// app/coach/matches/page.tsx — 경기 화면: 리그 선택(즐겨찾기 칩 + 전체 리그 시트) + 유력 경기(픽) 카드 목록 + 내 픽 담기.
// 회원제: 비회원은 잠금 안내만(성적표·멤버십). 회원은 킥오프 72시간 전 공개·고정된 픽. 전체(ALL)를 받아 리그는 화면에서 거른다.
import { useEffect, useState } from 'react';
import { coachApi, MembershipError, AuthError, mainLoginUrl, type MatchSignal } from '@/lib/coachApi';
import { MatchCard, StatStrip, Skeleton, EmptyState, LoginRequired, PicksLocked, revealStr } from '../ui';
import { PullToRefresh } from '../PullToRefresh';
import { LeagueChipBar, LeagueSheet, useFavoriteLeagues, countByLeague } from '../leagues';


export default function MatchesPage() {
  const [league, setLeague] = useState('ALL');
  const [data, setData] = useState<{ member: boolean; matches: MatchSignal[]; revealHours?: number; nextRevealAt?: string | null } | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'guest' | 'auth' | 'error'>('loading');
  const [err, setErr] = useState('');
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
  // 공개 픽(매우 유력·유력)만 보여 준다. 매우 유력 먼저, 같은 단계는 시작 시간순.
  const picks = data ? data.matches.filter((m) => m.pick?.tier) : [];
  const counts = data ? countByLeague(picks) : null;
  const shown = (league === 'ALL' ? picks : picks.filter((m) => m.league === league))
    .slice().sort((a, b) => (a.pick!.tier === b.pick!.tier ? 0 : a.pick!.tier === 'strong' ? -1 : 1) || new Date(a.kickoff).getTime() - new Date(b.kickoff).getTime());

  if (state === 'guest') {
    return (
      <PullToRefresh onRefresh={() => load(true)}>
        <PicksLocked revealHours={data?.revealHours ?? 72} />
      </PullToRefresh>
    );
  }

  return (
    <PullToRefresh onRefresh={() => load(true)}>
      {(() => {
        const strong = shown.filter((m) => m.pick?.tier === 'strong').length;
        return <StatStrip title="다가오는 유력 경기" stats={[
          { k: '공개 픽', v: `${shown.length}` },
          { k: '매우 유력', v: `${strong}`, tone: 'blue' },
          { k: '유력', v: `${shown.length - strong}` },
        ]} help={
          <div style={{ fontSize: 11.5, color: '#aebccd', lineHeight: 1.6, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div><b style={{ color: '#9cc4f4' }}>매우 유력</b> · 모델이 한쪽 승리를 72% 이상으로 본 경기예요.</div>
            <div><b style={{ color: '#e6e5df' }}>유력</b> · 65~72%로 본 경기예요. 정확도가 낮거나 표본이 적은 참고 리그에서는 매우 유력만 공개해요.</div>
            <div>경기 시작 {data?.revealHours ?? 72}시간 전에 공개되고, 공개한 픽은 바뀌지 않아요. 그 픽 그대로 채점해요.</div>
            <div>배당과 상관없이 이길 쪽만 골라요. 지나간 픽 결과는 <a href="/coach/record" style={{ color: '#9cc4f4' }}>성적표</a>에서 모두 볼 수 있어요.</div>
          </div>
        } />;
      })()}

      <LeagueChipBar selected={league} counts={counts} favs={favs} onSelect={setLeague} onOpen={() => setPicker(true)} />

      {state === 'loading' && <><Skeleton /><Skeleton /><Skeleton /></>}
      {state === 'auth' && <LoginRequired href={mainLoginUrl()} />}
      {state === 'error' && <p style={{ color: '#e66767', marginTop: 40, textAlign: 'center' }}>{err}</p>}

      {state === 'ok' && data && (
        <>
          {shown.map((m, i) => <MatchCard key={m.matchId} m={m} member={data.member} index={i} />)}
          {!shown.length && (
            <EmptyState
              title={league === 'ALL' ? '지금 공개된 유력 경기가 없어요' : '이 리그에는 공개된 경기가 없어요'}
              sub={league === 'ALL'
                ? (data.nextRevealAt ? `다음 공개 예정: ${revealStr(data.nextRevealAt)}. 경기 시작 ${data.revealHours ?? 72}시간 전에 열려요.` : `경기 시작 ${data.revealHours ?? 72}시간 전에 기준을 넘는 경기가 공개돼요.`)
                : '다른 리그를 확인해 보세요.'}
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
      {picker && <LeagueSheet selected={league} counts={counts} favs={favs} onToggleFav={toggleFav} onPick={(c) => { setLeague(c); setPicker(false); }} onClose={() => setPicker(false)} />}
    </PullToRefresh>
  );
}
