import { notFound } from 'next/navigation'
import { SEEDPAY_ENABLED } from '@/lib/seedpay'

// SeedPay를 쓰지 않는 동안 결제 테스트 화면도 닫는다
export default function TestPaymentLayout({ children }: { children: React.ReactNode }) {
  if (!SEEDPAY_ENABLED) notFound()
  return <>{children}</>
}
