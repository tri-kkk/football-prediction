"""플픽 원고 md -> 발행 패키지(post.json + 이미지) 변환."""
import json, re, sys, os, shutil
MOB="https://m.spolive.com/affliate?recom=e1f7b0da2e20960f7de4061e3dcda3b0:6938644b66eb915c27c306cca45447e2"
PC="https://spolive.com/affliate?recom=e1f7b0da2e20960f7de4061e3dcda3b0:6938644b66eb915c27c306cca45447e2"
OUT="/mnt/project-files/playbypick/visuals/out/"
def spans(t):
    bold=re.findall(r"\*\*(.+?)\*\*",t); return t.replace("**",""), bold
def build(md_path, pid, title, category, reserve_at, kickoff_at, outdir):
    s=open(md_path,encoding="utf-8").read()
    body=s.split("## 본문",1)[1].split("\n---\n",1)[0]
    lines=body.split("\n")[1:]
    blocks=[]; tags=[]; images=[]; mode=None; i=0
    while i<len(lines):
        L=lines[i].strip(); i+=1
        if not L: mode=None if mode!="bullets" else mode; 
        if not L: continue
        if L.startswith("〔서식:"):
            if "인용구" in L: mode="quote"
            elif "구분선" in L: blocks.append({"type":"divider"}); mode=None
            elif "소제목보다 작은" in L: mode="subheading"
            elif "소제목" in L: mode="heading"
            elif "글머리" in L: mode="bullets"; blocks.append({"type":"bullets","items":[]})
            continue
        if L.startswith("〔링크:"):
            if '"모바일"' in L and blocks and blocks[-1]["type"]=="paragraph" and "모바일 | PC" in blocks[-1]["text"]:
                blocks[-1]["links"]=[{"text":"모바일","url":MOB},{"text":"PC","url":PC}]
            continue  # 발행 후 채우는 글 사이 링크는 지금은 생략
        if L.startswith("[이미지:"):
            fn=re.search(r"([\w\-]+\.png)",L).group(1)
            b={"type":"image","file":fn}
            if "이미지 링크" in L: b["link"]=MOB
            if "대표" in L: b["cover"]=True
            blocks.append(b); images.append(fn); continue
        if L.startswith("#"):
            tags=[t.lstrip("#") for t in L.split()]; continue
        text,bold=spans(L)
        if mode=="bullets" and L.startswith("- "):
            t,b=spans(L[2:]); blocks[-1]["items"].append({"text":t,"bold":b}); continue
        if mode in("quote","heading","subheading"):
            blocks.append({"type":mode,"text":text}); mode=None; continue
        mode=None
        if text.startswith("(이 글에는") or text.startswith("스포라이브는 ㈜스포피드"):
            blocks.append({"type":"note","text":text}); continue
        blocks.append({"type":"paragraph","text":text,"bold":bold})
    pkg={"id":pid,"title":title,"category":category,"visibility":"public","reserve_at":reserve_at,"kickoff_at":kickoff_at,"hashtags":tags,"blocks":blocks,"source":os.path.basename(md_path)}
    d=os.path.join(outdir,pid); os.makedirs(d,exist_ok=True)
    json.dump(pkg,open(os.path.join(d,"post.json"),"w",encoding="utf-8"),ensure_ascii=False,indent=1)
    for fn in images: shutil.copy(OUT+fn,d)
    return pkg
if __name__=="__main__":
    a=json.loads(sys.argv[1]); print(json.dumps(build(**a),ensure_ascii=False)[:600])
