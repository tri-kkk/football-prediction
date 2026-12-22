import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Account } from '../../site/Member'

export const metadata: Metadata = { title: '내 계정 | 트렌드사커', robots: { index: false, follow: false } }
export default async function Page({ params }: { params: Promise<{ locale: string }> }) { if ((await params).locale !== 'ko') redirect('/en'); return <Account /> }
