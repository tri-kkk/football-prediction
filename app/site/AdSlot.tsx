'use client'
// 광고 한 자리. 높이를 미리 잡아 글이 밀리지 않게 하고, 프리미엄 회원에게는 자리 자체를 만들지 않는다
import { useSession } from 'next-auth/react'
import AdSenseAd from '../components/AdSenseAd'

export default function AdSlot({ wide }: { wide?: boolean }) {
  const { data, status } = useSession()
  if (status === 'loading') return <aside className={`ad ${wide ? 'wide' : ''}`} aria-hidden="true" />
  if ((data?.user as { tier?: string } | undefined)?.tier === 'premium') return null
  return <aside className={`ad ${wide ? 'wide' : ''}`} aria-label="광고"><AdSenseAd slot="horizontal" format="horizontal" responsive={false} /></aside>
}
