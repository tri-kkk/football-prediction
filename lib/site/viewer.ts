// 지금 보고 있는 사람이 누구인지 서버에서 확인한다
import 'server-only'
import { createClient } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'
import { getRequesterEmail } from '../requester'

export type Tier = 'guest' | 'free' | 'premium'
/** 프리미엄 여부는 화면이 아니라 DB의 만료일로 판단한다 */
export async function viewer(req: NextRequest): Promise<{ tier: Tier; email: string | null }> {
  const email = await getRequesterEmail(req)
  if (!email) return { tier: 'guest', email: null }
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: u } = await db.from('users').select('id,tier,premium_expires_at').ilike('email', email.replace(/[\\%_]/g, '\\$&')).maybeSingle()
  if (!u) return { tier: 'guest', email }
  if (u.premium_expires_at) return { tier: new Date(u.premium_expires_at) > new Date() ? 'premium' : 'free', email }
  if (u.tier !== 'premium') return { tier: 'free', email }
  const { data: s } = await db.from('subscriptions').select('expires_at').eq('user_id', u.id).neq('product', 'coach').eq('status', 'active').gt('expires_at', new Date().toISOString()).limit(1).maybeSingle()
  return { tier: s ? 'premium' : 'free', email }
}
