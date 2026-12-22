'use client'
import { useEffect } from 'react'
import { useLocale } from 'next-intl'
import Oops from '../site/Oops'

export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const ko = useLocale() === 'ko'
  useEffect(() => { console.error(error) }, [error])
  if (!ko) return <div className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center"><h1 className="text-3xl font-bold">Something went wrong</h1><button type="button" className="underline" onClick={reset}>Try again</button></div>
  return <Oops t="불러오지 못했습니다" big="잠깐 멈춤" p="인터넷 연결을 확인하고 다시 시도해 주세요. 계속 안 되면 문의하기로 알려 주세요."><button type="button" className="btn" onClick={() => { reset(); location.reload() }}>다시 시도</button></Oops>
}
