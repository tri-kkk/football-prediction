'use client'
// 경기 상세 아래쪽 띠: AI 분석이 언제 열리는지, 열렸으면 바로 가기
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { Link } from '@/i18n/navigation'
import { when } from './core'

export default function AiBand({ id, t }: { id: number; t: string }) {
  const { data, status } = useSession(), [now, set] = useState(0)
  useEffect(() => { set(Date.now()) }, [])
  const tier = status !== 'authenticated' ? 'guest' : (data?.user as { tier?: string })?.tier === 'premium' ? 'premium' : 'free', h = { premium: 24, free: 2, guest: 1 }[tier], at = +new Date(t) - h * 36e5, w = when(at), open = now > at && now > 0
  return (
    <div className="pick"><div><h2>{open ? 'AI 분석이 열렸습니다' : `AI 분석은 ${w.m}월 ${w.d}일 ${w.h}에 열립니다`}</h2><p>프리미엄은 경기 24시간 전, 무료회원은 2시간 전, 비회원은 1시간 전부터 볼 수 있습니다.</p></div>
      <Link className="btn" href={open ? `/premium/${id}` : tier === 'premium' ? '/premium' : '/premium/pricing'}>{open ? 'AI 분석 보기' : tier === 'premium' ? '지난 픽 보기' : '멤버십 보기'}</Link></div>)
}
