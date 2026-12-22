// lib/seedpay.ts
// 웹 카드 결제(SeedPay) 전원 스위치.
// 2026-12-22 중지: 2026-03-27 이후 카드 결제에 승인번호가 없다(승인 요청 단계 누락 의심).
// 다시 켜기 전에 콜백에 서명 검증과 서버 승인 요청을 반드시 넣을 것.
// 자세한 내용: 프로젝트 문서 claude/MEMBER_FLOW_FINDINGS_20261222.md
export const SEEDPAY_ENABLED = false

export const SEEDPAY_OFF_MESSAGE = '웹 결제를 잠시 멈췄습니다. Google Play 앱에서 결제해 주세요.'
export const COACH_OFF_MESSAGE = '멤버십 결제를 준비하고 있습니다.'
