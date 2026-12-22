import Old from './Old'
import { Results } from '../../site/Matches'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ date?: string; league?: string }> }
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') return <Old />
  const q = await searchParams
  return <Results date={q.date} league={q.league} />
}
