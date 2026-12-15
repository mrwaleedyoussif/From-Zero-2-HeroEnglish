"""Placement Test Bank 4000 (Word books + PB_Master_Index.xlsx) → content/placement/<LEVEL>.json,
public/placement/pics/<name>.png and content/placement/tasks.json (writing and speaking tasks).
Usage: python3 -I convert.py <folder with PB_Master_Index.xlsx and the PB_*.docx> <repo root>"""
import collections, glob, json, os, re, sys
import docx
import openpyxl
from docx.oxml.ns import qn
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tasks import read_tasks  # noqa: E402

SRC, REPO = sys.argv[1], sys.argv[2]
LEVEL = {"Pre-A1": "PA1", "A1": "A1", "A1+": "A1P", "A2": "A2", "A2+": "A2P", "B1": "B1",
         "B1+": "B1P", "B2": "B2", "B2+": "B2P", "C1": "C1", "C2": "C2"}
SKILL = {"Grammar": "GR", "Vocabulary": "VO", "Reading": "RD", "Listening": "LS"}
AGE = {"Young": "Y", "Teens": "T", "Adults": "A"}
TYPE = {"G1": "gap_fill", "G2": "correct_sentence", "G3": "error_identification", "G4": "word_order",
        "G5": "same_meaning", "G6": "grammar_in_context", "V1": "picture_word", "V2": "meaning",
        "V3": "word_in_context", "V4": "collocation", "V5": "word_formation", "V6": "phrasal_idiom",
        "V7": "register_precision", "R1": "notice", "R2": "short_text", "R3": "long_text",
        "L1": "picture_choice", "L2": "short_dialogue", "L3": "long_listening"}
# Share of learners at the item's own level expected to answer right, by the book's step.
STEP_P = {1: 0.8, 2: 0.65, 3: 0.5}
BAND = {1: "entry", 2: "core", 3: "stretch"}
META = re.compile(r"^(PB-(?:GR|VO|RE|LI)-[A-Z0-9]+-[YTA]-\d{4}) · ")
RET = re.compile(r"^(PB-RET-\S+) · (\d+) words$")
LIT = re.compile(r"^(PB-LIT-\S+) – (.*)$")
LIT_END = re.compile(r"^Words: (\d+) · Questions: ")
SPEED = re.compile(r"^Speed: (\d+)")
ARABIC = re.compile(r"[؀-ۿ]")
BOUNDARY = re.compile(r"^(Level .* – \d+ items|(Young learners|Teens|Adults).* – \d+ items|How to use)")
BLIP = "{http://schemas.openxmlformats.org/drawingml/2006/main}blip"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed"


def paragraphs(path):
    """(text, [image bytes]) for every paragraph, tables included, in document order."""
    d = docx.Document(path)
    parts = d.part.related_parts
    for p in d.element.body.iter(qn("w:p")):
        text = "".join(t.text or "" for t in p.iter(qn("w:t"))).strip()
        yield text, [parts[b.get(REL)].blob for b in p.iter(BLIP) if b.get(REL) in parts]


def items():
    wb = openpyxl.load_workbook(os.path.join(SRC, "PB_Master_Index.xlsx"), read_only=True)
    rows = list(wb["MCQ Items"].iter_rows(values_only=True))
    for r in rows[1:]:
        yield dict(zip(rows[0], r))


def stem_of(x):
    q = str(x["Question"]).strip()
    if x["Format"] != "G3":
        return q
    parts = iter("abcd")
    return re.sub(r"\{([^}]*)\}", lambda m: f"[[{next(parts)}:{m.group(1)}]]", q)


def passages(path):
    out, block = {}, []
    for text, _ in paragraphs(path):
        m = RET.match(text)
        if m:
            title = block[0] if len(block) > 1 else None
            out[m.group(1)] = {"title": title, "text": "\n".join(block[1:] if title else block),
                               "words": int(m.group(2))}
            block = []
        elif not text:
            continue
        elif META.match(text) or ARABIC.search(text) or BOUNDARY.match(text):
            block = []
        else:
            block.append(text)
    return out


def scripts(path):
    out, cur, wpm = {}, None, None
    for text, _ in paragraphs(path):
        if SPEED.match(text):
            wpm = int(SPEED.match(text).group(1))
        m = LIT.match(text)
        if m:
            cur = out[m.group(1)] = {"title": m.group(2), "lines": [], "wpm": wpm}
        elif cur and LIT_END.match(text):
            cur = None
        elif cur and text:
            cur["lines"].append(text)
    return out


def script_set(sid, s, level):
    names, lines = [], []
    for line in s["lines"]:
        m = re.match(r"^([A-Z][\w .'’-]{0,30}?): (.*)$", line)
        who = m.group(1) if m else (names[-1] if names else "Speaker")
        if who not in names:
            names.append(who)
        said = m.group(2) if m else line
        lines.append(f"[S{names.index(who) + 1}] {said}")
    speakers = [{"tag": f"S{i + 1}", "name": n, "voice": n.lower()} for i, n in enumerate(names)]
    return {"id": sid, "level": level, "kind": "script", "title": s["title"], "genre": "recording",
            "topic": "", "text": "\n".join(lines), "plays": 2, "wpm": s["wpm"] or 120,
            "speakers": speakers}


def pictures(bank):
    """Name → image, from the picture questions: one picture after the stem, or four options."""
    found, item, blobs = {}, None, []
    for path in glob.glob(os.path.join(SRC, "PB_VO_G1_*.docx")) + glob.glob(os.path.join(SRC, "PB_LI_G1_*.docx")):
        for text, imgs in paragraphs(path):
            if re.match(r"^\d+\. ", text):
                continue  # the coloured row shape sits on the question line
            blobs += imgs
            m = META.match(text)
            if m:
                x = bank.get(m.group(1))
                names = re.findall(r"\{pic:(\w+)\}", " ".join(str(x[k]) for k in
                                   ("Question", "Option a", "Option b", "Option c", "Option d"))) if x else []
                if len(names) == len(blobs):
                    for n, b in zip(names, blobs):
                        found.setdefault(n, b)
                elif names:
                    print("pictures do not match", m.group(1), len(names), len(blobs))
                blobs = []
    return found


def main():
    bank = {x["ID"]: x for x in items()}
    books = glob.glob(os.path.join(SRC, "PB_RE_*.docx"))
    texts = {k: v for p in books for k, v in passages(p).items()}
    recs = {k: v for p in glob.glob(os.path.join(SRC, "PB_LI_Scripts_*.docx")) for k, v in scripts(p).items()}
    per = collections.defaultdict(lambda: {"items": [], "sets": {}})
    for x in bank.values():
        lv, step, sid = LEVEL[x["Level"]], int(x["Step"]), x["Text/Recording ID"]
        opts = [{"oid": f"o{i + 1}", "text": str(x["Option " + k]).strip()} for i, k in enumerate("abcd")]
        item = {"id": x["ID"], "skill": SKILL[x["Skill"]], "subskill": str(x["Point tested"]),
                "can_do": f"{x['Skill']} – {x['Point tested']}", "type": TYPE[x["Format"]], "band": BAND[step],
                "p": STEP_P[step], "pool": "placement", "topic": "",
                "age": AGE[str(x["Age group"]).split()[0]], "stem": stem_of(x), "options": opts,
                "answer": "o" + str("abcd".index(x["Key"]) + 1), "why": str(x["Reason"] or ""),
                "why_ar": ""}
        if sid:
            item["set"] = sid
            sets = per[lv]["sets"]
            if sid.startswith("PB-RET-") and sid not in sets:
                t = texts[sid]
                sets[sid] = {"id": sid, "level": lv, "kind": "passage", "genre": "text", "topic": "",
                             "text": t["text"], **({"title": t["title"]} if t["title"] else {})}
            elif sid.startswith("PB-LIT-") and sid not in sets:
                sets[sid] = script_set(sid, recs[sid], lv)
        per[lv]["items"].append(item)
    for lv, d in per.items():
        with open(os.path.join(REPO, "content/placement", f"{lv}.json"), "w") as f:
            json.dump({"level": lv, "items": d["items"], "sets": list(d["sets"].values())}, f,
                      ensure_ascii=False, indent=1)
            f.write("\n")
        print(lv, len(d["items"]), "items", len(d["sets"]), "sets")
    pics = pictures(bank)
    os.makedirs(os.path.join(REPO, "public/placement/pics"), exist_ok=True)
    for name, blob in pics.items():
        with open(os.path.join(REPO, "public/placement/pics", f"{name}.png"), "wb") as f:
            f.write(blob)
    wanted = {n for x in bank.values() for n in re.findall(r"\{pic:(\w+)\}", str(list(x.values())))}
    print(len(pics), "pictures; missing", sorted(wanted - set(pics)))
    tasks, task_pics = read_tasks(SRC, LEVEL, AGE, paragraphs)
    os.makedirs(os.path.join(REPO, "public/placement/tasks"), exist_ok=True)
    for tid, blobs in task_pics.items():
        for n, blob in enumerate(blobs):
            with open(os.path.join(REPO, "public/placement/tasks", f"{tid}-{n + 1}.png"), "wb") as f:
                f.write(blob)
    with open(os.path.join(REPO, "content/placement/tasks.json"), "w") as f:
        json.dump(tasks, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(len(tasks["tasks"]), "writing and speaking tasks")


main()
