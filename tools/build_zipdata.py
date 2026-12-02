import csv, json, os, re, sys, collections

SRC = sys.argv[1] if len(sys.argv) > 1 else r"utf_ken_all.csv"  # 日本郵便の utf_ken_all.csv
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "zipdata")

def clean_town(t):
    t = re.sub(r"（[^）]*）?", "", t)           # （…）と、閉じていない（以降を除く
    t = t.strip()
    if t == "以下に掲載がない場合" or t.endswith("の次に番地がくる場合") or t.endswith("を除く") or "〜" in t or "、" in t:
        return ""
    if t.endswith("一円"):
        t = t[:-2] if len(t) > 2 else ""
    return t

entries = collections.defaultdict(list)
with open(SRC, encoding="utf-8", newline="") as f:
    for row in csv.reader(f):
        z = row[2]
        entries[z].append((row[6], row[7], clean_town(row[8])))

shards = collections.defaultdict(dict)
blank = 0
for z, rows in entries.items():
    pref, city = rows[0][0], rows[0][1]
    towns = {r[2] for r in rows}
    town = towns.pop() if len(towns) == 1 else ""
    if not town:
        blank += 1
    shards[z[:3]][z[3:]] = [pref, city, town]

os.makedirs(OUT, exist_ok=True)
for fn in os.listdir(OUT):
    if fn.endswith(".json"):
        os.remove(os.path.join(OUT, fn))
total = 0
for k, d in shards.items():
    p = os.path.join(OUT, k + ".json")
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    total += os.path.getsize(p)
print("zips", len(entries), "shards", len(shards), "bytes", total, "blank_town", blank)
for z in ("3230014", "3290056", "1000001", "0600000"):
    k = shards.get(z[:3], {}).get(z[3:])
    print(z, k)

# ---- 住所 → 郵便番号の逆引き用(都道府県ごと) ----
# zipdata/addr/<都道府県コード01〜47>.json = {市区町村: [[町域, 郵便番号, 注記], ...]}
# 町域の（…）は注記に分ける(例: 西台（２〜４丁目）→ 町域「西台」・注記「2〜4丁目」)。複数行に分かれた（…）はつなげる。
import unicodedata
ADDR = os.path.join(OUT, "addr")
os.makedirs(ADDR, exist_ok=True)
for fn in os.listdir(ADDR):
    if fn.endswith(".json"):
        os.remove(os.path.join(ADDR, fn))
nf = lambda s: unicodedata.normalize("NFKC", s)
merged = []  # (prefcode, city, rawtown, zip)
with open(SRC, encoding="utf-8", newline="") as f:
    for row in csv.reader(f):
        code, z, city, town = row[0][:2], row[2], row[7], row[8]
        prev = merged[-1] if merged else None
        if prev and prev[3] == z and prev[2].count("（") > prev[2].count("）"):
            merged[-1] = (prev[0], prev[1], prev[2] + town, z)
        else:
            merged.append((code, city, town, z))
rev = collections.defaultdict(lambda: collections.defaultdict(list))
for code, city, raw, z in merged:
    m = re.match(r"^([^（]*)(?:（(.*?)）?)?$", raw)
    base, note = m.group(1).strip(), (m.group(2) or "")
    if base == "以下に掲載がない場合" or base.endswith("の次に番地がくる場合"):
        base, note = "", ""
    elif base.endswith("一円") and len(base) > 2:
        base = base[:-2]
    item = [nf(base), z, nf(note)]
    if item not in rev[code][city]:
        rev[code][city].append(item)
rtotal = 0
for code, d in rev.items():
    p = os.path.join(ADDR, code + ".json")
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    rtotal += os.path.getsize(p)
print("addr files", len(rev), "bytes", rtotal, "max", max(os.path.getsize(os.path.join(ADDR, c + ".json")) for c in rev))
for code, city, town in (("13", "板橋区", "西台"), ("15", "見附市", "学校町"), ("09", "小山市", "上泉")):
    print(code, city, [x for x in rev[code][city] if x[0] == town])
