"""네이버 스마트에디터 조작. 디버그 Chrome(9222, ChromeDebug 프로필)에 붙는다.

확인된 셀렉터(2026-12-17):
- 발행 패널: 위쪽 button[data-click-area="tpb.publish"] 로 열고/닫기(토글).
  패널 안 최종 발행 = button[data-click-area="tpb*i.publish"]. (tpb*i.down 은 '발행 설정' 접기일 뿐)
- 임시저장 = tpb.save, 저장 개수 = tpb*s.count
- 카테고리 = tpb*i.category → label 목록(하위는 '하위 카테고리' 접두)
- 공개 = label[for=open_public|open_neighbor|open_both_neighbor|open_private]
- 발행 시간 = label[for=radio_time1](현재) / radio_time2(예약) → input[class*=input_date](읽기 전용, jQuery UI 달력),
  select[class*=hour_option], select[class*=minute_option](00~50, 10분 단위)
- 태그 = input#tag-input + Enter
"""
import json
import os
import re
import subprocess
import time
import urllib.request

from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.action_chains import ActionChains
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import Select

BLOG_ID = "playbypick"
WRITE_URL = f"https://blog.naver.com/{BLOG_ID}/postwrite"


class StopError(Exception):
    """사람이 봐야 하는 상황(로그인 풀림, 캡차, 화면 구조 변경). code 로 구분."""

    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def chrome_alive():
    try:
        with urllib.request.urlopen("http://127.0.0.1:9222/json/version", timeout=3) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception:
        return None


def find_chrome():
    for base in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
        p = os.path.join(os.environ.get(base, ""), "Google", "Chrome", "Application", "chrome.exe")
        if os.path.isfile(p):
            return p
    return None


def launch_chrome(timeout=30):
    """꺼져 있는 ChromeDebug 창을 같은 프로필로 다시 띄우고 9222 포트가 열릴 때까지 기다린다."""
    exe = find_chrome()
    if not exe:
        raise StopError("chrome_down", "chrome.exe를 찾지 못함")
    profile = os.path.join(os.environ["USERPROFILE"], "ChromeDebug")
    if not os.path.isdir(profile):
        raise StopError("chrome_down", "ChromeDebug 프로필 폴더가 없음")
    # 옵션은 open_chrome.bat 과 같게 둔다
    args = [exe, "--remote-debugging-port=9222", f"--user-data-dir={profile}",
            "--disable-blink-features=AutomationControlled", "--lang=ko-KR", "--start-maximized",
            f"https://blog.naver.com/{BLOG_ID}"]
    std = dict(stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    group = subprocess.CREATE_NEW_PROCESS_GROUP
    try:
        # 작업 스케줄러 작업이 끝나도 창이 같이 닫히지 않게 작업 묶음(job)에서 떼어 낸다
        subprocess.Popen(args, creationflags=group | subprocess.CREATE_BREAKAWAY_FROM_JOB, **std)
    except OSError:
        subprocess.Popen(args, creationflags=group, **std)
    end = time.time() + timeout
    while time.time() < end:
        if chrome_alive():
            time.sleep(3)  # 첫 탭이 열릴 시간
            return
        time.sleep(1)
    raise StopError("chrome_down", f"ChromeDebug 창을 다시 띄웠지만 {timeout}초 안에 9222 포트가 열리지 않음")


def connect():
    if not chrome_alive():
        print("[Chrome] 9222 창이 꺼져 있어 다시 띄웁니다")
        launch_chrome()
        print("[Chrome] 다시 띄움")
    o = webdriver.ChromeOptions()
    o.add_experimental_option("debuggerAddress", "127.0.0.1:9222")
    d = webdriver.Chrome(service=Service(), options=o)
    d.implicitly_wait(2)
    return d


def logged_in(d):
    # 지금 열린 탭이 네이버가 아니어도(창을 막 띄웠을 때 등) 네이버 쿠키를 본다. 값은 쓰지 않는다
    r = d.execute_cdp_cmd("Network.getCookies", {"urls": ["https://blog.naver.com/"]})
    return any(c["name"] in ("NID_AUT", "NID_SES") for c in r.get("cookies", []))


def frame(d):
    d.switch_to.default_content()
    fr = d.find_elements(By.CSS_SELECTOR, "iframe#mainFrame")
    if fr:
        d.switch_to.frame(fr[0])


def screenshot(d, path):
    d.switch_to.default_content()
    d.save_screenshot(path)
    frame(d)


def page_alarm(d):
    """캡차·보안 확인·로그인 화면이면 그 이름을 돌려준다."""
    d.switch_to.default_content()
    url = d.current_url
    if "nid.naver.com" in url:
        return "login_required"
    txt = d.execute_script("return document.body ? document.body.innerText.substring(0,3000) : ''") or ""
    for w in ("자동입력 방지", "보안문자", "captcha", "CAPTCHA", "새로운 기기", "보호조치"):
        if w in txt:
            return "captcha"
    return None


def ensure_window_visible(d):
    """창이 최소화돼 있으면(visibilityState=hidden) 에디터가 클릭·입력을 못 받는다. 창을 보통 상태로 되돌린다."""
    d.switch_to.default_content()
    if d.execute_script("return document.visibilityState") == "visible":
        return False
    # 창 상태가 '최대화'로 보고돼도 실제로는 내려가 있는 경우가 있어 최소화→보통→최대화 순서로 되살린다
    wid = d.execute_cdp_cmd("Browser.getWindowForTarget", {})["windowId"]
    for st in ("minimized", "normal", "maximized"):
        d.execute_cdp_cmd("Browser.setWindowBounds", {"windowId": wid, "bounds": {"windowState": st}})
        time.sleep(1)
    time.sleep(1)
    if d.execute_script("return document.visibilityState") != "visible":
        d.execute_cdp_cmd("Browser.setWindowBounds", {"windowId": wid, "bounds": {"windowState": "normal"}})
        time.sleep(1.5)
    if d.execute_script("return document.visibilityState") != "visible":
        raise StopError("window_hidden", "Chrome 창이 화면에 보이지 않아 에디터가 입력을 받지 않음")
    return True


def open_editor(d):
    ensure_window_visible(d)
    if not logged_in(d):
        raise StopError("login_required", "네이버 로그인이 풀려 있음")
    d.switch_to.default_content()
    d.get(WRITE_URL)
    time.sleep(6)
    alarm = page_alarm(d)
    if alarm:
        raise StopError(alarm, f"에디터 대신 다른 화면: {alarm} ({d.current_url})")
    frame(d)
    for _ in range(20):
        if d.find_elements(By.CSS_SELECTOR, ".se-title-text .se-text-paragraph"):
            break
        time.sleep(1)
    else:
        raise StopError("editor_changed", "에디터 제목 칸을 찾지 못함")
    time.sleep(2)
    # '작성 중인 글' 이어쓰기 팝업은 취소(새 글), 도움말은 닫기
    d.execute_script(
        "var c=document.querySelector('.se-popup-button-cancel');if(c&&c.offsetParent!==null)c.click();"
        "var h=document.querySelector('.se-help-panel-close-button');if(h&&h.offsetParent!==null)h.click();"
    )
    time.sleep(1.5)


def type_title(d, title):
    # 에디터가 막 열렸을 때 투명 레이어가 클릭을 가로채는 경우가 있어 몇 번 다시 시도한다
    for k in range(6):
        try:
            p = d.find_element(By.CSS_SELECTOR, ".se-title-text .se-text-paragraph")
            if k < 2:
                p.click()
            else:
                # 빈 에디터에서는 se-container가 제목 위를 덮고 있어 실제 마우스 클릭으로 넘긴다
                ActionChains(d).move_to_element(p).click().perform()
            break
        except Exception:
            if k == 5:
                raise
            time.sleep(1.5)
    time.sleep(0.6)
    ActionChains(d).send_keys(title).perform()
    time.sleep(0.8)
    got = d.execute_script("return document.querySelector('.se-title-text').textContent.trim();")
    return got == title.strip(), got


def paste_html(d, html_content):
    """HTML을 클립보드에 쓰고 본문에서 실제 Ctrl+V (에디터가 서식을 직접 처리)."""
    try:
        d.execute_cdp_cmd("Browser.grantPermissions", {"permissions": ["clipboardReadWrite", "clipboardSanitizedWrite"]})
    except Exception:
        pass
    res = d.execute_async_script(
        """var html=arguments[0],cb=arguments[arguments.length-1];
        var plain=html.replace(/<[^>]*>/g,'');
        navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),
          'text/plain':new Blob([plain],{type:'text/plain'})})]).then(function(){cb('ok')}).catch(function(e){cb('error:'+e.message)});""",
        html_content,
    )
    if res != "ok":
        raise StopError("clipboard", f"클립보드 쓰기 실패: {res}")
    els = d.find_elements(By.CSS_SELECTOR, '.se-component[data-a11y-title="본문"] .se-text-paragraph')
    if not els:
        paras = d.find_elements(By.CSS_SELECTOR, ".se-text-paragraph")
        els = [paras[1] if len(paras) > 1 else paras[0]]
    els[0].click()
    time.sleep(1.2)
    ActionChains(d).key_down(Keys.CONTROL).send_keys("v").key_up(Keys.CONTROL).perform()
    time.sleep(4)


_HOOK = """
if(!window.__hooked){window.__hooked=true;
 var oc=HTMLInputElement.prototype.click;
 HTMLInputElement.prototype.click=function(){if(this.type==='file'){window.__fi=this;if(!this.isConnected){this.style.display='none';document.body.appendChild(this);}return;}return oc.apply(this,arguments);};
 if(HTMLInputElement.prototype.showPicker){var sp=HTMLInputElement.prototype.showPicker;HTMLInputElement.prototype.showPicker=function(){if(this.type==='file'){window.__fi=this;if(!this.isConnected){this.style.display='none';document.body.appendChild(this);}return;}return sp.apply(this,arguments);};}
}
window.__fi=null; return true;"""


def clear_marker(d, marker):
    """자리 표시 문단을 실제 클릭+Shift+Home+Backspace로 비워 커서를 그 자리에 둔다."""
    el = d.execute_script(
        """var m=arguments[0];var ps=document.querySelectorAll('.se-text-paragraph');
        for(var i=0;i<ps.length;i++){if(ps[i].textContent.trim()===m){ps[i].scrollIntoView({block:'center'});return ps[i];}}return null;""",
        marker,
    )
    if not el:
        return False
    time.sleep(0.8)
    ActionChains(d).click(el).perform()
    time.sleep(0.5)
    ActionChains(d).send_keys(Keys.END).key_down(Keys.SHIFT).send_keys(Keys.HOME).key_up(Keys.SHIFT).perform()
    time.sleep(0.3)
    ActionChains(d).send_keys(Keys.BACKSPACE).perform()
    time.sleep(0.5)
    left = d.execute_script(
        "var m=arguments[0];return Array.from(document.querySelectorAll('.se-text-paragraph')).some(function(p){return p.textContent.indexOf(m)>=0;});",
        marker,
    )
    return not left


def upload_image_here(d, path):
    d.execute_script(_HOOK)
    n0 = len(d.find_elements(By.CSS_SELECTOR, ".se-component.se-image"))
    d.find_element(By.CSS_SELECTOR, 'button[data-name="image"]').click()
    fi = None
    for _ in range(20):
        time.sleep(0.5)
        fi = d.execute_script("return window.__fi;")
        if fi:
            break
    if not fi:
        raise StopError("editor_changed", "사진 파일 입력칸을 잡지 못함")
    fi.send_keys(path)
    for _ in range(60):
        time.sleep(1)
        imgs = d.find_elements(By.CSS_SELECTOR, ".se-component.se-image")
        if len(imgs) > n0:
            srcs = d.execute_script("return Array.from(document.querySelectorAll('.se-component.se-image img')).map(function(i){return i.src.substring(0,8)});")
            if all(s.startswith("http") for s in srcs):
                return len(imgs) - 1  # 새 이미지의 순번(문서 순서가 아닐 수 있어 호출 측에서 다시 찾음)
    raise StopError("upload_timeout", f"이미지 업로드 시간 초과: {path}")


def set_cover(d, idx):
    """idx 번째 이미지를 대표로. 이미 대표면 그대로. 대표 이미지의 순번을 돌려준다."""
    cur = d.execute_script(
        "var c=document.querySelectorAll('.se-component.se-image');for(var i=0;i<c.length;i++){var b=c[i].querySelector('.se-set-rep-image-button');if(b&&b.className.indexOf('se-is-selected')>=0)return i;}return -1;"
    )
    if cur == idx:
        return cur
    comps = d.find_elements(By.CSS_SELECTOR, ".se-component.se-image")
    img = comps[idx].find_element(By.CSS_SELECTOR, "img")
    d.execute_script("arguments[0].scrollIntoView({block:'center'})", img)
    time.sleep(0.8)
    ActionChains(d).click(img).perform()
    time.sleep(0.8)
    d.execute_script("arguments[0].querySelector('.se-set-rep-image-button').click()", comps[idx])
    time.sleep(1)
    return d.execute_script(
        "var c=document.querySelectorAll('.se-component.se-image');for(var i=0;i<c.length;i++){var b=c[i].querySelector('.se-set-rep-image-button');if(b&&b.className.indexOf('se-is-selected')>=0)return i;}return -1;"
    )


def link_image(d, img_index, url):
    """문서 안 img_index 번째 이미지에 링크."""
    imgs = d.find_elements(By.CSS_SELECTOR, ".se-component.se-image img")
    b = imgs[img_index]
    d.execute_script("arguments[0].scrollIntoView({block:'center'})", b)
    time.sleep(0.8)
    ActionChains(d).click(b).perform()
    time.sleep(1)
    d.find_element(By.CSS_SELECTOR, 'button[data-name="image-link"]').click()
    time.sleep(1)
    i = d.find_element(By.CSS_SELECTOR, "input.se-custom-layer-link-input")
    i.click()
    i.clear()
    i.send_keys(url)
    time.sleep(0.5)
    d.find_element(By.CSS_SELECTOR, "button.se-custom-layer-link-apply-button").click()
    time.sleep(1.2)


def editor_counts(d):
    return d.execute_script(
        """var m=document.querySelector('.se-main-container')||document.body;
        var links=Array.from(m.querySelectorAll('.se-link[data-href]')).map(function(a){return a.getAttribute('data-href')});
        return {quote:m.querySelectorAll('.se-component.se-quotation').length,
          bullets:m.querySelectorAll('.se-component ul, .se-component ol').length,
          divider:m.querySelectorAll('.se-component.se-horizontalLine').length,
          image:m.querySelectorAll('.se-component.se-image').length,
          image_link:Array.from(m.querySelectorAll('.se-component.se-image .se-image-link-icon')).filter(function(e){return e.getBoundingClientRect().width>0}).length,
          text_link:m.querySelectorAll('.se-component.se-text .se-link[data-href]').length,
          bold:m.querySelectorAll('.se-component.se-text .se-text-paragraph b').length,
          leftover_markers:((m.textContent||'').match(/IMGSLOT\\d+/g)||[]).length,
          links:links.slice(0,20)};"""
    )


# ---------- 발행 패널 ----------
_PANEL_VIS = (
    "var b=document.querySelector('button[data-click-area=\"tpb*i.publish\"]');if(!b)return false;"
    "var r=b.getBoundingClientRect();return b.offsetParent!==null&&r.width>0&&r.height>0;"
)


def panel_open(d):
    return d.execute_script(_PANEL_VIS)


def open_panel(d):
    if not panel_open(d):
        d.execute_script("document.querySelector('button[data-click-area=\"tpb.publish\"]').click()")
        time.sleep(2)
    if not panel_open(d):
        raise StopError("editor_changed", "발행 패널이 열리지 않음")


def close_panel(d):
    if panel_open(d):
        d.execute_script("document.querySelector('button[data-click-area=\"tpb.publish\"]').click()")
        time.sleep(1.5)
    return not panel_open(d)


def _norm(s):
    s = s.replace("하위 카테고리", "")
    return re.sub(r"[^0-9A-Za-z가-힣]", "", s)


def pick_category(d, category):
    """'상위 > 하위' 또는 '상위'. 성공하면 버튼에 보이는 글자를 돌려준다."""
    parts = [p.strip() for p in category.split(">")]
    btn = d.find_element(By.CSS_SELECTOR, 'button[data-click-area="tpb*i.category"]')
    btn.click()
    time.sleep(1.5)
    labels = d.execute_script(
        "return Array.from(document.querySelectorAll('label')).filter(function(l){return l.offsetParent!==null && l.parentElement.className.toString().indexOf('option')===0;}).map(function(l){return [l.getAttribute('for'), l.textContent.replace(/\\s+/g,' ').trim()];});"
    )
    target = None
    if len(parts) == 1:
        for f, t in labels:
            if not t.startswith("하위") and _norm(t) == _norm(parts[0]):
                target = f
    else:
        inside = False
        for f, t in labels:
            if not t.startswith("하위"):
                inside = _norm(t) == _norm(parts[0])
            elif inside and _norm(t) == _norm(parts[-1]):
                target = f
    if not target:
        btn.click()
        raise StopError("category_missing", f"카테고리를 찾지 못함: {category}")
    d.execute_script("document.querySelector('label[for=\"'+arguments[0]+'\"]').click()", target)
    time.sleep(1.2)
    return d.find_element(By.CSS_SELECTOR, 'button[data-click-area="tpb*i.category"]').text.replace("\n", " ")


VIS_ID = {"public": "open_public", "neighbor": "open_neighbor", "both_neighbor": "open_both_neighbor", "private": "open_private"}


def set_visibility(d, vis):
    i = VIS_ID[vis]
    d.execute_script("document.querySelector('label[for=\"'+arguments[0]+'\"]').click()", i)
    time.sleep(0.5)
    return d.execute_script("return document.getElementById(arguments[0]).checked", i)


def add_tags(d, tags):
    ti = d.find_element(By.CSS_SELECTOR, "input#tag-input")
    for t in tags:
        ti.click()
        ti.send_keys(t)
        time.sleep(0.3)
        ti.send_keys(Keys.ENTER)
        time.sleep(0.4)
    box = d.execute_script(
        "var t=document.querySelector('#tag-input');var p=t;for(var k=0;k<4&&p;k++)p=p.parentElement;return p?p.innerText:'';"
    ) or ""
    return [t for t in tags if ("#" + t) in box or t in box]


def set_reserve(d, dt):
    """예약 시간 칸 채우기(최종 발행 버튼은 누르지 않는다). 칸 값 그대로 돌려준다."""
    d.execute_script("document.querySelector('label[for=\"radio_time2\"]').click()")
    time.sleep(1)
    d.execute_script("document.querySelector('input[class*=\"input_date\"]').click()")
    time.sleep(1)
    want = f"{dt.year}년 {dt.month}월"
    for _ in range(4):
        title = d.execute_script("var t=document.querySelector('.ui-datepicker-title');return t?t.textContent.trim():''")
        if re.sub(r"\s", "", title or "") == re.sub(r"\s", "", want):
            break
        d.execute_script("document.querySelector('.ui-datepicker-next').click()")
        time.sleep(0.6)
    else:
        raise StopError("reserve_ui", f"달력에서 {want}로 못 넘어감")
    r = d.execute_script(
        "var day=arguments[0];var b=Array.from(document.querySelectorAll('.ui-datepicker td:not(.ui-state-disabled) button')).find(function(x){return x.textContent.trim()===day;});if(!b)return 'nobtn';b.click();return 'ok';",
        str(dt.day),
    )
    if r != "ok":
        raise StopError("reserve_ui", f"달력에서 {dt.day}일을 고를 수 없음")
    time.sleep(0.8)
    Select(d.find_element(By.CSS_SELECTOR, 'select[class*="hour_option"]')).select_by_value(f"{dt.hour:02d}")
    time.sleep(0.4)
    Select(d.find_element(By.CSS_SELECTOR, 'select[class*="minute_option"]')).select_by_value(f"{dt.minute:02d}")
    time.sleep(0.4)
    got = d.execute_script(
        "return [document.querySelector('input[class*=input_date]').value,document.querySelector('select[class*=hour_option]').value,document.querySelector('select[class*=minute_option]').value]"
    )
    ok = got == [f"{dt.year}. {dt.month}. {dt.day}", f"{dt.hour:02d}", f"{dt.minute:02d}"]
    return ok, got


def set_now(d):
    d.execute_script("document.querySelector('label[for=\"radio_time1\"]').click()")
    time.sleep(0.5)


def save_draft(d):
    close_panel(d)
    before = d.find_element(By.CSS_SELECTOR, 'button[data-click-area="tpb*s.count"]').text.strip()
    d.execute_script("document.querySelector('button[data-click-area=\"tpb.save\"]').click()")
    time.sleep(4)
    after = d.find_element(By.CSS_SELECTOR, 'button[data-click-area="tpb*s.count"]').text.strip()
    return before, after


def final_publish(d):
    """패널 안 최종 '발행'. --reserve 모드에서만 부른다."""
    d.find_element(By.CSS_SELECTOR, 'button[data-click-area="tpb*i.publish"]').click()
    for _ in range(30):
        time.sleep(1)
        d.switch_to.default_content()
        url = d.current_url
        if "postwrite" not in url and "Redirect=Write" not in url:
            return url
        frame(d)
    return None
