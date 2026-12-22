'use client'
// 화면 틀. 새 디자인으로 옮긴 주소에서는 새 메뉴와 푸터를, 나머지(야구, 관리자, 영어판 등)에서는 예전 틀을 보여 준다
import { Suspense, useEffect, useRef, type ReactNode } from 'react'
import { useLocale } from 'next-intl'
import { useSession } from 'next-auth/react'
import { Link, usePathname } from '@/i18n/navigation'
import { PLAY } from './core'
import { Note, Sheet } from './Extras'

/** 아직 예전 틀을 쓰는 주소. 여기에 없으면 모두 새 틀이다(없는 주소의 안내 화면 포함) */
const OLD = /^\/(baseball|admin|dashboard|magazine|toto|proto|football|api-docs|apps|test-payment|premium\/pricing\/result)(\/|$)/
export const isNew = (path: string, locale: string) => locale === 'ko' && !OLD.test(path)

const MENU: [string, string, string?][] = [['/matches', '경기'], ['/live', '라이브'], ['/premium', '픽'], ['/stocks', '순위', 'd'], ['/blog', '리포트'], ['/highlights', '하이라이트', 'd'], ['/news', '뉴스', 'd'], ['/premium/pricing', '멤버십', 'd']]
const ALL: [string, string][] = [['/matches', '경기'], ['/live', '라이브'], ['/premium', '픽'], ['/stocks', '순위'], ['/blog', '리포트'], ['/highlights', '하이라이트'], ['/news', '뉴스'], ['/baseball/results', '야구'], ['/premium/pricing', '멤버십']]
const current = (path: string) => {
  if (path.startsWith('/results')) return '/matches'
  if (path.startsWith('/premium/pricing')) return '/premium/pricing'
  return MENU.map((m) => m[0]).find((h) => path === h || path.startsWith(h + '/'))
}

function Header() {
  const path = usePathname(), on = current(path), dlg = useRef<HTMLDialogElement>(null)
  const { status } = useSession(), member = status === 'authenticated'
  useEffect(() => { dlg.current?.close() }, [path])
  return (
    <>
      <header id="nav">
        <Link className="logo" href="/" aria-label="트렌드사커 홈">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="wide" src="/logo.svg" alt="" width={133} height={33} /><img className="mark" src="/logo-mark.svg" alt="" width={20} height={34} />
        </Link>
        <nav aria-label="주 메뉴">{MENU.map(([h, t, c]) => <Link key={h} href={h} className={c} aria-current={on === h ? 'page' : undefined}>{t}</Link>)}</nav>
        <button id="mo" type="button" aria-haspopup="dialog" onClick={() => dlg.current?.showModal()}>메뉴</button>
        <Link className="login" href={member ? '/account' : '/login'}>{member ? '내 계정' : '로그인'}</Link>
      </header>
      <dialog id="menu" ref={dlg} aria-label="전체 메뉴" onClick={(e) => { if (e.target === dlg.current) dlg.current?.close() }}>
        <button className="x" type="button" onClick={() => dlg.current?.close()}>닫기</button>
        <nav>{ALL.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}</nav>
        <p><Link href={member ? '/account' : '/login'}>{member ? '내 계정' : '로그인'}</Link>{!member && <Link className="jo" href="/signup">무료로 시작하기</Link>}</p>
      </dialog>
    </>
  )
}

function Foot() {
  const { status } = useSession(), member = status === 'authenticated'
  return (
    <footer id="foot">
      <div className="ft">
        <nav className="mn" aria-label="하단 메뉴">{ALL.map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}<Link href={member ? '/account' : '/login'}>{member ? '내 계정' : '로그인'}</Link></nav>
        <div className="gp"><div><h2>앱에서도 봅니다</h2><p>안드로이드 앱에서 결제하면 웹에서도 프리미엄이 열립니다.</p><a className="btn" href={PLAY}>구글플레이에서 앱 받기</a></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/qr-google-play.svg" alt="구글플레이 앱 설치 QR 코드" width={150} height={150} loading="lazy" /></div>
      </div>
      <div className="fi">
        <Link className="logo" href="/" aria-label="트렌드사커 홈">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={160} height={40} /></Link>
        <div className="cs"><h3>고객센터</h3><p><a href="mailto:trikilab2025@gmail.com">trikilab2025@gmail.com</a></p><p>평일 10:00–17:00, 주말과 공휴일은 쉽니다.</p><p>영업일 기준 1~2일 안에 답변드립니다.</p></div>
        <div className="cs"><h3>주식회사 트리기</h3><p>대표 김기탁</p><p>전화 070-5029-3063</p><p>사업자등록번호 406-88-03260</p><p>통신판매업신고 제 2025-서울영등포-0011 호</p><p>서울특별시 영등포구 국제금융로6길 33, 919호 (여의도동, 맨하탄빌딩)</p></div>
        <nav className="sm" aria-label="회사 안내"><Link href="/about">소개</Link><Link href="/contact">문의하기</Link><Link href="/advertise">광고 문의</Link><Link href="/terms">이용약관</Link><Link href="/privacy"><b>개인정보처리방침</b></Link><Link href="/" locale="en" lang="en">English</Link></nav>
        <p className="nt">모든 분석은 통계를 바탕으로 한 참고 정보이며 결과를 보장하지 않습니다. 최종 판단과 책임은 이용자에게 있습니다.<br />© {new Date().getFullYear()} TrendSoccer</p>
      </div>
    </footer>
  )
}

/** 스크롤하면 위쪽 바탕이 메뉴 띠만큼만 남는다 */
function useGround(root: React.RefObject<HTMLDivElement | null>, path: string) {
  useEffect(() => {
    const el = root.current; if (!el) return
    const run = () => {
      const st = el.querySelector<HTMLElement>('#stage'), nav = el.querySelector<HTMLElement>('#nav'), g = el.querySelector<HTMLElement>('#ground')
      if (!st || !nav || !g) return
      const y = scrollY, n = nav.offsetHeight + (el.classList.contains('nt') && y <= st.offsetHeight - 116 ? 44 : 0), H = st.offsetHeight
      g.style.setProperty('--view', Math.max(n, H - y) + 'px')
      el.classList.toggle('past', y > H - n - 4)
      st.style.opacity = el.querySelector(':scope>.pg.home') ? '1' : String(Math.max(0, 1 - Math.max(0, y - n) / (H * 0.55)))
    }
    run()
    const ro = new ResizeObserver(run), mo = new MutationObserver(() => { const s = el.querySelector('#stage'); if (s) { ro.disconnect(); ro.observe(s) } run() })
    const s = el.querySelector('#stage'); if (s) ro.observe(s)
    mo.observe(el, { childList: true })
    addEventListener('scroll', run, { passive: true }); addEventListener('resize', run)
    return () => { ro.disconnect(); mo.disconnect(); removeEventListener('scroll', run); removeEventListener('resize', run) }
  }, [path, root])
}

function NewFrame({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null), path = usePathname()
  useGround(root, path)
  return (
    <div className="ts" ref={root}>
      <a className="skip" href="#page">본문으로 건너뛰기</a>
      <div id="ground" aria-hidden="true" />
      <Note root={root} home={path === '/'} />
      <Header />
      {children}
      <Foot />
      <Sheet quiet={/^\/(login|signup|auth|premium\/pricing)/.test(path)} />
    </div>
  )
}

export default function Chrome({ children, top, bottom }: { children: ReactNode; top: ReactNode; bottom: ReactNode }) {
  const path = usePathname(), locale = useLocale()
  if (isNew(path, locale)) return <NewFrame>{children}</NewFrame>
  return <><Suspense fallback={null}>{top}</Suspense><main className="overflow-visible">{children}</main>{bottom}</>
}
