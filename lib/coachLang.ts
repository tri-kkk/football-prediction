// lib/coachLang.ts
// TrendCoach 앱 언어. 앱은 영어가 기준이고 한국어는 번역본이다.
//
// - 앱(Flutter)은 모든 요청에 `X-Coach-Lang: en|ko` 를 보낸다.
// - 헤더가 없으면 'ko' — 기존 웹(coach.trendsoccer.com)·크론·평가 스크립트 동작은 그대로다.
//   (브라우저 Accept-Language 로 바꾸지 않는다: 영어 브라우저의 한국 사용자 화면이 바뀌면 안 된다.)
// - 팀명은 서비스 안에서 계속 한글로 만들고(team_translations), 영어 요청일 때만 응답 직전에
//   korean_name → english_name 으로 되돌린다. 저장된 스냅샷(내 픽·성적표의 home/away)도 같은 표로 바꾼다.
import type { NextRequest } from 'next/server';
import { supabaseAdmin } from './supabase';

export type CoachLang = 'en' | 'ko';

export function coachLang(req: NextRequest): CoachLang {
  return req.headers.get('x-coach-lang')?.trim().toLowerCase() === 'en' ? 'en' : 'ko';
}

/** 언어별 문구 하나 고르기. */
export function tr(lang: CoachLang, ko: string, en: string): string {
  return lang === 'en' ? en : ko;
}

// 한글 팀명 → 영어 팀명. 613행 정도라 통째로 10분 캐시.
const NAMES_TTL = 10 * 60_000;
let _names: { t: number; map: Map<string, string>; keys: string[] } | null = null;
let _inflight: Promise<NonNullable<typeof _names>> | null = null;

async function englishNames(): Promise<NonNullable<typeof _names>> {
  if (_names && Date.now() - _names.t < NAMES_TTL) return _names;
  if (_inflight) return _inflight;
  _inflight = (async () => {
    const { data, error } = await supabaseAdmin.from('team_translations').select('korean_name, english_name').limit(5000);
    if (error) throw error;
    const map = new Map<string, string>();
    for (const r of data || []) {
      const ko = r.korean_name?.trim();
      const en = r.english_name?.trim();
      if (ko && en && !map.has(ko)) map.set(ko, en);
    }
    // 긴 이름부터 바꿔야 "맨체스터 시티"가 "맨체스터"보다 먼저 맞는다(본문 치환용).
    const keys = [...map.keys()].sort((a, b) => b.length - a.length);
    _names = { t: Date.now(), map, keys };
    return _names;
  })().finally(() => { _inflight = null; });
  return _inflight;
}

/**
 * 영어 요청이면 응답 안의 한글 팀명(값 전체가 팀명인 문자열)을 영어로 바꾼다. 한국어면 그대로.
 * 표를 못 읽으면 원본을 그대로 돌려준다(팀명 때문에 화면이 비면 안 된다).
 */
export async function localizeTeamNames<T>(value: T, lang: CoachLang): Promise<T> {
  if (lang !== 'en') return value;
  let names: NonNullable<typeof _names>;
  try {
    names = await englishNames();
  } catch (e: any) {
    console.error('[coachLang] team names', e?.message);
    return value;
  }
  const walk = (v: any): any => {
    if (typeof v === 'string') return names.map.get(v) ?? v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const out: Record<string, any> = {};
      for (const [k, x] of Object.entries(v)) out[k] = walk(x);
      return out;
    }
    return v;
  };
  return walk(value);
}

/** 영어 요청이면 문장 안의 한글 팀명을 영어로 바꾼다(AI 코치 답변용). */
export async function localizeTeamNamesInText(text: string, lang: CoachLang): Promise<string> {
  if (lang !== 'en' || !/[가-힣]/.test(text)) return text;
  try {
    const { map, keys } = await englishNames();
    let out = text;
    for (const k of keys) {
      if (!out.includes(k)) continue;
      // 앞뒤가 한글이 아닐 때만(짧은 이름 "렌"·"릴"이 다른 한글 단어 안에서 바뀌지 않게).
      const re = new RegExp(`(?<![가-힣])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![가-힣])`, 'g');
      const en = map.get(k)!;
      out = out.replace(re, () => en);
    }
    return out;
  } catch {
    return text;
  }
}
