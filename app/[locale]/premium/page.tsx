import Picks from '../../site/Picks'
import Old from './Old'

export const revalidate = 300
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return (await params).locale === 'ko' ? <Picks /> : <Old />
}
