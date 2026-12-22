import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { oneResult } from '@/lib/site/data'
import { localeUrl } from '../../../lib/seo'
import ResultView from '../../../site/ResultView'
import { LEAGUES, when } from '../../../site/core'

export const revalidate = 600
export const generateStaticParams = () => []
type P = { params: Promise<{ locale: string; id: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params, m = /^\d+$/.test(id) ? await oneResult(+id) : null
  if (!m) return {}
  const w = when(m.t), url = localeUrl('ko', `/results/${id}`)
  return { title: `${m.h.n} ${m.r![0]} 대 ${m.r![1]} ${m.a.n} 경기 결과, 기록, 라인업 | 트렌드사커`, description: `${LEAGUES[m.l]} ${w.day} ${m.h.n} 대 ${m.a.n} 경기 결과. 득점, 점유율, 슈팅, 라인업을 한눈에 봅니다.`, alternates: { canonical: url }, openGraph: { url } }
}
export default async function Page({ params }: P) {
  const { locale, id } = await params
  if (locale !== 'ko') redirect('/en/results')
  const m = /^\d+$/.test(id) ? await oneResult(+id) : null
  if (!m) notFound()
  return <ResultView m={m} />
}
