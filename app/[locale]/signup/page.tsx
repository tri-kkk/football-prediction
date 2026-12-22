import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { cover, record, upcoming } from '@/lib/site/data'
import { RecordLine } from '../../site/parts'
import { localeUrl } from '../../lib/seo'
import { GREY, MINT } from '../../site/core'
import { Signup } from '../../site/Member'
import { Em, wear } from '../../site/ui'
import Old from './Old'

export const revalidate = 600
type P = { params: Promise<{ locale: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params
  return { alternates: { canonical: localeUrl(locale, '/signup') }, ...(locale === 'ko' ? { title: '48시간 무료로 시작하기 | 트렌드사커', description: '결제 정보 없이 48시간 동안 프리미엄 픽과 AI 분석을 모두 봅니다.' } : {}) }
}
export default async function Page({ params }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const [L, r] = await Promise.all([upcoming().catch(() => []), record().catch(() => null)]), m = cover(L)
  const duo = m && <span className="duo" aria-hidden="true"><Em t={m.h} c="l" eager /><Em t={m.a} c="r" eager /></span>
  return <Signup ground={m ? wear(m) : { a: GREY, b: MINT }} duo={duo}>{r && <section className="b"><div className="head"><h2>지금까지의 성적</h2><Link className="more" href="/premium">전체 성적</Link></div><RecordLine r={r} /></section>}</Signup>
}
