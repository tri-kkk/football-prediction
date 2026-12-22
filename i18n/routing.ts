import { defineRouting } from 'next-intl/routing'

/**
 * 다국어 라우팅 설정
 *
 * - 한국어: prefix 없음 (예: `/`, `/blog/foo`) — 기존 URL 유지로 SEO·백링크 보호
 * - 영어: `/en` prefix (예: `/en`, `/en/blog/foo`)
 *
 * localePrefix: 'as-needed' → 기본 언어(ko)는 prefix 생략, 그 외 언어만 prefix 부여
 * localeDetection: false → 주소가 곧 언어다. 브라우저 언어나 지난 방문 쿠키로 /en 에 보내지 않는다
 *   (크롬이 영어인 한국 사용자가 한국어 주소를 열어도 /en 으로 넘어가던 문제)
 */
export const routing = defineRouting({
  locales: ['ko', 'en'],
  defaultLocale: 'ko',
  localePrefix: 'as-needed',
  localeDetection: false,
})

export type Locale = (typeof routing.locales)[number]
