import { Contact } from '../../site/Company'
import Old from './Old'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) { return (await params).locale === 'ko' ? <Contact /> : <Old /> }
