'use client';
// app/coach/settings/page.tsx — 설정: 멤버십 상태 · (회원)알림 · 계정. 뱅크롤·단위 베팅은 픽 전용 전환으로 없앴다(NextAuth 세션 기반). 네이티브 그룹 리스트.
import { useEffect, useState } from 'react';
import { useSession, signOut } from 'next-auth/react';
import { coachApi, MembershipError, mainLoginUrl, type MeRes } from '@/lib/coachApi';
import { PageTitle, Skeleton } from '../ui';
import { showToast } from '../toast';
import { enablePush, disablePush, pushSupported } from '../pushClient';
import { haptic } from '../haptic';

const Section = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#8b8a84', letterSpacing: .5, margin: '22px 4px 9px' }}>{children}</div>
);
const Group = ({ children }: { children: React.ReactNode }) => (
  <div style={{ background: '#161615', border: '1px solid rgba(255,255,255,.07)', borderRadius: 14, overflow: 'hidden' }}>{children}</div>
);
const div = 'rgba(255,255,255,.06)';

function Switch({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button onClick={() => { haptic(); onClick(); }} aria-pressed={on} role="switch" aria-checked={on} className="tc-press" style={{ WebkitAppearance: 'none', appearance: 'none', WebkitTapHighlightColor: 'transparent', width: 46, height: 28, borderRadius: 999, border: on ? '1px solid rgba(57,135,229,.9)' : '1px solid rgba(255,255,255,.12)', background: on ? '#3987e5' : '#2e2e2b', padding: 0, position: 'relative', cursor: 'pointer', flex: '0 0 auto', transition: 'background .18s, border-color .18s' }}>
      <span style={{ position: 'absolute', top: 3, left: on ? 22 : 3, width: 21, height: 21, borderRadius: '50%', background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,.4)', transition: 'left .18s' }} />
    </button>
  );
}
// 모듈 레벨 정의 — 부모 리렌더마다 재정의되면 input이 remount돼 포커스가 날아감(입력 끊김) 방지.
function ToggleRow({ label, sub, on, onClick, last }: { label: string; sub: string; on: boolean; onClick: () => void; last?: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px', borderBottom: last ? 'none' : `1px solid ${div}` }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: '#898781', marginTop: 3, lineHeight: 1.45 }}>{sub}</div>}
      </div>
      <Switch on={on} onClick={onClick} />
    </div>
  );
}

const TG = '#ffd451', TB = '#7fb4f5';
function TierStatusRow({ tone, title, tag, expiresAt, last }: { tone: 'gold' | 'blue'; title: string; tag: string; expiresAt: string | null; last?: boolean }) {
  const c = tone === 'gold' ? TG : TB;
  const days = expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 86400000)) : null;
  const dstr = expiresAt ? (() => { const d = new Date(expiresAt); const p = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; })() : '—';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '13px 14px', borderBottom: last ? 'none' : `1px solid ${div}` }}>
      <span style={{ width: 11, height: 11, transform: 'rotate(45deg)', borderRadius: 2, background: tone === 'gold' ? 'linear-gradient(135deg,#ffe07a,#f5b70e)' : 'linear-gradient(135deg,#8fc0ff,#3d82e6)', flex: '0 0 auto' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
          {title}
          <span style={{ fontSize: 9, fontWeight: 800, padding: '2px 7px', borderRadius: 999, color: c, background: tone === 'gold' ? 'rgba(245,197,24,.13)' : 'rgba(57,135,229,.15)', border: `1px solid ${c}44` }}>{tag}</span>
        </div>
        <div style={{ fontSize: 11, color: '#898781', marginTop: 3 }}>만료 {dstr}{days != null ? ` · ${days}일 남음` : ''}</div>
      </div>
      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, fontWeight: 800, color: '#4bd14b', flex: '0 0 auto' }}>
        <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#4bd14b', boxShadow: '0 0 6px #4bd14b' }} />이용중
      </span>
    </div>
  );
}

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const [member, setMember] = useState<boolean | null>(null);
  const [me, setMe] = useState<MeRes | null>(null);
  const [notifySettle, setNotifySettle] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setNotifySettle(localStorage.getItem('coach_notify_settle') !== '0');
    }
  }, []);
  useEffect(() => {
    if (status === 'loading') return;
    if (status !== 'authenticated') { setMember(false); setMe(null); return; }
    coachApi.dashboard().then(() => setMember(true)).catch((e) => setMember(e instanceof MembershipError ? false : null));
    coachApi.me().then(setMe).catch(() => setMe(null));
  }, [status]);

  const toggleSettle = async () => {
    const v = !notifySettle;
    if (v) {
      if (!pushSupported()) { showToast('이 기기/브라우저는 푸시를 지원하지 않아요', 'err'); return; }
      const ok = await enablePush();
      if (!ok) { showToast('알림 권한이 필요해요', 'err'); return; }
      setNotifySettle(true); localStorage.setItem('coach_notify_settle', '1'); showToast('알림을 켰어요');
    } else {
      await disablePush();
      setNotifySettle(false); localStorage.setItem('coach_notify_settle', '0');
    }
  };

  const authed = status === 'authenticated';
  const isMember = authed && member === true;
  const loading = status === 'loading' || (status === 'authenticated' && member === null);

  return (
    <>
      <PageTitle title="설정" sub="멤버십 · 알림 · 계정" />

      {loading ? (
        <div className="tc-fade">
          <Section>멤버십</Section>
          <Skeleton h={62} />
          <Section>알림</Section>
          <Skeleton h={116} />
          <Section>계정</Section>
          <Skeleton h={62} />
        </div>
      ) : (
      <>
      <Section>멤버십</Section>
      {/* 두 등급 상태: 메인 프리미엄(골드) · 코치 플랜(블루) */}
      {me && (me.ts.active || me.coach.active) && (
        <div style={{ marginBottom: (me.coach.active) ? 0 : 10 }}>
          <Group>
            {me.ts.active && <TierStatusRow tone="gold" title="트렌드사커 프리미엄" tag="메인" expiresAt={me.ts.expiresAt} last={!me.coach.active} />}
            {me.coach.active && <TierStatusRow tone="blue" title="코치 플랜" tag="코치" expiresAt={me.coach.expiresAt} last />}
          </Group>
        </div>
      )}
      {isMember ? null : (
        <div style={{ position: 'relative', overflow: 'hidden', background: 'radial-gradient(120% 90% at 85% 0%, #1b2c46 0%, #141d2b 60%, #10151d 100%)', border: '1px solid rgba(57,135,229,.35)', borderRadius: 16, padding: '18px 16px', boxShadow: '0 12px 30px rgba(0,0,0,.35)' }}>
          <div aria-hidden style={{ position: 'absolute', top: -60, right: -40, width: 180, height: 180, background: 'radial-gradient(circle, rgba(57,135,229,.3), transparent 68%)', filter: 'blur(4px)' }} />
          <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/card-mesh.webp)', backgroundSize: 'cover', backgroundPosition: 'center', opacity: .14 }} />
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: 1, color: '#7fb4f5', background: 'rgba(57,135,229,.14)', border: '1px solid rgba(57,135,229,.3)', padding: '2px 8px', borderRadius: 999 }}>PREMIUM</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: '#fff' }}>TrendCoach 멤버십</span>
            </div>
            <div style={{ display: 'grid', gap: 8, marginBottom: 14 }}>
              {['매우 유력 · 유력 경기 전체 공개', '내 픽 담기 · 자동 채점', '등급·리그별 성적표'].map((t, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#dbe4ef' }}>
                  <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#4bd14b" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 auto' }}><path d="M20 6 9 17l-5-5" /></svg>
                  {t}
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 7, marginBottom: 12 }}>
              <span style={{ fontSize: 21, fontWeight: 800, color: '#fff' }}>₩9,900</span>
              <span style={{ fontSize: 11, color: '#8f9dae' }}>/월</span>
              <span style={{ fontSize: 11, color: '#7ee87e', fontWeight: 700, marginLeft: 'auto' }}>프리미엄 회원 ₩6,900</span>
            </div>
            <a href="/coach/pricing" className="tc-press" style={{ display: 'block', textAlign: 'center', background: 'linear-gradient(180deg,#4491ea,#2f74d0)', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 12, borderRadius: 11, textDecoration: 'none', boxShadow: '0 6px 16px rgba(41,120,220,.34)' }}>멤버십 시작하기</a>
          </div>
        </div>
      )}

      {isMember && (
        <>
          <Section>알림</Section>
          <Group>
            <ToggleRow label="내 픽 결과 알림" sub="담아 둔 픽의 경기가 끝나면 맞음·틀림을 알려드려요" on={notifySettle} onClick={toggleSettle} last />
          </Group>
        </>
      )}

      <Section>계정</Section>
      {authed ? (
        <>
          <Group>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px' }}>
              <span style={{ fontSize: 13.5, fontWeight: 600, flex: '0 0 auto' }}>로그인</span>
              <span style={{ fontSize: 12.5, color: '#8f8d85', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{session?.user?.email || 'TrendSoccer 계정'}</span>
            </div>
          </Group>
          <div style={{ height: 9 }} />
          <Group>
            <button onClick={() => signOut({ callbackUrl: '/coach' })} className="tc-press" style={{ width: '100%', border: 0, background: 'transparent', color: '#e66767', fontWeight: 800, fontSize: 13.5, padding: 15, cursor: 'pointer' }}>로그아웃</button>
          </Group>
        </>
      ) : (
        <a href={mainLoginUrl()} style={{ display: 'block', textAlign: 'center', background: '#3987e5', color: '#fff', fontWeight: 800, fontSize: 13.5, padding: 13, borderRadius: 13, textDecoration: 'none' }}>TrendSoccer 계정으로 로그인</a>
      )}
      <p style={{ fontSize: 11, color: '#6b6a64', textAlign: 'center', marginTop: 16, lineHeight: 1.5 }}>계정은 TrendSoccer와 공유돼요 (.trendsoccer.com).</p>
      </>
      )}
    </>
  );
}
