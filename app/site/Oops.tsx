import type { ReactNode } from 'react'
import { GREY, MINT } from './core'
import { Page } from './ui'
export default function Oops({ t, big, p, children, more }: { t: string; big: string; p: string; children: ReactNode; more?: ReactNode }) {
  return <Page kind="gate" ground={{ a: MINT, b: GREY, s: 58 }} stage={<div className="tm oo"><h1>{t}</h1><b className={/\d/.test(big) ? '' : 'ko'}>{big}</b><p>{p}</p>{children}</div>}>{more}<section className="b" /></Page>
}
