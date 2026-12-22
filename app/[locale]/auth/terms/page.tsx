import type { Metadata } from 'next'
import { Agree } from '../../../site/Member'
import Old from './Old'

export const metadata: Metadata = { title: '약관 동의 | 트렌드사커', robots: { index: false, follow: false } }
export default async function Page({ params }: { params: Promise<{ locale: string }> }) { return (await params).locale === 'ko' ? <Agree /> : <Old /> }
