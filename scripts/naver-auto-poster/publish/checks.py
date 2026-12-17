"""발행 전 자동 점검. 문제 목록(빈 목록이면 통과)을 돌려준다."""
import json
import re
from datetime import datetime, timedelta, timezone

KST = timezone(timedelta(hours=9))

FORBIDDEN = ["배당", "베팅", "수익", "환전", "충전", "당첨", "보너스", "텔레그램", "트렌드사커", "AI 확률"]

EMOJI_RE = re.compile(
    "[\U0001F000-\U0001FAFF\U00002600-\U000027BF\U00002B00-\U00002BFF\U0000FE0F\U0000200D]"
)
URL_RE = re.compile(
    r"(https?://|www\.|\b[a-z0-9-]+\.(?:com|net|org|kr|io|me|ly|gg|tv)\b)", re.IGNORECASE
)

BLOCK_TYPES = {"quote", "heading", "subheading", "paragraph", "bullets", "divider", "image", "note", "blank"}
VISIBILITY = {"public", "neighbor", "both_neighbor", "private"}


def _apply_bold(text, bold, where, errs):
    for b in bold or []:
        if not b:
            continue
        if b not in text:
            errs.append(f"{where} 굵게 '{b}'가 본문에 없음")
            continue
        text = text.replace(b, f"**{b}**", 1)
    return text


def normalize_post(post):
    """blog-queue 형식(bold[] 목록, bullets items {text,bold}) -> 내부 형식(**굵게**, 문자열 items).
    (normalized_post, errors) 를 돌려준다. 이미 내부 형식이면 그대로 둔다."""
    errs = []
    post = json.loads(json.dumps(post))
    for i, b in enumerate(post.get("blocks", [])):
        if "text" in b and isinstance(b.get("bold"), list):
            b["text"] = _apply_bold(b["text"], b.pop("bold"), f"blocks[{i}]", errs)
        if b.get("type") == "bullets":
            items = []
            for j, it in enumerate(b.get("items", [])):
                if isinstance(it, dict):
                    items.append(_apply_bold(it.get("text", ""), it.get("bold"), f"blocks[{i}].items[{j}]", errs))
                else:
                    items.append(it)
            b["items"] = items
    covers = [k for k, b in enumerate(x for x in post.get("blocks", []) if x.get("type") == "image") if b.get("cover")]
    if len(covers) > 1:
        errs.append("cover 이미지가 2장 이상")
    post["_cover_index"] = covers[0] if covers else 0
    return post, errs


def parse_kst(s):
    """ISO 문자열을 한국시간 datetime으로. 시간대가 없으면 한국시간으로 본다."""
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=KST)
    return dt.astimezone(KST)


def visible_texts(post):
    """화면에 보이는 글자(제목·본문·태그). 링크 주소(url)는 빼고 모은다."""
    out = [("title", post.get("title", ""))]
    for i, b in enumerate(post.get("blocks", [])):
        t = b.get("type")
        if t == "bullets":
            for j, it in enumerate(b.get("items", [])):
                out.append((f"blocks[{i}].items[{j}]", it))
        elif t in ("image", "divider", "blank"):
            if b.get("caption"):
                out.append((f"blocks[{i}].caption", b["caption"]))
        else:
            out.append((f"blocks[{i}]", b.get("text", "")))
    for j, h in enumerate(post.get("hashtags", [])):
        out.append((f"hashtags[{j}]", h))
    return out


def check_post(post, mode, now=None, pkg_dir=None):
    import os
    errs = []
    now = now or datetime.now(KST)

    # 필수 필드
    for k in ("title", "category", "blocks"):
        if not post.get(k):
            errs.append(f"필수 항목 없음: {k}")
    vis = post.get("visibility", "public")
    if vis not in VISIBILITY:
        errs.append(f"visibility 값이 이상함: {vis}")
    tags = post.get("hashtags", [])
    if len(tags) > 30:
        errs.append(f"해시태그가 30개를 넘음: {len(tags)}")
    for j, h in enumerate(tags):
        if " " in h or h.startswith("#"):
            errs.append(f"hashtags[{j}] 형식: 공백·# 없이 적기 ({h})")

    # 블록 구조
    for i, b in enumerate(post.get("blocks", [])):
        t = b.get("type")
        if t not in BLOCK_TYPES:
            errs.append(f"blocks[{i}] 알 수 없는 type: {t}")
            continue
        if t == "image":
            f = b.get("file")
            if not f:
                errs.append(f"blocks[{i}] image에 file 없음")
            elif pkg_dir and not os.path.isfile(os.path.join(pkg_dir, f)):
                errs.append(f"blocks[{i}] 이미지 파일 없음: {f}")
            if b.get("link") and not b["link"].startswith("http"):
                errs.append(f"blocks[{i}] link는 http로 시작해야 함")
        if t == "bullets" and not b.get("items"):
            errs.append(f"blocks[{i}] bullets에 items 없음")
        for L in b.get("links", []) or []:
            if not L.get("text") or not str(L.get("url", "")).startswith("http"):
                errs.append(f"blocks[{i}] links 형식: {{text, url(http...)}} 필요")
            else:
                body = b.get("text", "") + " ".join(b.get("items", []) or [])
                if L["text"] not in body.replace("**", ""):
                    errs.append(f"blocks[{i}] 링크 글자 '{L['text']}'가 본문에 없음")

    # 글자 점검: 금지어·이모지·URL
    for where, txt in visible_texts(post):
        plain = (txt or "").replace("**", "")
        for w in FORBIDDEN:
            if w in plain:
                errs.append(f"금지어 '{w}' ({where})")
        if EMOJI_RE.search(plain):
            errs.append(f"이모지 있음 ({where})")
        m = URL_RE.search(plain)
        if m:
            errs.append(f"URL 노출 '{m.group(0)}' ({where})")

    # 스포라이브 광고가 있으면 광고 표기·고지 확인
    alltext = " ".join(t for _, t in visible_texts(post))
    if "스포라이브" in alltext:
        if "광고" not in alltext:
            errs.append("스포라이브 언급이 있는데 '광고' 표기가 없음")
        for need in ("등급분류", "청소년이용불가"):
            if need not in alltext:
                errs.append(f"스포라이브 고지 문구 없음: {need}")

    # 예약 시각
    ra = post.get("reserve_at")
    if mode == "reserve" and not ra:
        errs.append("--reserve인데 reserve_at이 없음")
    if ra:
        try:
            dt = parse_kst(ra)
            if mode == "reserve" and dt < now + timedelta(minutes=10):
                errs.append(f"reserve_at이 지났거나 10분 이내: {dt:%Y-%m-%d %H:%M}")
            if dt.minute % 10:
                errs.append("reserve_at 분은 10분 단위만 가능(네이버 예약 칸이 00/10/…/50)")
            if dt > now + timedelta(days=90):
                errs.append("reserve_at이 90일보다 멀리 있음")
            ko = post.get("kickoff_at")
            if ko and dt > parse_kst(ko) - timedelta(hours=3):
                errs.append("경기 글 예약 시각이 킥오프 3시간 전보다 늦음")
        except ValueError:
            errs.append(f"reserve_at 형식 오류: {ra}")
    return errs
