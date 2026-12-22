'use client'
import { useEffect } from 'react'
/** 조회 수 세기 */
export default function ViewPing({ slug }: { slug: string }) { useEffect(() => { fetch(`/api/blog/post/${slug}`).catch(() => {}) }, [slug]); return null }
