import { news } from '@/lib/site/data'
import { GREY, MINT } from '../../site/core'
import { NewsList, Page as Frame, Title } from '../../site/ui'
import Old from './Old'

export const revalidate = 600
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  if ((await params).locale !== 'ko') return <Old />
  const [S, B] = await Promise.all([news('soccer', 30), news('baseball', 30)]), none = <p className="sub">지금은 불러온 기사가 없습니다. 잠시 뒤 다시 열어 주세요.</p>
  return <Frame kind="inner" ground={{ a: GREY, b: MINT }} stage={<Title>뉴스</Title>}><section className="b two half"><div><h2>축구</h2>{S.length ? <NewsList list={S} /> : none}</div><div><h2>야구</h2>{B.length ? <NewsList list={B} /> : none}</div></section><section className="b" /></Frame>
}
