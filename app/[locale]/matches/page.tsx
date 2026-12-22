import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { buildPageMetadata } from '../../lib/seo'
import { Schedule } from '../../site/Matches'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ league?: string; all?: string }> }
export const generateMetadata = async ({ params }: P): Promise<Metadata> => buildPageMetadata((await params).locale, '/matches',
  { title: '축구 경기 일정과 배당 확률 | 트렌드사커', description: '프리미어리그, 라리가, 세리에A, 분데스리가, K리그 등 앞으로 3주 경기 일정과 배당으로 계산한 승무패 확률을 한국 시간으로 봅니다.' },
  { title: 'Football fixtures | TrendSoccer', description: 'Upcoming football fixtures.' })
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') redirect('/en')
  const q = await searchParams
  return <Schedule league={q.league} all={!!q.all} />
}
