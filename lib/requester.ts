// lib/requester.ts
// 요청을 보낸 본인의 이메일을 서버에서 확인한다. 본문이나 주소에 실려 온 email은 믿지 않는다.
// 웹은 NextAuth 쿠키 세션, 앱은 Authorization: Bearer 모바일 JWT.
import { NextRequest } from 'next/server'
import { getServerSession } from 'next-auth'
import { getMobileSession } from './mobile-auth'

/** 확인된 본인 이메일(소문자). 로그인 상태가 아니면 null */
export async function getRequesterEmail(request: NextRequest): Promise<string | null> {
  const mobile = await getMobileSession(request)
  const email = mobile?.email || (await getServerSession())?.user?.email
  return email ? email.toLowerCase() : null
}
