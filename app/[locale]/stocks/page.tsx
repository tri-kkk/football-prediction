import type { Metadata } from 'next'
import { buildPageMetadata } from '../../lib/seo'
import Table from '../../site/Table'
import Old from './Old'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ league?: string; view?: string }> }
export const generateMetadata = async ({ params }: P): Promise<Metadata> => buildPageMetadata((await params).locale, '/stocks',
  { title: '축구 리그 순위와 팀 지수 | 트렌드사커', description: '프리미어리그, 라리가, 세리에A, 분데스리가, 리그1, K리그, J리그 순위와 다음 경기, 팀별 실력 점수(팀 지수)를 봅니다.' },
  { title: 'Football standings and team index | TrendSoccer', description: 'League standings and team strength index.' })
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const q = await searchParams
  return <Table league={q.league} view={q.view} />
}
