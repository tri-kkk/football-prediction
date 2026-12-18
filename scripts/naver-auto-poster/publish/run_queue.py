"""queue/<id>/ 의 글 패키지를 차례로 올린다.

사용:
  python run_queue.py                 # 임시저장(기본)
  python run_queue.py --reserve       # 예약 발행
  python run_queue.py --fetch         # 먼저 GitHub blog-queue 브랜치에서 새 패키지를 받아 온 뒤 실행
  python run_queue.py --fetch --only-fetch
  python run_queue.py --check-connect # Chrome 연결·로그인만 확인(받기·발행 안 함, 창이 꺼져 있으면 다시 띄움)

결과에 따라 옮기는 곳:
  성공 → queue/done/<id>/   점검 실패·오류 → queue/failed/<id>/
  예약 시각이 지남 → queue/hold/<id>/ (다음 슬롯으로 고쳐서 다시 넣기)
  로그인 풀림·캡차 등 사람 확인 필요 → 그 자리에 두고 큐 전체를 멈춤
"""
import argparse
import io
import json
import os
import shutil
import subprocess
import sys
import tarfile
from datetime import timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import publish as P  # noqa: E402
from checks import parse_kst  # noqa: E402

ROOT = os.path.dirname(HERE)  # scripts/naver-auto-poster
QUEUE = os.path.join(ROOT, "queue")
DONE, FAILED, HOLD = (os.path.join(QUEUE, x) for x in ("done", "failed", "hold"))
SKIP = {"done", "failed", "hold"}
REPO = os.path.abspath(os.path.join(ROOT, "..", ".."))
BRANCH = "blog-queue"


def known_ids():
    s = set()
    for sub in (DONE, FAILED, HOLD, QUEUE):
        if os.path.isdir(sub):
            s.update(os.listdir(sub))
    return s


def fetch():
    """origin/blog-queue 의 queue/<id>/ 중 아직 없는 것만 받아 온다. 작업 폴더·브랜치는 건드리지 않는다."""
    r = subprocess.run(["git", "-C", REPO, "fetch", "origin", BRANCH], capture_output=True, text=True)
    if r.returncode:
        print("[fetch 실패]", r.stderr.strip()[:300])
        return []
    tar = subprocess.run(["git", "-C", REPO, "archive", "--format=tar", "FETCH_HEAD", "queue"], capture_output=True)
    if tar.returncode:
        print("[fetch] 브랜치에 queue 폴더가 없음")
        return []
    have = known_ids()
    new = []
    with tarfile.open(fileobj=io.BytesIO(tar.stdout)) as tf:
        members = [m for m in tf.getmembers() if m.isfile()]
        for m in members:
            parts = m.name.split("/")
            if len(parts) < 3 or parts[1] in SKIP or parts[1] in have or ".." in parts:
                continue
            dest = os.path.join(QUEUE, *parts[1:])
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with open(dest, "wb") as f:
                f.write(tf.extractfile(m).read())
            if parts[1] not in new:
                new.append(parts[1])
    print("[fetch] 새 패키지:", new or "없음")
    return new


def pending():
    if not os.path.isdir(QUEUE):
        return []
    out = []
    for n in os.listdir(QUEUE):
        p = os.path.join(QUEUE, n)
        if n in SKIP or not os.path.isfile(os.path.join(p, "post.json")):
            continue
        try:
            post = P.load_package(p)
        except Exception:
            post = {}
        out.append((post.get("reserve_at") or "9999", n, p, post))
    return sorted(out)


def move(p, dest_root):
    os.makedirs(dest_root, exist_ok=True)
    dest = os.path.join(dest_root, os.path.basename(p))
    if os.path.exists(dest):
        dest += "_" + P.now_kst().strftime("%Y%m%d%H%M%S")
    shutil.move(p, dest)
    return dest


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reserve", action="store_true")
    ap.add_argument("--fetch", action="store_true")
    ap.add_argument("--only-fetch", action="store_true")
    ap.add_argument("--check-connect", action="store_true", help="연결·로그인만 확인하고 끝냄")
    ap.add_argument("--max", type=int, default=6, help="한 번에 올릴 최대 편수")
    a = ap.parse_args()
    if a.check_connect:
        return P.check_connect()
    mode = "reserve" if a.reserve else "draft"
    os.makedirs(QUEUE, exist_ok=True)

    if a.fetch:
        fetch()
    if a.only_fetch:
        return 0

    items = pending()[: a.max]
    print(f"[큐] {len(items)}편, 모드={mode}")
    worst = 0
    for _, name, p, post in items:
        if mode == "reserve" and post.get("reserve_at"):
            try:
                if parse_kst(post["reserve_at"]) < P.now_kst() + timedelta(minutes=10):
                    P.write_log({"id": name, "title": post.get("title"), "mode": mode,
                                 "result": "hold_past_slot", "reserve_at": post.get("reserve_at")})
                    print(f"[보류] {name}: 예약 시각이 지남 → hold/")
                    move(p, HOLD)
                    continue
            except ValueError:
                pass
        print(f"\n=== {name} ===")
        code = P.run(p, mode)
        if code == 0:
            move(p, DONE)
        elif code == 3:
            print("[큐 멈춤] 사람 확인이 필요합니다. 패키지는 그대로 둡니다.")
            worst = 3
            break
        else:
            move(p, FAILED)
            worst = max(worst, code)
    try:
        import dashboard
        dashboard.build()
    except Exception as e:
        print("[대시보드 갱신 실패]", e)
    return worst


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
