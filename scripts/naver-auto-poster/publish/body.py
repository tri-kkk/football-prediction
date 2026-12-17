"""post.json blocks -> 네이버 스마트에디터에 붙여 넣을 HTML.

붙여넣기로 먹는 서식(2026-12-17 확인): ul 목록, blockquote(인용구), hr(구분선),
span font-size·color, b, a 링크. 빈 줄은 <p><br></p>.
이미지는 자리 표시 문단(IMGSLOT0, IMGSLOT1 …)을 넣고, 붙여넣은 뒤 그 자리에 올린다.
"""
import html
import re

BR = "<p><br></p>"


def _inline(text, links=None):
    """글자 이스케이프 → **굵게** → 글자 링크."""
    s = html.escape(text or "", quote=False)
    s = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", s)
    for L in links or []:
        t = html.escape(L["text"], quote=False)
        a = f'<a href="{html.escape(L["url"], quote=True)}">{t}</a>'
        # 태그 밖 글자에서만, 첫 번째 것만 링크로 바꾼다
        parts = re.split(r"(<[^>]+>)", s)
        for k, part in enumerate(parts):
            if not part.startswith("<") and t in part:
                parts[k] = part.replace(t, a, 1)
                break
        s = "".join(parts)
    return s


def build_html(blocks):
    """(html, images) 를 돌려준다. images = [(marker, block), ...]"""
    out, images = [], []
    prev = None
    for b in blocks:
        t = b["type"]
        links = b.get("links")
        if t == "paragraph":
            if prev == "paragraph":
                out.append(BR)
            out.append(f"<p>{_inline(b['text'], links)}</p>")
        elif t == "note":
            out.append(f'<p><span style="font-size:13px;color:#8a8a8a">{_inline(b["text"], links)}</span></p>')
        elif t == "heading":
            out.append(BR + f'<p><b><span style="font-size:19px">{_inline(b["text"], links)}</span></b></p>')
        elif t == "subheading":
            out.append(BR + f'<p><b><span style="font-size:16px">{_inline(b["text"], links)}</span></b></p>')
        elif t == "quote":
            lines = (b.get("text") or "").split("\n")
            out.append("<blockquote>" + "<br>".join(_inline(x, links) for x in lines) + "</blockquote>")
        elif t == "bullets":
            out.append("<ul>" + "".join(f"<li>{_inline(i, links)}</li>" for i in b["items"]) + "</ul>")
        elif t == "divider":
            out.append(BR + "<hr>")
        elif t == "blank":
            out.append(BR)
        elif t == "image":
            m = f"IMGSLOT{len(images)}"
            images.append((m, b))
            out.append(f"<p>{m}</p>")
        prev = t
    return "".join(out), images


def expected_counts(blocks):
    """붙여넣은 뒤 에디터에서 확인할 개수."""
    c = {"quote": 0, "bullets": 0, "divider": 0, "image": 0, "image_link": 0, "text_link": 0, "bold": 0}
    for b in blocks:
        t = b["type"]
        if t in c:
            c[t] += 1
        if t == "image" and b.get("link"):
            c["image_link"] += 1
        c["text_link"] += len(b.get("links") or [])
        src = b.get("text", "") + " ".join(b.get("items", []) or [])
        c["bold"] += len(re.findall(r"\*\*(.+?)\*\*", src))
    return c
