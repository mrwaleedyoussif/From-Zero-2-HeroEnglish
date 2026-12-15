"""Writing and speaking tasks of the Placement Test Bank 4000, with model answers and the two
marking guides. Used by convert.py."""
import glob, os, re

META = re.compile(r"^(PB-(WR|SP)-[A-Z0-9]+-([YTA])-\d{4}) · ([^·]+) · (.*) · step (\d)$")
MODEL = re.compile(r"^(PB-WR-[A-Z0-9]+-[YTA]-\d{4}) – [^:]*: (.*)$")
NOISE = re.compile(r"^(Level .* – \d+ tasks|(Young learners|Teens|Adults).* – \d+ tasks)$")
ARABIC = re.compile(r"[؀-ۿ]")
END = ("Model answers", "Writing marking guide", "Speaking marking guide")
MODES = {"Include:": "include", "Examiner asks:": "asks", "Follow-up questions (if needed):": "follow"}


def guide(paragraphs, path, title):
    """The marking guide at the end of a book: criteria with their 5/3/1/0 descriptors, and bands."""
    out, on, crit = {"criteria": [], "bands": []}, False, None
    for text, _ in paragraphs(path):
        if text == title:
            on = True
        elif on and text and not ARABIC.search(text):
            m = re.match(r"^([0-5]) – (.*)$", text)
            b = re.match(r"^(\d+)–(\d+): (.*)$", text)
            if m and crit:
                crit["levels"][m.group(1)] = m.group(2)
            elif b:
                out["bands"].append({"from": int(b.group(1)), "to": int(b.group(2)), "means": b.group(3)})
            elif not text.startswith(("Give each", "Add the", "Deciding")):
                crit = {"name": text, "levels": {}}
                out["criteria"].append(crit)
    return out


def read_book(paragraphs, path, LEVEL, AGE, tasks, models, images):
    cur, mode, prev, last = None, None, None, None
    for text, imgs in paragraphs(path):
        if text in END:
            cur = None
            mode = "models" if text == "Model answers" else "end"
            continue
        if mode == "models":
            m = MODEL.match(text)
            if m:
                models[m.group(1)] = m.group(2)
            continue
        m = META.match(text)
        if m:
            if cur and last and cur[last] and cur[last][-1] == prev:
                cur[last].pop()  # that line was this task's title, not part of the last task
            sid, kind, age, level, rest, step = m.groups()
            parts = [p.strip() for p in rest.split(" · ")]
            cur = {"id": sid, "kind": "writing" if kind == "WR" else "speaking",
                   "level": LEVEL[level.strip()], "age": age, "title": prev or "",
                   "type": parts[0], "topic": parts[-1] if len(parts) > 1 else "", "step": int(step),
                   "prompt": [], "prompt_ar": "", "include": [], "asks": [], "follow": [],
                   "length": "", "time": "", "sample": ""}
            tasks.append(cur)
            mode = None
            continue
        if text and not NOISE.match(text):
            prev = text
        if not cur:
            continue
        images.setdefault(cur["id"], []).extend(imgs)
        if not text or NOISE.match(text):
            continue
        if text in MODES:
            mode = MODES[text]
        elif text.startswith("Length: "):
            cur["length"], mode = text[8:], None
        elif text.startswith("Time: "):
            cur["time"] = text[6:]
        elif text.startswith("Sample answer at this level: "):
            cur["sample"], mode = text[29:], None
        elif ARABIC.search(text):
            cur["prompt_ar"] = (cur["prompt_ar"] + "\n" + text).strip()
        elif mode in ("include", "asks", "follow"):
            cur[mode].append(text)
            last = mode
            continue
        else:
            cur["prompt"].append(text)
            last = "prompt"
            continue
        last = None


def read_tasks(src, LEVEL, AGE, paragraphs):
    tasks, models, images = [], {}, {}
    books = sorted(glob.glob(os.path.join(src, "PB_WR_*.docx")) + glob.glob(os.path.join(src, "PB_SP_*.docx")))
    for path in books:
        read_book(paragraphs, path, LEVEL, AGE, tasks, models, images)
    for t in tasks:
        t["prompt"] = "\n".join(t["prompt"])
        t["sample"] = t["sample"] or models.get(t["id"], "")
        t["pictures"] = len(images.get(t["id"], []))
    rubrics = {
        "writing": guide(paragraphs, next(p for p in books if "_WR_" in p), "Writing marking guide"),
        "speaking": guide(paragraphs, next(p for p in books if "_SP_" in p), "Speaking marking guide"),
    }
    return {"rubrics": rubrics, "tasks": tasks}, images
