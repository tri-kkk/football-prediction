// lib/premiumSelect.ts
// 프리미엄 픽 고르기. 리그 순서와 상관없이 조건을 통과한 경기 가운데 모델 확률이 높은 순으로 뽑는다.
export const MAX_PICKS = 5

export type Analyzed = { match_id?: unknown; prediction?: any }

/** 고른 쪽의 확률(0~1). 무승부 픽은 프리미엄에 쓰지 않아 null */
export function pickProb(p: any): number | null {
  const side = p?.recommendation?.pick, v = side === 'HOME' ? p?.finalProb?.home : side === 'AWAY' ? p?.finalProb?.away : null
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}

/** PICK 등급, 파워 차이 20점, 나머지 결과보다 15%p 이상 높은 확률, 비슷한 경기 100개 이상 */
export function qualifies(p: any): boolean {
  if (p?.recommendation?.grade !== 'PICK') return false
  const prob = pickProb(p)
  if (prob === null) return false
  if (Math.abs((p.homePower || 0) - (p.awayPower || 0)) < 20) return false
  const { home, draw, away } = p.finalProb, rest = p.recommendation.pick === 'HOME' ? Math.max(draw, away) : Math.max(draw, home)
  if (!(prob - rest >= 0.15)) return false
  return (p.patternStats?.totalMatches || 0) >= 100
}

export function selectPremium<T extends Analyzed>(list: T[], max = MAX_PICKS): T[] {
  const seen = new Set<string>()
  return list
    .filter((m) => { const id = String(m.match_id ?? ''); if (!id || seen.has(id) || !qualifies(m.prediction)) return false; seen.add(id); return true })
    .sort((a, b) => pickProb(b.prediction)! - pickProb(a.prediction)! || String(a.match_id).localeCompare(String(b.match_id)))
    .slice(0, max)
}
