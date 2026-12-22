'use client';
// app/coach/pricing/page.tsx — 코치 멤버십 안내.
// 웹 카드 결제(SeedPay)는 중지 상태(lib/seedpay.ts). 다시 열 때는 git 이력의 SendPay 흐름을 참고.

export default function CoachPricing() {
  const ic = {
    signal: <path d="M3 12h4l3-8 4 16 3-8h4" />,
    clv: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /></>,
    report: <path d="M5 21V10M12 21V4M19 21v-7" />,
    record: <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />,
  };
  const feat = (icon: React.ReactNode, title: string, desc: string, last?: boolean) => (
    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '12px 0', borderBottom: last ? 'none' : '1px solid rgba(255,255,255,.06)' }}>
      <div style={{ width: 32, height: 32, flex: '0 0 auto', borderRadius: 9, display: 'grid', placeItems: 'center', background: 'rgba(57,135,229,.16)', border: '1px solid rgba(57,135,229,.32)', color: '#7fb4f5' }}>
        <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#eef3f9' }}>{title}</div>
        <div style={{ fontSize: 11.5, color: '#9fb0c4', marginTop: 2, lineHeight: 1.5 }}>{desc}</div>
      </div>
    </div>
  );

  return (
    <div style={{ padding: '18px 4px 24px' }}>
      <div style={{ marginBottom: 10 }}>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.2, color: '#7fb4f5', background: 'rgba(57,135,229,.14)', border: '1px solid rgba(57,135,229,.3)', padding: '3px 9px', borderRadius: 999 }}>PREMIUM</span>
      </div>
      <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: -.4, marginBottom: 6 }}>TrendCoach <span style={{ color: '#5aa0f0' }}>멤버십</span></div>
      <p style={{ fontSize: 13, color: '#aebccd', lineHeight: 1.6, marginBottom: 18 }}>매우 유력·유력 경기 전체와 내 픽 자동 채점, 성적표를 이용하세요.</p>

      <div style={{ position: 'relative', overflow: 'hidden', borderRadius: 20, border: '1px solid rgba(57,135,229,.35)', background: 'radial-gradient(120% 80% at 82% 0%, #1b2c46 0%, #141d2b 55%, #10151d 100%)', padding: '22px 20px', marginBottom: 16, boxShadow: '0 18px 44px rgba(0,0,0,.42)' }}>
        <div aria-hidden style={{ position: 'absolute', top: -70, right: -50, width: 220, height: 220, background: 'radial-gradient(circle, rgba(57,135,229,.32), transparent 68%)', filter: 'blur(4px)' }} />
        <div aria-hidden style={{ position: 'absolute', inset: 0, backgroundImage: 'url(/card-mesh.webp)', backgroundSize: 'cover', backgroundPosition: 'center', opacity: .16 }} />
        <div style={{ position: 'relative' }}>
          {feat(ic.signal, '유력 경기 전체 공개', '매우 유력 · 유력 경기의 픽과 모델 확률')}
          {feat(ic.clv, '내 픽 담기 · 자동 채점', '담아 둔 픽은 경기 후 맞음·틀림이 자동으로 채워져요')}
          {feat(ic.report, '등급·리그별 성적표', '단계별 적중률과 리그별 표본을 그대로 공개')}
          {feat(ic.record, '무제한 기록 · 전 리그', '전 경기 기록·보관 제한 없음', true)}

          <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,.1)' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: -.5 }}>₩9,900</span>
              <span style={{ fontSize: 12.5, color: '#8f9dae' }}>/월</span>
            </div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 10, fontSize: 11.5, fontWeight: 700, color: '#4bd14b', background: 'rgba(75,209,75,.12)', border: '1px solid rgba(75,209,75,.28)', padding: '5px 11px', borderRadius: 8 }}>
              <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 12v8H4v-8M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z" /></svg>
              프리미엄 회원 번들가 <b style={{ color: '#7ee87e' }}>₩6,900</b> 자동 적용
            </div>
          </div>

          <div role="status" style={{ marginTop: 16, padding: '14px 12px', borderRadius: 13, textAlign: 'center', fontSize: 14, fontWeight: 800, color: '#c8d6e6', background: 'rgba(255,255,255,.08)' }}>
            멤버십 결제를 준비하고 있어요
          </div>
        </div>
      </div>
      <p style={{ fontSize: 11, color: '#6b6a64', textAlign: 'center', lineHeight: 1.5 }}>베팅 서비스가 아닌 경기 분석 정보 구독이에요. 예측은 참고용이며 결과를 보장하지 않아요.</p>
    </div>
  );
}
