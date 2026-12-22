import { Legal } from '../../site/Company'
import Old from './Old'

type P = { params: Promise<{ locale: string }>; searchParams: Promise<{ old?: string }> }
export default async function Page({ params, searchParams }: P) {
  if ((await params).locale !== 'ko') return <Old />
  // 지난 버전은 예전 화면 그대로 보여 준다
  return (await searchParams).old ? <div style={{ paddingTop: 'var(--nav)' }}><Old /></div> : <Legal k="privacy" />
}
