// app/blog/[slug]/page.tsx
// SSR 서버 컴포넌트 - SEO 최적화 (generateMetadata + JSON-LD)

import { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { createClient } from '@supabase/supabase-js'
import BlogPostClient from './BlogPostClient'
import Report from '../../../site/Report'
import { getServerSession } from 'next-auth'

// Supabase 서버사이드 클라이언트
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// 카테고리 한글/영문 매핑
const CATEGORY_NAMES: Record<string, { ko: string; en: string }> = {
  preview: { ko: '프리뷰', en: 'Match Preview' },
  analysis: { ko: '분석', en: 'Analysis' },
  weekly: { ko: '주간 리뷰', en: 'Weekly Review' },
  guide: { ko: '가이드', en: 'Guide' },
  stats: { ko: '통계', en: 'Statistics' },
}

// 포스트 데이터 가져오기 (캐시 활용)
async function getPost(slug: string) {
  const { data: post, error } = await supabase
    .from('blog_posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .single()

  if (error || !post) return null
  return post
}

// 비회원에게 노출할 섹션 수 (0번 = 제목+인트로, 1번 = 첫 '##' 섹션)
const GUEST_VISIBLE_SECTIONS = 2

/** 마크다운을 '##' 기준으로 잘라 앞 N개 섹션만 남긴다. */
function truncateForGuest(md?: string | null, keep = GUEST_VISIBLE_SECTIONS): string {
  if (!md) return ''
  const sections = md.split(/\n(?=##\s)/)
  if (sections.length <= keep) return md
  return sections.slice(0, keep).join('\n')
}

// ============================================
// generateMetadata - 글마다 고유한 SEO 메타태그
// ============================================
export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> }
): Promise<Metadata> {
  const { slug } = await params
  const post = await getPost(slug)

  if (!post) {
    return {
      title: '포스트를 찾을 수 없습니다 - TrendSoccer',
      description: '요청하신 블로그 글을 찾을 수 없습니다.',
    }
  }

  const titleKr = post.title_kr || post.title
  const titleEn = post.title || post.title_kr
  const description = post.excerpt || titleKr
  const descriptionEn = post.excerpt_en || post.excerpt || titleEn
  const categoryName = CATEGORY_NAMES[post.category]?.ko || post.category
  const canonicalUrl = `https://www.trendsoccer.com/blog/${slug}`

  // OG 이미지: 커버 이미지가 있으면 사용, 없으면 동적 생성
  const ogImage = post.cover_image
    || `https://www.trendsoccer.com/api/blog/og-image?title=${encodeURIComponent(titleKr)}&category=${post.category}`

  return {
    title: `${titleKr} - TrendSoccer ${categoryName}`,
    description: description.slice(0, 160),
    keywords: [
      ...(post.tags || []),
      '축구 분석', 'Football Analysis', 'TrendSoccer',
      categoryName,
    ].join(', '),
    authors: [{ name: post.author || 'TrendSoccer' }],
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      type: 'article',
      title: titleKr,
      description: description.slice(0, 200),
      url: canonicalUrl,
      siteName: 'TrendSoccer',
      locale: 'ko_KR',
      alternateLocale: 'en_US',
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: titleKr,
        },
      ],
      publishedTime: post.published_at,
      modifiedTime: post.updated_at || post.published_at,
      authors: [post.author || 'TrendSoccer'],
      section: categoryName,
      tags: post.tags || [],
    },
    twitter: {
      card: 'summary_large_image',
      title: titleKr,
      description: description.slice(0, 200),
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large' as const,
      'max-video-preview': -1,
    },
    other: {
      // 영문 메타 (hreflang 대체)
      'og:title:en': titleEn,
      'og:description:en': descriptionEn.slice(0, 200),
    },
  }
}

// ============================================
// 페이지 서버 컴포넌트
// ============================================
export default async function BlogPostPage(
  { params }: { params: Promise<{ locale: string; slug: string }> }
) {
  const { slug, locale } = await params
  const post = await getPost(slug)

  if (!post) {
    notFound()
  }

  // 🔒 비회원에겐 인트로 + 첫 섹션까지만 내려보낸다.
  //    나머지 본문은 HTML 소스에도 실리지 않으므로 원천 차단은 그대로 유지되고,
  //    "벽부터 보이는" 문제만 해결된다 (BLOG_REPORT_LAYOUT_SPEC_v1 · 모듈 03/04 공개).
  const _session = await getServerSession()
  const _isMember = !!(_session as any)?.user?.email

  // 🔓 2026-09-07: 검색 유입용 프리뷰 글은 비회원·검색로봇에게도 전문 공개.
  //    (잘린 본문 = 얇은 문서로 수집되어 네이버/구글 색인 품질이 떨어지던 문제)
  //    유료 가치가 있는 리포트 카테고리만 계속 잠근다.
  const FREE_FULL_CATEGORIES = new Set(['preview'])
  const _isFreeFull = FREE_FULL_CATEGORIES.has(String(post.category || ''))

  const clientPost = _isMember || _isFreeFull
    ? post
    : {
        ...post,
        content: truncateForGuest(post.content),
        content_en: post.content_en ? truncateForGuest(post.content_en) : null,
        is_truncated: true,
      }

  // JSON-LD 구조화 데이터 (BlogPosting)
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title_kr || post.title,
    alternativeHeadline: post.title || post.title_kr,
    description: post.excerpt || '',
    image: post.cover_image || 'https://www.trendsoccer.com/og-image.png',
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    author: {
      '@type': 'Person',
      name: post.author || 'TrendSoccer',
      url: 'https://www.trendsoccer.com',
    },
    publisher: {
      '@type': 'Organization',
      name: 'TrendSoccer',
      url: 'https://www.trendsoccer.com',
      logo: {
        '@type': 'ImageObject',
        url: 'https://www.trendsoccer.com/icons/icon-192x192.png',
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `https://www.trendsoccer.com/blog/${slug}`,
    },
    url: `https://www.trendsoccer.com/blog/${slug}`,
    keywords: (post.tags || []).join(', '),
    articleSection: CATEGORY_NAMES[post.category]?.en || post.category,
    inLanguage: ['ko', 'en'],
    // 잠긴 글을 free 로 표기하면 구조화 데이터와 실제 노출이 불일치한다
    isAccessibleForFree: _isFreeFull,
    // BreadcrumbList
    breadcrumb: {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Home',
          item: 'https://www.trendsoccer.com',
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Blog',
          item: 'https://www.trendsoccer.com/blog',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: post.title_kr || post.title,
          item: `https://www.trendsoccer.com/blog/${slug}`,
        },
      ],
    },
  }

  return (
    <>
      {/* JSON-LD 구조화 데이터 */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {/* 클라이언트 컴포넌트에 서버에서 가져온 데이터 전달 */}
      {locale === 'ko' ? <Report post={clientPost} cut={'is_truncated' in clientPost} /> : <BlogPostClient initialPost={clientPost} />}
    </>
  )
}
