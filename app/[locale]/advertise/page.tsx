import { cover, upcoming } from '@/lib/site/data'
import { Advertise } from '../../site/Company'
import Old from './Old'

export const revalidate = 600
export default async function Page({ params }: { params: Promise<{ locale: string }> }) { return (await params).locale === 'ko' ? <Advertise m={cover(await upcoming().catch(() => []))} /> : <Old /> }
