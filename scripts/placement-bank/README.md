# Placement Test Bank 4000 → app files (one-off tooling)

Turns the Owner's "Placement Test Bank 4000" (Word books + `PB_Master_Index.xlsx`, folder
`01_Placement_Bank`) into what the free placement test reads:

- `content/placement/<LEVEL>.json` — 3,500 multiple-choice items in 11 levels (PA1 = Pre-A1 … C2),
  with their reading texts and listening scripts (speaker names become `[S1]`, `[S2]` …).
- `public/placement/pics/<name>.png` — the pictures named `{pic:name}` in items and options.
- `content/placement/tasks.json` — 250 writing and 250 speaking tasks with model answers, and the
  two marking guides; `public/placement/tasks/<ID>-<n>.png` — their pictures.

Run (needs `pip install python-docx openpyxl`):
`python3 -I convert.py <01_Placement_Bank folder> <repo root>`

Checks done on 2026-12-15: every key in the index equals the key in the books; every text and
recording an item names exists; text lengths equal the books' word counts (scripts differ only
by the speaker names the books count); all 55 named pictures found.
Then Owner → Content → "Load the placement bank" replaces the old bank (old items are archived).
