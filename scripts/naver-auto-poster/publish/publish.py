"""플픽 글 패키지 하나를 네이버 블로그에 올린다.

사용:
  python publish.py <패키지 폴더>              # 기본 --draft: 임시저장만
  python publish.py <패키지 폴더> --reserve    # 예약 발행(reserve_at 필요)
  python publish.py <패키지 폴더> --check-only # 점검만, 브라우저 안 씀
  python publish.py <패키지 폴더> --draft --check-reserve-ui
        # 임시저장 전에 예약 칸을 reserve_at으로 채워 보고 '현재'로 되돌린다(발행 안 함)

끝 코드: 0 성공 / 1 점검 실패 / 2 실행 오류 / 3 사람 확인 필요(로그인 풀림·캡차·화면 변경)
"""
import argparse
import ctypes
import json
import os
import sys
import time
import traceback
from datetime import datetime

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from body import build_html, expected_counts  # noqa: E402
from checks import KST, check_post, normalize_post, parse_kst  # noqa: E402

LOG = os.path.join(HERE, "log.jsonl")
SCREENS = os.path.join(HERE, "screens")
STATUS = os.path.join(HERE, "status.json")
LOCK = os.path.join(HERE, ".lock")


def now_kst():
    return datetime.now(KST)


def write_log(rec):
    rec = {"time": now_kst().isoformat(timespec="seconds"), **rec}
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return rec


HUMAN_STATES = {"login_required", "captcha", "chrome_down", "window_hidden", "editor_changed"}


def write_status(state, msg, pkg_id=None):
    """다음 실행(클라우드 포함)이 읽는 상태. needs_human=true 면 사람이 손봐야 다음 발행이 된다."""
    with open(STATUS, "w", encoding="utf-8") as f:
        json.dump({"time": now_kst().isoformat(timespec="seconds"), "state": state, "message": msg,
                   "package": pkg_id, "needs_human": state in HUMAN_STATES}, f, ensure_ascii=False)


def alert(msg):
    """사람 확인이 필요할 때 PC 화면에 알림 창(작업 스케줄러 실행 중에도 보이도록)."""
    # 창이 닫힐 때까지 기다리지 않도록 별도 프로세스로 띄운다
    try:
        import subprocess
        safe = msg.replace("'", "''")
        subprocess.Popen(
            ["powershell", "-NoProfile", "-WindowStyle", "Hidden", "-Command",
             "Add-Type -AssemblyName PresentationFramework;"
             f"[System.Windows.MessageBox]::Show('{safe}','플픽 블로그 자동 발행','OK','Warning')"],
            creationflags=0x08000000,
        )
    except Exception:
        try:
            ctypes.windll.user32.MessageBoxW(0, msg, "플픽 블로그 자동 발행", 0x40000 | 0x30)
        except Exception:
            pass


ALERTS = {
    "login_required": "네이버 로그인이 풀렸어요. ChromeDebug 창에서 로그인한 뒤 다시 실행해 주세요.",
    "captcha": "네이버가 보안 확인(캡차)을 요구해요. ChromeDebug 창을 확인해 주세요.",
    "chrome_down": "ChromeDebug(9222) 창을 자동으로 띄우지 못했어요. open_chrome으로 다시 띄워 주세요.",
}


def check_connect(interactive_alert=True):
    """연결만 확인한다(글쓰기 화면을 열지 않음). 창이 꺼져 있으면 다시 띄우고 로그인 상태를 본다."""
    if os.path.exists(LOCK) and time.time() - os.path.getmtime(LOCK) < 1800:
        print("[중단] 다른 발행이 진행 중(.lock)")
        return 2
    import editor as E
    try:
        d = E.connect()
        E.ensure_window_visible(d)
        if not E.logged_in(d):
            raise E.StopError("login_required", "네이버 로그인이 풀려 있음")
    except E.StopError as e:
        write_status(e.code, str(e))
        print(f"[중단:{e.code}] {e}")
        if interactive_alert:
            alert(ALERTS.get(e.code, f"자동 발행이 멈췄어요: {e}"))
        return 3
    print("[연결 확인] 창 보임, 네이버 로그인 유지")
    return 0


def load_package(pkg):
    with open(os.path.join(pkg, "post.json"), encoding="utf-8") as f:
        return json.load(f)


def run(pkg, mode, check_reserve_ui=False, check_only=False, interactive_alert=True):
    pkg = os.path.abspath(pkg)
    pid = os.path.basename(pkg.rstrip("\\/"))
    post = load_package(pkg)
    base = {"id": pid, "title": post.get("title"), "mode": mode, "category": post.get("category"),
            "reserve_at": post.get("reserve_at")}

    post, nerrs = normalize_post(post)
    errs = nerrs + check_post(post, mode, pkg_dir=pkg)
    if errs:
        write_log({**base, "result": "check_failed", "errors": errs})
        print("[점검 실패]")
        for e in errs:
            print(" -", e)
        return 1
    print("[점검 통과]")
    if check_only:
        return 0

    if os.path.exists(LOCK) and time.time() - os.path.getmtime(LOCK) < 1800:
        print("[중단] 다른 발행이 진행 중(.lock)")
        return 2
    open(LOCK, "w").close()

    import editor as E

    os.makedirs(SCREENS, exist_ok=True)
    stamp = now_kst().strftime("%Y%m%d_%H%M%S")
    shots = []

    def shot(d, tag):
        p = os.path.join(SCREENS, f"{stamp}_{pid}_{tag}.png")
        try:
            E.screenshot(d, p)
            shots.append(os.path.relpath(p, HERE))
        except Exception:
            pass

    d = None
    report = {}
    try:
        d = E.connect()
        E.open_editor(d)

        ok, got = E.type_title(d, post["title"])
        report["title"] = ok
        if not ok:
            raise RuntimeError(f"제목 입력 확인 실패: {got!r}")

        html, images = build_html(post["blocks"])
        E.paste_html(d, html)

        # 이미지: 자리 표시를 지우고 그 자리에 올린 뒤, 링크가 있으면 건다
        for k, (marker, b) in enumerate(images):
            if not E.clear_marker(d, marker):
                raise E.StopError("editor_changed", f"이미지 자리 {marker}를 찾지/지우지 못함")
            E.upload_image_here(d, os.path.join(pkg, b["file"]))
            time.sleep(1.5)
        report["cover"] = E.set_cover(d, post.get("_cover_index", 0))
        # 링크는 업로드가 다 끝난 뒤 문서 순서대로
        for k, (marker, b) in enumerate(images):
            if b.get("link"):
                E.link_image(d, k, b["link"])

        want = expected_counts(post["blocks"])
        got_c = E.editor_counts(d)
        fmt = {}
        for key in ("quote", "bullets", "divider", "image", "image_link", "text_link", "bold"):
            fmt[key] = {"want": want[key], "got": got_c.get(key)}
        fmt["leftover_markers"] = got_c.get("leftover_markers")
        report["format"] = fmt
        shot(d, "body")

        E.open_panel(d)
        report["category"] = E.pick_category(d, post["category"])
        report["visibility"] = E.set_visibility(d, post.get("visibility", "public"))
        tags = post.get("hashtags", [])
        report["tags_in"] = len(E.add_tags(d, tags)) if tags else 0
        report["tags_want"] = len(tags)

        if mode == "reserve":
            dt = parse_kst(post["reserve_at"])
            if dt < now_kst() + __import__("datetime").timedelta(minutes=10):
                raise E.StopError("reserve_past", "실행 중에 예약 시각이 10분 이내가 됨")
            ok, vals = E.set_reserve(d, dt)
            report["reserve_ui"] = vals
            if not ok:
                raise E.StopError("reserve_ui", f"예약 칸 값이 다름: {vals}")
            shot(d, "panel")
            bad = [k for k, v in fmt.items() if isinstance(v, dict) and v["got"] is not None and v["got"] < v["want"]]
            if bad or fmt["leftover_markers"]:
                raise E.StopError("format_mismatch", f"서식 개수 부족: {bad}")
            url = E.final_publish(d)
            shot(d, "after_publish")
            if not url:
                raise E.StopError("publish_unconfirmed", "발행 버튼 뒤 화면이 바뀌지 않음")
            import re as _re
            m = _re.search(r"logNo=(\d+)", url)
            log_no = m.group(1) if m else None
            post_url = f"https://blog.naver.com/{E.BLOG_ID}/{log_no}" if log_no else url
            rec = write_log({**base, "result": "reserved", "url": post_url, "logNo": log_no,
                             "report": report, "screens": shots})
            write_status("ok", f"예약 완료: {post['title']}", pid)
            print("[예약 완료]", url)
            return 0

        # draft
        if check_reserve_ui and post.get("reserve_at"):
            ok, vals = E.set_reserve(d, parse_kst(post["reserve_at"]))
            report["reserve_ui_check"] = {"ok": ok, "values": vals}
            shot(d, "reserve_ui")
            E.set_now(d)
        else:
            shot(d, "panel")
        before, after = E.save_draft(d)
        report["draft_count"] = [before, after]
        shot(d, "saved")
        saved = before != after
        rec = write_log({**base, "result": "draft_saved" if saved else "draft_unconfirmed",
                         "report": report, "screens": shots})
        write_status("ok", f"임시저장: {post['title']}", pid)
        print("[임시저장]" if saved else "[임시저장 확인 안 됨]", json.dumps(report, ensure_ascii=False))
        return 0 if saved else 2

    except Exception as e:
        code = getattr(e, "code", None)
        emsg = (getattr(e, "msg", None) or str(e)).split("\n")[0]
        if d:
            shot(d, "error")
            # 하던 내용은 임시저장으로 남겨 둔다(로그인 풀림이면 저장도 안 되니 건너뜀)
            if code not in ("login_required", "chrome_down", "captcha"):
                try:
                    E.frame(d)
                    E.save_draft(d)
                    report["saved_as_draft_after_error"] = True
                except Exception:
                    pass
        write_log({**base, "result": "stopped" if code else "error", "code": code, "error": emsg,
                   "report": report, "screens": shots,
                   "trace": None if code else traceback.format_exc()[-1500:]})
        write_status(code or "error", emsg, pid)
        print(f"[중단:{code or 'error'}] {emsg}")
        if code and interactive_alert:
            alert(ALERTS.get(code, f"자동 발행이 멈췄어요: {emsg}"))
        return 3 if code else 2
    finally:
        try:
            os.remove(LOCK)
        except OSError:
            pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("package")
    g = ap.add_mutually_exclusive_group()
    g.add_argument("--draft", action="store_true")
    g.add_argument("--reserve", action="store_true")
    ap.add_argument("--check-only", action="store_true")
    ap.add_argument("--check-reserve-ui", action="store_true")
    ap.add_argument("--no-alert", action="store_true")
    a = ap.parse_args()
    mode = "reserve" if a.reserve else "draft"
    code = run(a.package, mode, a.check_reserve_ui, a.check_only, not a.no_alert)
    try:
        import dashboard
        dashboard.build()
    except Exception:
        pass
    sys.exit(code)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
