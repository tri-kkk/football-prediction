// app/coach/report/page.tsx — 예전 '코치 리포트'(CLV 분해) 자리. 금액·배당 기록을 없애면서 성적표로 옮겼다.
import { redirect } from 'next/navigation';

export default function ReportMoved() {
  redirect('/coach/record');
}
