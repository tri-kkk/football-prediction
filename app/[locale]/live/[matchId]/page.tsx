import LivePage from '../../../site/LivePage'
import Old from './Old'

export const revalidate = 120
export const generateStaticParams = () => []
export const metadata = { robots: { index: false, follow: true } }
export default async function Page({ params }: { params: Promise<{ locale: string; matchId: string }> }) {
  const { locale, matchId } = await params
  return locale === 'ko' ? <LivePage focus={Number(matchId) || undefined} /> : <Old />
}
