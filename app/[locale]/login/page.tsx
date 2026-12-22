import type { Metadata } from 'next'
import { cover, upcoming } from '@/lib/site/data'
import { localeUrl } from '../../lib/seo'
import { GREY, MINT } from '../../site/core'
import { Login } from '../../site/Member'
import { Em, wear } from '../../site/ui'
import Old from './Old'

export const revalidate = 600
type P = { params: Promise<{ locale: string }> }
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { locale } = await params
  return { robots: { index: false, follow: true }, alternates: { canonical: localeUrl(locale, '/login') }, ...(locale === 'ko' ? { title: '로그인 | 트렌드사커', description: '구글이나 네이버 계정으로 로그인합니다.' } : {}) }
}
export default async function Page({ params }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const m = cover(await upcoming().catch(() => []))
  const duo = m && <span className="duo" aria-hidden="true"><Em t={m.h} c="l" eager /><Em t={m.a} c="r" eager /></span>
  return <Login ground={m ? wear(m) : { a: GREY, b: MINT }} duo={duo} />
}
