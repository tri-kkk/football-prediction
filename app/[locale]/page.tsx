import OldHome from './OldHome'
import Home from '../site/Home'

// 5분마다 새로 만든다
export const revalidate = 300

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  // 영어판은 새 디자인으로 옮길 때까지 예전 화면을 쓴다
  return (await params).locale === 'ko' ? <Home /> : <OldHome params={params} />
}
