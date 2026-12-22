import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { oneMatch, premiumPick, record } from '@/lib/site/data'
import { localeUrl } from '../../../lib/seo'
import PickView from '../../../site/PickView'
import { RecordLine } from '../../../site/parts'

export const revalidate = 300
export const generateStaticParams = () => []
type P = { params: Promise<{ locale: string; id: string }> }
const load = async (id: string) => { if (!/^\d+$/.test(id)) return null; const p = await premiumPick(+id); if (p) return { m: p.m, kind: 'pick' as const, pick: p.result ? p.pick : undefined }; const m = await oneMatch(+id); return m && { m, kind: 'ai' as const, pick: undefined } }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { id } = await params, x = await load(id)
  if (!x) return {}
  const url = localeUrl('ko', `/premium/${id}`)
  return { title: `${x.m.h.n} 대 ${x.m.a.n} ${x.kind === 'pick' ? '픽과 근거' : 'AI 분석'} | 트렌드사커`, description: `${x.m.h.n} 대 ${x.m.a.n} 경기의 승무패 확률과 배당 비교, 고른 이유를 봅니다. 통계는 참고 자료이며 결과를 보장하지 않습니다.`, alternates: { canonical: url }, ...(x.pick ? {} : { robots: { index: false, follow: true } }) }
}
export default async function Page({ params }: P) {
  const { locale, id } = await params
  if (locale !== 'ko') redirect('/en/premium')
  const x = await load(id)
  if (!x) notFound()
  // 결과가 나온 픽만 서버에서 내용을 그린다. 나머지는 권한을 확인한 뒤 브라우저가 따로 받는다
  return <PickView m={x.m} kind={x.kind} pick={x.pick} record={<RecordLine r={await record()} />} />
}
