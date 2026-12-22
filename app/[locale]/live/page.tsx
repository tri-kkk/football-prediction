import type { Metadata } from 'next'
import { buildPageMetadata } from '../../lib/seo'
import LivePage from '../../site/LivePage'
import Old from './Old'

export const revalidate = 120
type P = { params: Promise<{ locale: string }> }
export const generateMetadata = async ({ params }: P): Promise<Metadata> => buildPageMetadata((await params).locale, '/live',
  { title: '축구 라이브 스코어, 실시간 골과 기록 | 트렌드사커', description: '지금 열리는 축구 경기의 스코어, 득점, 점유율, 라인업을 실시간으로 봅니다. 방금 골이 나온 경기가 맨 위로 올라옵니다.' },
  { title: 'Live football scores | TrendSoccer', description: 'Live football scores, goals and stats.' })
export default async function Page({ params }: P) { return (await params).locale === 'ko' ? <LivePage /> : <Old /> }
