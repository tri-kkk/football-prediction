'use client'
// 공지 띠와 앱 설치 안내
import { useEffect, useState, type RefObject } from 'react'
import { useLocale } from 'next-intl'
import { PLAY } from './core'

type N = { id: number; message: string; is_active: boolean; start_at: string | null; end_at: string | null }
const KEY = 'notice_dismissed_ids', SHUT = 'installBannerDismissed'
const read = (): number[] => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : [] } catch { return [] } }
export function Note({ root, home }: { root: RefObject<HTMLDivElement | null>; home: boolean }) {
  const [n, set] = useState<N | null>(null), ko = useLocale() === 'ko'
  useEffect(() => { if (home) fetch('/api/admin/notices').then((r) => r.json()).then((L) => { const t = Date.now(), off = read(); if (Array.isArray(L)) set(L.find((x: N) => x.is_active && (!x.start_at || +new Date(x.start_at) <= t) && (!x.end_at || +new Date(x.end_at) >= t) && !off.includes(x.id)) ?? null) }).catch(() => {}) }, [home])
  const on = home && ko && !!n
  useEffect(() => { root.current?.classList.toggle('nt', on); dispatchEvent(new Event('resize')) }, [on, root])
  if (!on) return null
  return <div id="note" role="status"><span>{n!.message}</span><button type="button" onClick={() => { try { localStorage.setItem(KEY, JSON.stringify([...read(), n!.id])) } catch { /* 저장이 막힌 브라우저 */ } set(null) }}>닫기</button></div>
}
/** 휴대폰에서만, 닫으면 7일 동안 뜨지 않는다 */
export function Sheet({ quiet }: { quiet: boolean }) {
  const [k, set] = useState<'' | 'and' | 'ios'>('')
  useEffect(() => {
    const ua = navigator.userAgent, app = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone || /; wv\)|TrendSoccer/i.test(ua), kind = /Android/i.test(ua) ? 'and' : /iPhone|iPad/i.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|NAVER|KAKAOTALK/i.test(ua) ? 'ios' : ''
    let at = 0; try { at = Number(localStorage.getItem(SHUT) || 0) } catch { /* 저장이 막힌 브라우저 */ }
    if (app || !kind || Date.now() - at < 7 * 864e5) return
    const t = setTimeout(() => set(kind), 6000); return () => clearTimeout(t)
  }, [])
  if (!k || quiet) return null
  const shut = () => { try { localStorage.setItem(SHUT, String(Date.now())) } catch { /* 저장이 막힌 브라우저 */ } set('') }
  // eslint-disable-next-line @next/next/no-img-element
  return <aside id="sheet" aria-label="앱 설치 안내"><img src="/logo-mark.svg" alt="" width={26} height={44} /><div><b>{k === 'and' ? '앱으로 보면 픽 알림이 옵니다' : '홈 화면에 두고 바로 여세요'}</b><p>{k === 'and' ? '구글플레이에서 무료로 받을 수 있습니다.' : '사파리의 공유 버튼을 누르고 홈 화면에 추가를 고르세요.'}</p></div>{k === 'and' && <a className="btn" href={`${PLAY}&referrer=${encodeURIComponent('utm_source=web&utm_medium=sheet')}`} onClick={shut}>앱 받기</a>}<button type="button" onClick={shut}>닫기</button></aside>
}
