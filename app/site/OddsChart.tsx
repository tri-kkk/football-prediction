'use client'
// 선 그래프. 선 위를 짚으면 그 시점의 값이 보인다
import { useEffect, useRef, useState, type PointerEvent } from 'react'

export type Line = { n: string; c: string }
export default function LineChart({ t, lines, v, say, label, min = 20 }: { t: number[]; lines: Line[]; v: number[][]; say: string[]; label: string; min?: number }) {
  const ref = useRef<SVGSVGElement>(null), [box, setBox] = useState({ w: 720, h: 340 }), [at, setAt] = useState<number | null>(null)
  useEffect(() => { const el = ref.current!; const ro = new ResizeObserver(() => setBox({ w: el.clientWidth || 720, h: el.clientHeight || 340 })); ro.observe(el); return () => ro.disconnect() }, [])
  const all = v.flat(), span = Math.max(...all) - Math.min(...all), st = span > 110 ? 50 : span > 40 ? 20 : span > 8 || min >= 10 ? 10 : 5
  const lo = Math.floor((Math.min(...all) - 1) / st) * st, hi = Math.ceil((Math.max(...all) + 1) / st) * st, { w: W, h: H } = box, right = lines.length > 1 ? 88 : 10, left = hi > 999 ? 46 : 34
  const x = (k: number) => left + (t.length > 1 ? (t[k] - t[0]) / (t[t.length - 1] - t[0] || 1) : 0) * (W - left - right), y = (k: number) => 14 + ((hi - k) / (hi - lo || 1)) * (H - 50), n = t.length - 1, cur = at ?? n
  const grid: number[] = []; for (let k = lo; k <= hi; k += st) grid.push(k)
  // 오른쪽 이름표가 겹치지 않게 벌린다
  const tag = lines.map((l, i) => ({ l, y: y(v[i][n]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < tag.length; i++) tag[i].y = Math.max(tag[i].y, tag[i - 1].y + 20)
  const move = (e: PointerEvent) => { const X = e.clientX - ref.current!.getBoundingClientRect().left; let j = 0; t.forEach((_, i) => { if (Math.abs(x(i) - X) < Math.abs(x(j) - X)) j = i }); setAt(j) }
  const d = (k: number) => { const z = new Date(k + 324e5); return `${z.getUTCMonth() + 1}월 ${z.getUTCDate()}일` }
  return (
    <div className="chart"><output>{say[cur]}</output>
      <svg ref={ref} role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => setAt(null)}>
        {grid.map((k) => <g key={k}><line x1={left} x2={W - right} y1={y(k)} y2={y(k)} stroke="var(--line)" /><text x="0" y={y(k) + 5}>{k}</text></g>)}
        {lines.map((l, i) => <polyline key={l.n} fill="none" style={{ stroke: l.c }} strokeWidth={lines.length > 1 ? 3 : 4} strokeLinejoin="round" points={v[i].map((q, k) => `${x(k).toFixed(1)},${y(q).toFixed(1)}`).join(' ')} />)}
        {lines.length > 1 ? tag.map((q) => <text key={q.l.n} x={W - right + 10} y={q.y + 5} style={{ fill: 'var(--ink)' }}>{q.l.n}</text>) : <circle r="7" cx={x(cur)} cy={y(v[0][cur])} style={{ fill: lines[0].c }} />}
        <text x={left} y={H - 6}>{d(t[0])}</text><text x={W - right} y={H - 6} textAnchor="end">{d(t[n])}</text>
        {at != null && <line x1={x(at)} x2={x(at)} y1="14" y2={H - 36} stroke="var(--ink)" />}
      </svg></div>
  )
}
