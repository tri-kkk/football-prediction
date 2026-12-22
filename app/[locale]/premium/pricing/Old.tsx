'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { Link } from '@/i18n/navigation'
import { useLanguage } from '../../../contexts/LanguageContext'
import { track } from '../../../../lib/analytics'

// 웹 카드 결제(SeedPay)는 중지 상태(lib/seedpay.ts). 결제는 Google Play 앱에서만 받는다.
const playUrl = (medium: string) =>
  `https://play.google.com/store/apps/details?id=com.trendsoccer.app&referrer=${encodeURIComponent(`utm_source=web&utm_medium=${medium}`)}`

export default function PricingPage() {
  const { language } = useLanguage()
  const isKo = language === 'ko'
  const { data: session } = useSession()
  // 📊 AI 적중률 (신뢰 요소) — best-effort
  const [accuracy, setAccuracy] = useState<number | null>(null)

  // 적중률 — 비차단 + 5초 타임아웃
  useEffect(() => {
    let cancel = false
    ;(async () => {
      try {
        const c = new AbortController()
        const id = setTimeout(() => c.abort(), 5000)
        const res = await fetch('/api/accuracy-stats', { signal: c.signal }).then((r) => r.json())
        clearTimeout(id)
        const acc =
          res?.accuracy ?? res?.overall?.accuracy ?? res?.pickAccuracy ?? res?.stats?.accuracy ?? null
        if (!cancel && typeof acc === 'number') setAccuracy(Math.round(acc))
      } catch {
        /* noop */
      }
    })()
    return () => {
      cancel = true
    }
  }, [])

  const isPremium = (session?.user as any)?.tier === 'premium'
  // 체험 중이거나 7일 안에 끝나면 이어서 볼 방법을 보여 준다
  const premiumUntil = (session?.user as any)?.premiumExpiresAt
  const endsSoon = !!premiumUntil && new Date(premiumUntil).getTime() - Date.now() <= 7 * 24 * 60 * 60 * 1000

  const plans = {
    monthly: {
      price: language === 'ko' ? 4900 : 3.99,
      priceDisplay: language === 'ko' ? '₩4,900' : '$3.99',
      period: language === 'ko' ? '/월' : '/mo',
    },
    quarterly: {
      price: language === 'ko' ? 9900 : 7.99,
      priceDisplay: language === 'ko' ? '₩9,900' : '$7.99',
      period: language === 'ko' ? '/3개월' : '/3mo',
      monthlyEquivalent: language === 'ko' ? '₩3,300' : '$2.66',
    },
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] text-white">
      <main className="mx-auto max-w-4xl px-4 py-8 md:py-12">
        {/* 이미 프리미엄인 경우 */}
        {isPremium && !endsSoon ? (
          <div className="py-20 text-center">
            <div className="mb-4 text-5xl">✅</div>
            <h1 className="mb-4 text-2xl font-bold text-emerald-400">
              {isKo ? '이미 프리미엄 회원입니다!' : 'You are already Premium!'}
            </h1>
            <Link
              href="/premium"
              className="inline-block rounded-lg bg-emerald-500 px-6 py-3 font-medium text-white transition-colors hover:bg-emerald-600"
            >
              {isKo ? '프리미엄 리포트 보기' : 'View Premium Picks'}
            </Link>
          </div>
        ) : (
          <>
            {/* 헤더 */}
            <div className="mb-8 text-center">
              <span className="text-sm font-medium tracking-wider text-emerald-400">PREMIUM</span>
              <h1 className="mb-3 mt-2 text-3xl font-bold md:text-4xl">
                <span className="text-white">{isKo ? '트렌드사커' : 'TrendSoccer'}</span>
                <br />
                <span className="bg-gradient-to-r from-emerald-400 to-[#A3FF4C] bg-clip-text text-transparent">
                  {isKo ? '프리미엄 리포트' : 'Premium Picks'}
                </span>
              </h1>
              <p className="text-gray-400">
                {isKo
                  ? '축구 6대 리그 + 야구 KBO·MLB·NPB AI 분석'
                  : 'Football 6 Leagues + Baseball KBO·MLB·NPB AI Analysis'}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                {isKo
                  ? '매일 갱신 · 확신 있을 때만 · 하나의 구독으로 모두 이용'
                  : 'Updated daily · Only when confident · All-in-one subscription'}
              </p>

              {/* 신뢰 요소 — 적중률 (있을 때만) */}
              {accuracy != null && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/[0.08] px-4 py-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="text-[13px] text-gray-300">
                    {isKo ? '최근 AI 예측 적중률' : 'Recent AI hit rate'}{' '}
                    <b className="text-emerald-400">{accuracy}%</b>
                  </span>
                </div>
              )}
            </div>

            {/* 가격 카드 2개 - 나란히 */}
            <div className="mx-auto mb-10 grid max-w-2xl gap-4 md:grid-cols-2">
              {/* 월간 */}
              <div className="rounded-2xl border-2 border-gray-700 bg-[#1a1a1a] p-6 text-left">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm text-gray-400">{isKo ? '월간' : 'Monthly'}</span>
                </div>
                <div className="text-3xl font-bold text-white">
                  {plans.monthly.priceDisplay}
                  <span className="text-lg font-normal text-gray-400">{plans.monthly.period}</span>
                </div>
              </div>

              {/* 3개월 */}
              <div className="relative rounded-2xl border-2 border-[#A3FF4C] bg-[#A3FF4C]/10 p-6 text-left">
                {/* 할인 뱃지 */}
                <div className="absolute -top-3 right-4 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-black">
                  -33%
                </div>

                <div className="mb-4 flex items-center justify-between">
                  <span className="text-sm text-gray-400">{isKo ? '3개월' : 'Quarterly'}</span>
                </div>
                <div className="text-3xl font-bold text-white">
                  {plans.quarterly.priceDisplay}
                  <span className="text-lg font-normal text-gray-400">{plans.quarterly.period}</span>
                </div>
                <div className="mt-1 text-sm text-emerald-400">
                  {isKo
                    ? `월 ${plans.quarterly.monthlyEquivalent} (1개월 무료)`
                    : `${plans.quarterly.monthlyEquivalent}/mo (1 month free)`}
                </div>
              </div>
            </div>

            {/* 결제: Google Play 앱 */}
            <div className="mx-auto mb-4 max-w-2xl rounded-2xl bg-[#1a1a1a] p-6 md:flex md:items-center md:gap-8 md:p-8">
              <div className="flex-1">
                <h2 className="text-xl font-bold text-white md:text-2xl">
                  {isKo ? '결제는 앱에서 할 수 있어요' : 'Subscribe in our Android app'}
                </h2>
                <ol className="mt-4 space-y-2 text-[15px] text-gray-300">
                  {(isKo
                    ? [
                        'Google Play에서 트렌드사커 앱을 설치하세요.',
                        '웹과 같은 계정으로 로그인하세요.',
                        '앱에서 프리미엄을 결제하면 웹에서도 바로 열려요.',
                      ]
                    : [
                        'Install TrendSoccer from Google Play.',
                        'Sign in with the same account you use here.',
                        'Subscribe in the app. Premium opens on the web too.',
                      ]
                  ).map((text, i) => (
                    <li key={i} className="flex gap-3">
                      <b className="text-[#A3FF4C]">{i + 1}</b>
                      <span>{text}</span>
                    </li>
                  ))}
                </ol>
                <a
                  href={playUrl('pricing')}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track.premiumCtaClicked('pricing_google_play')}
                  className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#A3FF4C] to-emerald-400 px-6 py-4 text-lg font-bold text-black transition-all hover:brightness-105"
                >
                  {isKo ? 'Google Play에서 앱 받기' : 'Get the app on Google Play'}
                </a>
                <p className="mt-3 text-[13px] leading-relaxed text-gray-400">
                  {isKo
                    ? '지금은 안드로이드 앱에서만 결제할 수 있어요. 앱 구독은 자동으로 갱신되며, Google Play에서 언제든 해지할 수 있어요.'
                    : 'Payment is currently available on Android only. The final price is shown in Google Play. Subscriptions renew automatically and can be cancelled in Google Play at any time.'}
                </p>
                {isPremium && (
                  <p className="mt-2 text-[13px] leading-relaxed text-gray-400">
                    {isKo
                      ? '앱 구독은 결제한 날부터 시작해요. 이미 앱에서 구독 중이라면 다시 결제하지 않아도 돼요.'
                      : 'App subscriptions start on the day you pay. If you already subscribe in the app, there is no need to pay again.'}
                  </p>
                )}
              </div>
              <div className="hidden text-center md:block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/qr-google-play.svg"
                  alt={isKo ? 'Google Play 앱 설치 QR 코드' : 'QR code to install the app from Google Play'}
                  width={168}
                  height={168}
                  className="h-[168px] w-[168px] rounded-lg"
                />
                <p className="mt-2 text-[13px] text-gray-400">{isKo ? '휴대폰으로 찍어 설치' : 'Scan with your phone'}</p>
              </div>
            </div>

            {/* 프리미엄 혜택 */}
            <div className="mx-auto mb-12 mt-8 max-w-2xl">
              <h3 className="mb-4 text-center font-bold text-white">
                {isKo ? '프리미엄 전용 혜택' : 'Premium Benefits'}
              </h3>

              <div className="space-y-4 rounded-xl bg-[#1a1a1a] p-6">
                {[
                  {
                    icon: '⚽',
                    title: isKo ? '축구 AI 프리미엄 리포트' : 'Football AI Premium Picks',
                    desc: isKo ? '6대 리그 엄선 경기 데이터 분석' : 'Top 6 league curated match analysis',
                  },
                  {
                    icon: '⚾',
                    title: isKo ? '야구 AI 프리미엄 리포트' : 'Baseball AI Premium Picks',
                    desc: isKo ? 'KBO·MLB·NPB 경기 데이터 분석' : 'KBO·MLB·NPB match analysis',
                  },
                  {
                    icon: '⏰',
                    title: isKo ? '24시간 선공개' : '24h Early Access',
                    desc: isKo ? '분석을 남들보다 먼저 확인' : 'Get predictions before others',
                  },
                  {
                    icon: '📊',
                    title: isKo ? '상세 AI 분석 리포트' : 'Detailed AI Analysis Report',
                    desc: isKo ? '팀 전력, 상대전적, 세이버메트릭스' : 'Team stats, H2H, sabermetrics',
                  },
                  {
                    icon: '🚫',
                    title: isKo ? '광고 완전 제거' : 'Ad-free Experience',
                    desc: isKo ? '깔끔한 화면으로 분석에 집중' : 'Clean interface, no distractions',
                  },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-4">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-[#A3FF4C]/10">
                      <span className="text-lg">{item.icon}</span>
                    </div>
                    <div>
                      <div className="font-medium text-white">{item.title}</div>
                      <div className="text-sm text-gray-500">{item.desc}</div>
                    </div>
                    <span className="ml-auto text-emerald-400">✔</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
