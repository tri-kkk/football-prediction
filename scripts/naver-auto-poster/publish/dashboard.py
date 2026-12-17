"""publish/dashboard.html 생성: 큐 상태 + 최근 발행 기록. 브라우저로 열면 1분마다 새로 읽는다.

python dashboard.py  (run_queue.py 끝에 자동 실행)
"""
import html
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
QUEUE = os.path.join(os.path.dirname(HERE), "queue")

RESULT_KO = {
    "reserved": ("예약 완료", "ok"), "draft_saved": ("임시저장", "ok"),
    "draft_unconfirmed": ("저장 확인 안 됨", "warn"), "check_failed": ("점검 실패", "bad"),
    "hold_past_slot": ("시각 지나 보류", "warn"), "stopped": ("사람 확인 필요", "bad"), "error": ("오류", "bad"),
}


def _queue_state():
    out = {}
    for name in ("", "hold", "failed", "done"):
        p = os.path.join(QUEUE, name)
        items = []
        if os.path.isdir(p):
            for n in sorted(os.listdir(p)):
                pj = os.path.join(p, n, "post.json")
                if n in ("hold", "failed", "done") or not os.path.isfile(pj):
                    continue
                try:
                    with open(pj, encoding="utf-8") as f:
                        post = json.load(f)
                except Exception:
                    post = {}
                items.append((n, post.get("title", "?"), post.get("reserve_at", ""), post.get("category", "")))
        out[name or "pending"] = items
    return out


def _log(n=60):
    p = os.path.join(HERE, "log.jsonl")
    if not os.path.isfile(p):
        return []
    with open(p, encoding="utf-8") as f:
        rows = [json.loads(x) for x in f if x.strip()]
    return rows[-n:][::-1]


def build():
    e = html.escape
    q = _queue_state()
    st = {}
    sp = os.path.join(HERE, "status.json")
    if os.path.isfile(sp):
        with open(sp, encoding="utf-8") as f:
            st = json.load(f)
    rows = _log()

    def qtable(items):
        if not items:
            return '<p class="mut">없음</p>'
        return "<table><tr><th>ID</th><th>제목</th><th>예약</th><th>카테고리</th></tr>" + "".join(
            f"<tr><td>{e(a)}</td><td>{e(b)}</td><td>{e(c)}</td><td>{e(d)}</td></tr>" for a, b, c, d in items
        ) + "</table>"

    log_rows = []
    for r in rows:
        label, cls = RESULT_KO.get(r.get("result"), (r.get("result", "?"), "warn"))
        url = r.get("url") or ""
        link = f'<a href="{e(url)}" target="_blank">열기</a>' if url.startswith("http") else ""
        why = r.get("error") or "; ".join(r.get("errors", [])[:3])
        shots = " ".join(f'<a href="{e(s)}" target="_blank">{i+1}</a>' for i, s in enumerate(r.get("screens", [])))
        log_rows.append(
            f"<tr><td>{e(r.get('time','')[5:16].replace('T',' '))}</td><td class='wrap'>{e(r.get('title') or '')}</td>"
            f"<td>{'예약' if r.get('mode')=='reserve' else '임시'}</td><td><span class='pill {cls}'>{e(label)}</span></td>"
            f"<td>{e(r.get('category') or '')}</td><td>{e((r.get('reserve_at') or '')[5:16].replace('T',' '))}</td>"
            f"<td>{link}</td><td class='mut wrap'>{e(why)}</td><td>{shots}</td></tr>"
        )
    state = st.get("state", "-")
    scls = "ok" if state == "ok" else ("bad" if state in ("login_required", "captcha", "chrome_down") else "warn")
    doc = f"""<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta http-equiv="refresh" content="60">
<title>플픽 발행 모니터</title><style>
body{{font-family:'Malgun Gothic',sans-serif;margin:24px;color:#1d1d1f;background:#f6f7f9}}
h1{{font-size:20px;margin:0 0 16px}} h2{{font-size:15px;margin:24px 0 8px}}
.cards{{display:flex;gap:12px;flex-wrap:wrap}} .card{{background:#fff;border-radius:10px;padding:14px 18px;min-width:120px;box-shadow:0 1px 2px #0001}}
.card b{{display:block;font-size:24px}} .mut{{color:#888;font-size:12px}}
table{{border-collapse:collapse;width:100%;background:#fff;font-size:13px}} th,td{{padding:6px 8px;border-bottom:1px solid #eee;text-align:left;vertical-align:top}}
th{{background:#fafafa;font-weight:600;white-space:nowrap}} td{{white-space:nowrap}} td.wrap{{white-space:normal;min-width:180px;max-width:420px}} .tw{{overflow-x:auto}} .pill{{padding:2px 8px;border-radius:10px;font-size:12px}}
.ok{{background:#e3f6ea;color:#17703a}} .warn{{background:#fff4d6;color:#8a5a00}} .bad{{background:#fde4e4;color:#a11}}
</style></head><body>
<h1>플픽 블로그 발행 모니터</h1>
<div class="cards">
<div class="card"><span class="mut">마지막 상태</span><b class="pill {scls}" style="font-size:15px">{e(state)}</b><span class="mut">{e(st.get('time','')[:16].replace('T',' '))} {e(st.get('message',''))}</span></div>
<div class="card"><span class="mut">대기</span><b>{len(q['pending'])}</b></div>
<div class="card"><span class="mut">보류(시각 지남)</span><b>{len(q['hold'])}</b></div>
<div class="card"><span class="mut">실패</span><b>{len(q['failed'])}</b></div>
<div class="card"><span class="mut">완료</span><b>{len(q['done'])}</b></div>
</div>
<h2>대기 중</h2>{qtable(q['pending'])}
<h2>보류·실패</h2>{qtable(q['hold'] + q['failed'])}
<h2>최근 기록</h2><div class='tw'><table><tr><th>시각</th><th>제목</th><th>모드</th><th>결과</th><th>카테고리</th><th>예약</th><th>글</th><th>사유</th><th>캡처</th></tr>{''.join(log_rows) or '<tr><td colspan=9 class=mut>기록 없음</td></tr>'}</table></div>
<p class="mut">1분마다 새로고침. 파일: publish/dashboard.html</p></body></html>"""
    out = os.path.join(HERE, "dashboard.html")
    with open(out, "w", encoding="utf-8") as f:
        f.write(doc)
    return out


if __name__ == "__main__":
    print(build())
