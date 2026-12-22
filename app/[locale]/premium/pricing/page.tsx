import type { Metadata } from 'next'
import { buildPageMetadata } from '../../../lib/seo'
import { Pricing } from '../../../site/Member'
import Old from './Old'

type P = { params: Promise<{ locale: string }> }
export const generateMetadata = async ({ params }: P): Promise<Metadata> => buildPageMetadata((await params).locale, '/premium/pricing',
  { title: '프리미엄 요금 1개월 4,900원 | 트렌드사커', description: '1개월 4,900원, 3개월 9,900원. 매일 오후 6시 프리미엄 픽과 경기 24시간 전 AI 분석을 봅니다. 가입하면 48시간은 무료입니다.' },
  { title: 'Premium pricing | TrendSoccer', description: 'TrendSoccer premium plans.' })
export default async function Page({ params }: P) { return (await params).locale === 'ko' ? <Pricing /> : <Old /> }
