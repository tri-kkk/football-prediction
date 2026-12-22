import type { Metadata } from 'next'
import { getLocale } from 'next-intl/server'
import { Link } from '@/i18n/navigation'
import { featured, upcoming } from '@/lib/site/data'
import Oops from '../site/Oops'
import { Rows } from '../site/ui'

export const metadata: Metadata = { title: '찾는 페이지가 없습니다 | 트렌드사커', robots: { index: false, follow: false } }
export default async function NotFound() {
  if ((await getLocale()) !== 'ko') return <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center"><h1 className="text-3xl font-bold">Page not found</h1><p>The page may have moved or been removed.</p><Link className="underline" href="/">Go to home</Link></div>
  const L = featured(await upcoming().catch(() => []), 4)
  return <Oops t="찾는 페이지가 없습니다" big="404" p="주소가 바뀌었거나 지워진 페이지입니다." more={L.length > 0 && <section className="b"><div className="head"><h2>곧 열리는 경기</h2><Link className="more" href="/matches">전체 일정</Link></div><Rows list={L} /></section>}><Link className="btn" href="/">홈으로</Link></Oops>
}
