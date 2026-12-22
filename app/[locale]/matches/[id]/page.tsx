import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { oneMatch, oneResult } from '@/lib/site/data'
import { localeUrl } from '../../../lib/seo'
import MatchView from '../../../site/MatchView'
import { LEAGUES, when } from '../../../site/core'

export const revalidate = 120
export const generateStaticParams = () => []
type P = { params: Promise<{ locale: string; id: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params, m = /^\d+$/.test(id) ? await oneMatch(+id) : null
  if (!m) return {}
  const w = when(m.t), url = localeUrl('ko', `/matches/${id}`)
  return { title: `${m.h.n} 대 ${m.a.n} 배당 흐름, 상대 전적 | 트렌드사커`, description: `${LEAGUES[m.l]} ${w.day} ${w.h} ${m.h.n} 대 ${m.a.n}. 배당으로 본 승무패 확률, 최근 다섯 경기, 시즌 성적, 맞대결 기록을 정리했습니다.`, alternates: { canonical: url }, openGraph: { url } }
}
export default async function Page({ params }: P) {
  const { locale, id } = await params
  if (locale !== 'ko') redirect('/en')
  if (!/^\d+$/.test(id)) notFound()
  const m = await oneMatch(+id)
  // 끝난 경기는 결과 화면으로 보낸다
  if (!m || +new Date(m.t) < Date.now() - 2 * 36e5) { const r = await oneResult(+id); if (r) redirect(`/results/${id}`) }
  if (!m) notFound()
  return <MatchView m={m} />
}
