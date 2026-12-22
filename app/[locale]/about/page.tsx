import { About } from '../../site/Company'
import Old from './Old'

export const revalidate = 3600
export default async function Page({ params }: { params: Promise<{ locale: string }> }) { return (await params).locale === 'ko' ? <About /> : <Old /> }
