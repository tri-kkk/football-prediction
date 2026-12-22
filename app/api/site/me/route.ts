import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { viewer } from '@/lib/site/viewer'

export const dynamic = 'force-dynamic'
const H = { headers: { 'Cache-Control': 'private, no-store' } }
/** 내 구독 상태. 야구, 축구 프리미엄만 다루고 코치 구독은 넣지 않는다 */
export async function GET(req: NextRequest) {
  const { tier, email } = await viewer(req)
  if (!email || tier === 'guest') return NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: H.headers })
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: u } = await db.from('users').select('id,premium_expires_at,trial_started_at').ilike('email', email.replace(/[\\%_]/g, '\\$&')).maybeSingle()
  const { data: s } = u ? await db.from('subscriptions').select('plan,status,price,started_at,expires_at,payment_method,auto_renew').eq('user_id', u.id).or('product.is.null,product.neq.coach').order('expires_at', { ascending: false }).limit(1).maybeSingle() : { data: null }
  const live = !!s?.expires_at && new Date(s.expires_at) > new Date(), end = u?.premium_expires_at ?? s?.expires_at ?? null
  return NextResponse.json({
    tier, kind: tier !== 'premium' ? (s ? 'ended' : 'free') : live ? 'pass' : 'trial', email,
    start: live || tier !== 'premium' ? s?.started_at ?? null : u?.trial_started_at ?? null, end: tier !== 'premium' ? s?.expires_at ?? null : live ? s!.expires_at : end,
    ...(s && (live || tier !== 'premium') ? { months: s.plan === 'quarterly' ? 3 : s.plan === 'yearly' ? 12 : 1, price: s.price, pay: s.payment_method === 'PLAY_IAP' ? 'play' : s.payment_method === 'APPLE_IAP' ? 'apple' : 'web', stop: s.status === 'cancelled' || s.auto_renew === false } : {}),
  }, H)
}
