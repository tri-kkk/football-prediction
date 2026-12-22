import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { clip } from '@/lib/site/data'
import { viewer } from '@/lib/site/viewer'

export const dynamic = 'force-dynamic'
const LIMIT = 3
const H = { headers: { 'Cache-Control': 'private, no-store' } }
/** 한국 시각 자정 */
const midnight = () => new Date(Math.floor((Date.now() + 324e5) / 864e5) * 864e5 - 324e5).toISOString()

async function check(req: NextRequest, id: string, play: boolean) {
  const [{ tier, email }, c] = await Promise.all([viewer(req), clip(id)])
  if (!c) return NextResponse.json({ error: 'not found' }, { status: 404 })
  if (tier === 'guest' || !email) return NextResponse.json({ state: 'login', tier: 'guest', left: 0 }, H)
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: u } = await db.from('users').select('id').ilike('email', email.replace(/[\\%_]/g, '\\$&')).maybeSingle()
  const { data: V } = u ? await db.from('highlight_views').select('video_id').eq('user_id', u.id).gte('viewed_at', midnight()) : { data: [] }
  const seen = new Set((V || []).map((x) => x.video_id)), was = seen.has(id), ok = tier === 'premium' || was || seen.size < LIMIT
  if (!ok) return NextResponse.json({ state: 'limit', tier, left: 0 }, H)
  if (play && u && !was) { await db.from('highlight_views').insert({ user_id: u.id, video_id: id, video_title: c.title }); seen.add(id) }
  return NextResponse.json({ state: 'ok', tier, left: tier === 'premium' ? null : Math.max(0, LIMIT - seen.size), seen: was, ...(play ? { src: c.src } : {}) }, H)
}
type P = { params: Promise<{ id: string }> }
const id = async (p: P) => { const x = (await p.params).id; try { return decodeURIComponent(x) } catch { return x } }
export const GET = async (req: NextRequest, p: P) => check(req, await id(p), false)
export const POST = async (req: NextRequest, p: P) => check(req, await id(p), true)
