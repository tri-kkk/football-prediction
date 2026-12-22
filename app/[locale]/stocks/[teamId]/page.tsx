import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { teamPage } from '@/lib/site/data'
import { LEAGUES } from '../../../site/core'
import { buildPageMetadata } from '../../../lib/seo'
import TeamView from '../../../site/TeamView'
import Old from './Old'

export const revalidate = 600
export const generateStaticParams = () => []
type P = { params: Promise<{ locale: string; teamId: string }> }
const load = (id: string) => (/^\d+$/.test(id) ? teamPage(+id) : null)
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale, teamId } = await params, d = await load(teamId)
  if (!d) return {}
  const n = d.t.n, l = LEAGUES[d.l]
  return buildPageMetadata(locale, `/stocks/${teamId}`, { title: `${n} 일정, 결과, 순위 | 트렌드사커`, description: `${l ? `${l} ` : ''}${n}의 최근 경기 결과와 다음 일정, 팀 지수, 홈과 원정 성적, 선제골 승률을 봅니다.` }, { title: `${n} | TrendSoccer`, description: `${n} results, fixtures and team index.` })
}
export default async function Page({ params }: P) {
  const { locale, teamId } = await params
  if (locale !== 'ko') return <Old />
  const d = await load(teamId)
  if (!d) notFound()
  return <TeamView d={d} />
}
