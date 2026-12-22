'use client'
// 텔레그램 알림 연결. 프리미엄 전용
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession } from 'next-auth/react'
import { Link } from '@/i18n/navigation'

type S = 'load' | 'off' | 'wait' | 'on' | 'err'
export function useTelegram(live: boolean) {
  const [s, set] = useState<S>('load'), poll = useRef<ReturnType<typeof setInterval>>(undefined)
  const get = () => fetch('/api/telegram/link').then((r) => (r.ok ? r.json() : { linked: false })).then((d) => !!d.linked)
  useEffect(() => { if (live) get().then((x) => set(x ? 'on' : 'off')).catch(() => set('off')); return () => clearInterval(poll.current) }, [live])
  const connect = useCallback(async () => {
    try {
      const r = await fetch('/api/telegram/link', { method: 'POST' }), d = await r.json()
      if (!r.ok || !d.deepLink) throw 0
      window.open(d.deepLink, '_blank', 'noopener,noreferrer'); set('wait')
      let n = 0
      poll.current = setInterval(async () => { n++; const ok = await get().catch(() => false); if (ok || n >= 40) { clearInterval(poll.current); set(ok ? 'on' : 'off') } }, 3000)
    } catch { set('err') }
  }, [])
  const off = async () => { clearInterval(poll.current); if (s === 'wait') return set('off'); await fetch('/api/telegram/link', { method: 'DELETE' }).then((r) => set(r.ok ? 'off' : 'on')).catch(() => set('on')) }
  return { s, connect, off }
}
export function TelegramBox({ live }: { live: boolean }) {
  const { s, connect, off } = useTelegram(live)
  return (
    <><div><h2>텔레그램 알림</h2><p className="sub">{live ? '픽이 있는 날만 보냅니다. 축구는 오후 6시쯤, 야구는 오후에 하루 한 번씩입니다.' : '프리미엄 회원에게만 보내 드립니다.'}</p></div>
      <div className="tgb">{!live ? <><p className="lead sm">매일 나온 픽을 텔레그램으로 받아 볼 수 있습니다.</p><Link className="btn k" href="/premium/pricing">프리미엄 보기</Link></>
        : s === 'on' ? <><p className="lead sm" role="status">연결돼 있습니다. 새 픽이 나오면 텔레그램으로 갑니다.</p><button type="button" className="btn out" onClick={off}>알림 끄기</button></>
        : s === 'wait' ? <><p className="lead sm" role="status">텔레그램에서 시작 버튼을 눌러 주세요. 누르면 이 화면이 저절로 바뀝니다.</p><button type="button" className="btn out" onClick={off}>취소</button></>
        : <><p className="lead sm">{s === 'err' ? '연결하지 못했습니다. 잠시 뒤 다시 눌러 주세요.' : '오늘의 픽을 텔레그램으로 바로 받아 보세요.'}</p><button type="button" className="btn k" disabled={s === 'load'} onClick={connect}>텔레그램 연결하기</button></>}</div></>)
}
/** 픽 화면에서 아직 연결하지 않은 프리미엄 회원에게만 보인다 */
export default function TelegramBand() {
  const { data } = useSession(), live = (data?.user as { tier?: string } | undefined)?.tier === 'premium', { s, connect, off } = useTelegram(live)
  if (!live || s === 'load' || s === 'on') return null
  return <div className="now" style={{ marginTop: 40 }}><span>텔레그램</span><strong>{s === 'wait' ? '시작을 눌러 주세요' : '픽을 알림으로 받기'}</strong><button type="button" className="tk" style={{ fontWeight: 800, marginLeft: 'auto' }} onClick={s === 'wait' ? off : connect}>{s === 'wait' ? '취소' : s === 'err' ? '다시 시도' : '연결하기'}</button></div>
}
