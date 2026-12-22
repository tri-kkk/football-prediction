import type { Metadata } from 'next'
import './premium-redesign.css'
import TelegramPromoBanner from '../../components/TelegramPromoBanner'

const BASE_URL = 'https://www.trendsoccer.com'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  const isKo = locale === 'ko'

  const url = isKo ? `${BASE_URL}/premium` : `${BASE_URL}/${locale}/premium`

  const title = isKo
    ? '축구 픽과 AI 분석 | 트렌드사커'
    : 'Premium Match Analysis - TrendSoccer'

  const description = isKo
    ? '매일 오후 6시에 나오는 축구 픽과 지난 픽의 결과, 리그별 적중률을 봅니다. 통계는 참고 자료이며 결과를 보장하지 않습니다.'
    : 'AI-powered match analysis based on 4 seasons of data from the top 6 football leagues (Premier League, La Liga, Bundesliga, Serie A, Ligue 1, Champions League).'

  const keywords = isKo
    ? 'AI 축구 분석, 데이터 분석, 경기 분석, Soccer Analysis, Football Data Analysis, Match Analysis'
    : 'AI Football Analysis, Premium Match Analysis, Soccer Predictions, EPL Analysis, La Liga Predictions, Tactical Insights'

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: url,
      languages: {
        'ko-KR': `${BASE_URL}/premium`,
        'en-US': `${BASE_URL}/en/premium`,
        'x-default': `${BASE_URL}/premium`,
      },
    },
    openGraph: {
      title,
      description,
      locale: isKo ? 'ko_KR' : 'en_US',
      url,
    },
  }
}

export default async function PremiumLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  return (
    <>
      {locale !== 'ko' && <TelegramPromoBanner />}
      {children}
    </>
  )
}
