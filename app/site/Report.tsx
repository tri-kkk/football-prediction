import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from '@/i18n/navigation'
import { oneResult, reportOf, reports } from '@/lib/site/data'
import ViewPing from './ViewPing'
import { GREY, LEAGUES, hit, said, tint, when, type Match } from './core'
import { Card, Em, Page } from './ui'

/** 본문 정리: 제목 줄과 태그 줄을 빼고, 확률이 따로 있는 글은 아래쪽 분석 표도 뺀다 */
const clean = (md: string, prob: boolean) => {
  let s = md.replace(/\r/g, '').replace(/^\s*#\s+.+\n/, '').split(/\n(?=##\s)/).filter((x) => !/^##\s.*(Tags|태그|해시태그)/i.test(x) && !(prob && /^##\s.*TrendSoccer\s*(분석|예측)/i.test(x))).join('\n')
  s = s.replace(/^(#{2,4})\s+[^\p{L}\p{N}]*/gmu, '$1 ').replace(/^\d+\.\s+\*\*(.+?)\*\*\s*\n(?=\S)/gm, '### $1\n\n')
  return s
}
export default async function Report({ post, cut }: { post: any; cut: boolean }) {
  const r = await reportOf(post), M = post.match_id ? await oneResult(Number(post.match_id)).catch(() => null) : null, L = (await reports(4, 0, r.l).catch(() => [])).filter((x) => x.slug !== r.slug).slice(0, 3)
  const P: [number, number, number] | undefined = post.home_prob != null ? ([post.home_prob, post.draw_prob, post.away_prob].map(Number) as [number, number, number]) : undefined
  const SIDE = ['home', 'draw', 'away'] as const, q = /[?&]pick=(HOME|DRAW|AWAY)/.exec(post.cover_image || '')?.[1]?.toLowerCase() as Match['g']
  const g: Match['g'] = !P ? undefined : (q ?? SIDE[P.indexOf(Math.max(...P))])
  const m: Match = { id: Number(post.match_id) || 0, l: r.l, h: r.h, a: r.a, t: M?.t ?? post.kickoff_at ?? post.published_at, p: P, g, ...(M ? { r: M.r } : {}) }, w = when(m.t), known = r.h.id > 0
  return (
    <Page kind="read" ground={known ? { a: tint(r.h), b: tint(r.a), s: P ? 50 + (P[0] / (P[0] + P[2] || 1) - 0.5) * 62 : 50 } : { a: GREY, b: GREY }} stage={<>
      {known && <span className="duo" aria-hidden="true"><Em t={r.h} c="l" eager /><Em t={r.a} c="r" eager /></span>}<p>{LEAGUES[r.l] && `${LEAGUES[r.l]}, `}{w.day} {post.kickoff_at || M ? w.h : ''}</p><h1>{r.title}</h1></>}>
      <article className="art">
        {(g || M) && <div className="res"><div><span>예상</span><b>{g ? said(m) : '기록 없음'}</b></div><div><span>결과</span><b>{M ? `${M.r![0]} : ${M.r![1]}${g ? (hit(m) ? ', 적중' : ', 빗나감') : ''}` : '경기 전'}</b></div></div>}
        <Markdown remarkPlugins={[remarkGfm]} components={{ h1: ({ children }) => <h2>{children}</h2>, table: ({ children }) => <div className="scr"><table>{children}</table></div>, a: ({ href, children }) => <a href={href} rel="noopener">{children}</a> }}>{clean(post.content || '', !!P)}</Markdown>
        {cut && <div className="free"><div><h2>나머지는 로그인하면 보입니다</h2><p>가입은 무료이고 구글이나 네이버 계정으로 바로 됩니다.</p></div><Link className="btn k" href={`/login?callbackUrl=${encodeURIComponent(`/blog/${r.slug}`)}`}>로그인하고 이어 읽기</Link></div>}
        {P && <><h2>모델이 본 확률</h2><div className="weave">{([[`${r.h.n} 승`, 0, r.h], ['무승부', 1, null], [`${r.a.n} 승`, 2, r.a]] as const).map(([t, i, k]) => <div key={t} style={{ '--v': P[i] } as React.CSSProperties}><i style={k ? { background: tint(k) } : undefined} /><b>{Math.round(P[i])}%</b><span>{t}</span></div>)}</div></>}
        <p className="sub" style={{ marginTop: 40 }}>통계를 바탕으로 한 참고 자료이며 결과를 보장하지 않습니다.{M && <> <Link className="more" href={`/results/${m.id}`}>경기 기록 보기</Link></>}</p>
      </article>
      {L.length > 0 && <section className="b"><div className="head"><h2>다른 리포트</h2><Link className="more" href="/blog">전체 보기</Link></div><div className="rp">{L.map((x) => <Card key={x.slug} r={x} />)}</div></section>}
      <section className="b" /><ViewPing slug={r.slug} />
    </Page>
  )
}
