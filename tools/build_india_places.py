"""Build src/astro/citiesIndia.ts from GeoNames (https://www.geonames.org, CC BY 4.0).

Usage:  python -I tools/build_india_places.py <folder with IN.txt, admin1CodesASCII.txt, admin2Codes.txt>

Selects:
  * every district headquarters in tools/india_district_hq.txt (from Wikipedia's List of districts
    in India), matched by name to its GeoNames town within the same state, or through the checked
    entries in tools/india_hq_fixes.txt;
  * every GeoNames populated place of 5,000 people or more;
  * for any GeoNames district still without a place, its most populous town.
Places already in the hand-checked list in src/astro/cities.ts (matched to AstroSage's atlas) are
left out, so the hand-checked coordinates win; their GeoNames or Wikipedia spellings become
aliases. A headquarters is shown with the district list's spelling ("Kullu"), and GeoNames'
spelling ("Kulu") becomes an alias. Writes src/astro/citiesIndia.ts and the check list
tools/india_hq_places.txt.
"""

import io
import json
import math
import os
import re
import sys
import unicodedata

MIN_POPULATION = 5000
SKIP_CODES = {"PPLX", "PPLH", "PPLQ", "PPLW", "PPLCH"}  # neighbourhoods, historical, abandoned, destroyed
HQ_CODES = {"PPLC", "PPLA", "PPLA2"}
# GeoNames files these Puducherry districts under the states that surround them.
STATE_OVERRIDES = {"yanam": ("Puducherry", 16.733, 82.214), "mahe": ("Puducherry", 11.702, 75.535)}

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
data = sys.argv[1]


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(h))


def norm(s):
    """Lower case, accents and punctuation removed, doubled letters collapsed: 'Tiruvannaamalai' ~ 'Tiruvannamalai'."""
    s = unicodedata.normalize("NFKD", s)
    s = "".join(ch for ch in s if not unicodedata.combining(ch)).lower()
    s = re.sub(r"[^a-z]", "", s)
    return re.sub(r"(.)\1+", r"\1", s)


states = {}
for line in io.open(os.path.join(data, "admin1CodesASCII.txt"), encoding="utf-8"):
    code, name, ascii_name, _ = line.rstrip("\n").split("\t")
    if code.startswith("IN."):
        states[code[3:]] = ascii_name
districts = {}
for line in io.open(os.path.join(data, "admin2Codes.txt"), encoding="utf-8"):
    code, name, ascii_name, _ = line.rstrip("\n").split("\t")
    if code.startswith("IN."):
        _, a1, a2 = code.split(".")
        districts[(a1, a2)] = ascii_name

# District headquarters (Wikipedia).
hq_rows = []
for line in io.open(os.path.join(here, "india_district_hq.txt"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    st, dist, hq = [x.strip() for x in line.split("|")]
    names = [hq] + [x.strip() for x in re.findall(r"\(([^)]+)\)", hq)]
    names = [re.sub(r"\s*\([^)]*\)", "", n).strip() for n in names]
    hq_rows.append({"state": st, "district": dist, "hq": hq, "keys": [norm(n) for n in names if n]})
wanted = {k for r in hq_rows for k in r["keys"]}

# Hand-checked places in cities.ts: name -> (lat, lon)
hand = {}
src = io.open(os.path.join(root, "src", "astro", "cities.ts"), encoding="utf-8").read()
for m in re.finditer(r'india\("([^"]+)",\s*(-?[\d.]+),\s*(-?[\d.]+)\)', src):
    hand[m.group(1).lower()] = (float(m.group(2)), float(m.group(3)))
hand_norm = {norm(h.split(" (")[0]): h for h in hand}
# Every hand-list name, foreign ones included, so an Indian village never takes the bare name "Dhaka".
hand_all = {m.group(1).lower() for m in re.finditer(r'(?:india|world)\("([^"]+)"', src)}


def state_of(name, a1, lat, lon):
    o = STATE_OVERRIDES.get(name.lower())
    if o and km((lat, lon), (o[1], o[2])) < 10:
        return o[0]
    return states.get(a1)


places = {}          # geonameid -> place
by_district = {}     # (a1, a2) -> candidates for the fallback
hq_index = {}        # (state, normalized name or alternate name) -> candidates for headquarters matching
adm2 = set()
for line in io.open(os.path.join(data, "IN.txt"), encoding="utf-8"):
    c = line.rstrip("\n").split("\t")
    fclass, fcode, a1, a2 = c[6], c[7], c[10], c[11]
    if fclass == "A" and fcode == "ADM2":
        adm2.add((a1, a2))
        continue
    if fclass != "P" or fcode in ("PPLH", "PPLQ", "PPLW", "PPLCH") or a1 not in states:
        continue
    name = c[2].strip()
    if not name:
        continue
    lat, lon = float(c[4]), float(c[5])
    p = {"id": c[0], "name": name, "alt": c[3], "lat": lat, "lon": lon, "code": fcode, "a1": a1, "a2": a2,
         "pop": int(c[14] or 0), "state": state_of(name, a1, lat, lon)}
    keys = {norm(name)} | {norm(x) for x in c[3].split(",") if x.strip()}
    for k in keys & wanted:
        hq_index.setdefault((p["state"], k), []).append(p)
    if fcode == "PPLX":
        continue  # neighbourhoods only enter through the headquarters list
    by_district.setdefault((a1, a2), []).append(p)
    if p["pop"] >= MIN_POPULATION:
        places[p["id"]] = p

# Every headquarters, matched within its state. A town with a population figure comes first: GeoNames'
# later batch of district-seat points (PPLA2 with no population) is sometimes kilometres off the town
# ("Shahdara" in Delhi sits 16 km west of Shahdara).
# Preference: a town in the GeoNames district of the same name (two Akbarpurs in Uttar Pradesh), then a
# town with a population figure, then one whose main name matches rather than one that only lists the
# name among its other spellings (Thiruvarur lists "Tiruvalur", Jorhat lists "Sibsagar").
def best(cands, keys, district):
    rank = {"PPLC": 0, "PPLA": 1, "PPLA2": 2}
    return sorted(cands, key=lambda p: (norm(districts.get((p["a1"], p["a2"]), "")) != norm(district), p["pop"] == 0,
                                        norm(p["name"]) not in keys,
                                        rank.get(p["code"], 5 if p["code"] == "PPLX" else 3), -p["pop"]))[0]

unmatched = []
aliases = []         # (alias text, place) for headquarters spelt differently
hq_found = 0
hq_report = []       # (row, place, how) for tools/india_hq_places.txt
far_seats = []       # headquarters where GeoNames also marks a district seat more than 10 km away
shared_hq = []       # one GeoNames place chosen for two headquarters (fine for twin districts; else a mistake)


def rename(p, shown):
    """Show the district list's spelling ("Kullu", "Chhapra"); GeoNames' spelling stays findable."""
    if shown.lower() == p["name"].lower() or p.get("geo_name"):
        if shown.lower() != p["name"].lower():
            aliases.append((shown, p))
        return
    p["geo_name"] = p["name"]
    p["name"] = shown
    aliases.append((p["geo_name"], p))


# Hand-checked headquarters matches and additions (tools/india_hq_fixes.txt). A headquarters listed
# there is taken from there only, never matched by name as well.
fix_match, fix_extra, keep_geo, fix_drop = [], [], set(), []
for line in io.open(os.path.join(here, "india_hq_fixes.txt"), encoding="utf-8"):
    if line.startswith("#") or not line.strip():
        continue
    parts = [x.strip() for x in line.split("|")]
    if parts[0] == "match":
        fix_match.append({"alias": parts[1], "geo": parts[2], "lat": float(parts[3]), "lon": float(parts[4]), "state": parts[5],
                          "hq": parts[6] if len(parts) > 6 else parts[1]})
    elif parts[0] == "extra":
        fix_extra.append({"name": parts[1], "state": parts[2], "lat": float(parts[3]), "lon": float(parts[4])})
    elif parts[0] == "keep":
        keep_geo.add(parts[1].lower())
    elif parts[0] == "drop":
        fix_drop.append((parts[1].lower(), float(parts[2]), float(parts[3])))
fixed_hq = {norm(f["hq"]) for f in fix_match} | {norm(f["name"]) for f in fix_extra}

for r in hq_rows:
    if norm(re.sub(r"\s*\([^)]*\)", "", r["hq"])) in fixed_hq:
        continue
    cands = []
    for k in r["keys"]:
        cands += hq_index.get((r["state"], k), [])
    how = "name"
    if not cands:
        unmatched.append(f'{r["hq"]} ({r["district"]}, {r["state"]})')
        continue
    p = best(cands, r["keys"], r["district"])
    if p.get("hq_of"):
        shared_hq.append(f'{p["hq_of"]} and {r["hq"]} ({r["state"]}) -> GeoNames {p.get("geo_name") or p["name"]}')
    p["hq_of"] = r["hq"]
    for s in cands:
        if s["code"] in HQ_CODES and km((s["lat"], s["lon"]), (p["lat"], p["lon"])) > 10:
            far_seats.append(f'{r["hq"]} ({r["state"]}): using {p["name"]} {p["lat"]:.3f},{p["lon"]:.3f} pop {p["pop"]}; '
                             f'GeoNames also has seat {s["name"]} {s["code"]} {s["lat"]:.3f},{s["lon"]:.3f} pop {s["pop"]}')
    places.setdefault(p["id"], p)
    p = places[p["id"]]
    p["hq"] = True
    hq_found += 1
    hq_report.append((r, p, how))
    label = re.sub(r"\s*\([^)]*\)", "", r["hq"]).strip()
    if (p.get("geo_name") or p["name"]).lower() in keep_geo:
        if label.lower() != p["name"].lower():
            aliases.append((label, p))
    else:
        rename(p, label)

geo_names = {f["geo"].lower() for f in fix_match}
for line in io.open(os.path.join(data, "IN.txt"), encoding="utf-8"):
    c = line.rstrip("\n").split("\t")
    if c[6] != "P" or c[2].lower() not in geo_names:
        continue
    lat, lon = float(c[4]), float(c[5])
    for f in fix_match:
        if f.get("place") is None and f["geo"].lower() == c[2].lower() and km((lat, lon), (f["lat"], f["lon"])) < 5:
            p = places.get(c[0]) or {"id": c[0], "name": c[2], "alt": c[3], "lat": lat, "lon": lon, "code": c[7],
                                     "a1": c[10], "a2": c[11], "pop": int(c[14] or 0)}
            p["state"] = f["state"]
            p["hq"] = p["fixed"] = True
            places[c[0]] = p
            f["place"] = p
fix_missing = [f["geo"] for f in fix_match if f.get("place") is None]
for f in fix_match:
    p = f.get("place")
    if p is None or f["alias"] == "-":
        continue
    if p["name"].lower() in keep_geo:
        if f["alias"].lower() != p["name"].lower():
            aliases.append((f["alias"], p))
    else:
        rename(p, f["alias"])
for f in fix_extra:
    places["extra:" + f["name"]] = {"id": "extra:" + f["name"], "name": f["name"], "alt": "", "lat": f["lat"], "lon": f["lon"],
                                    "code": "PPL", "a1": "", "a2": "", "pop": 0, "state": f["state"], "hq": True, "fixed": True}

# Any GeoNames district still without a place gets its largest town.
covered = {(p["a1"], p["a2"]) for p in places.values()}
added_for_district = 0
for key in sorted(adm2):
    if key in covered or not by_district.get(key):
        continue
    dname = districts.get(key, "").lower()
    b = sorted(by_district[key], key=lambda p: (p["name"].lower() != dname, -p["pop"]))[0]
    places[b["id"]] = b
    added_for_district += 1

# Drop second entries for the same town, keeping the headquarters / larger one: the same name (in
# any spelling) within 5 km, or within 15 km in the same state when the other entry is small (under
# 5,000) or is a checked headquarters from the fixes file. GeoNames often lists a town twice:
# "Neemuch" (filed under Rajasthan) is Nimach, and a second "Hamren" sits 9 km from the town.
rank = {"PPLC": 0, "PPLA": 1, "PPLA2": 2}
ordered = sorted(places.values(), key=lambda p: (not p.get("hq"), rank.get(p["code"], 9), -p["pop"]))
def names_of(p):
    if "keys" not in p:
        p["keys"] = {norm(p["name"])} | ({norm(p["geo_name"])} if p.get("geo_name") else set())
    return p["keys"]


kept = []
kept_by_key = {}     # normalized name -> kept places with it
dropped_duplicates = 0
for p in ordered:
    if any(n == p["name"].lower() and km((la, lo), (p["lat"], p["lon"])) < 2 for n, la, lo in fix_drop):
        dropped_duplicates += 1
        continue

    def same(q):
        d = km((q["lat"], q["lon"]), (p["lat"], p["lon"]))
        return d < 5 or (d < 15 and q["state"] == p["state"] and not p.get("hq") and (p["pop"] < MIN_POPULATION or q.get("fixed")))
    twin = next((q for k in names_of(p) for q in kept_by_key.get(k, []) if same(q)), None)
    if twin is not None:
        p["dup_of"] = twin
        dropped_duplicates += 1
        continue
    kept.append(p)
    for k in names_of(p):
        kept_by_key.setdefault(k, []).append(p)

# Leave out places already in the hand-checked list; their other spellings become aliases.
final = []
hand_aliases = []    # (alias, hand name)
for p in kept:
    own = {p["name"].lower()} | ({p["geo_name"].lower()} if p.get("geo_name") else set())
    alt = {x.strip().lower() for x in p["alt"].split(",") if x.strip()}
    clash = next((h for h in hand if h in own and km(hand[h], (p["lat"], p["lon"])) < 30), None)
    if clash is None:
        clash = next((h for h in hand if h in alt and km(hand[h], (p["lat"], p["lon"])) < 15), None)
    if clash is None:
        n = next((hand_norm[k] for k in names_of(p) if k in hand_norm), None)
        if n and km(hand[n], (p["lat"], p["lon"])) < 30:
            clash = n
    if clash:
        p["hand"] = clash
        for name in [p["name"]] + ([p["geo_name"]] if p.get("geo_name") else []):
            if name.lower() != clash.split(" (")[0].lower() and name.isascii():
                hand_aliases.append((name, clash))
        continue
    final.append(p)

# Unique display names: "Name" when no other place has it; otherwise "Name, State". Within one
# state the headquarters (or larger town) keeps "Name, State" and the others add their district,
# then their coordinates.
counts = {}
for p in final:
    counts[p["name"].lower()] = counts.get(p["name"].lower(), 0) + 1
for h in hand_all:
    counts[h] = counts.get(h, 0) + 1
for p in final:
    p["display"] = p["name"] if counts[p["name"].lower()] == 1 else f'{p["name"]}, {p["state"]}'
def district_label(p):
    """GeoNames district name without its 'District' / 'Division' wording ("Pune Division" -> "Pune")."""
    d = districts.get((p["a1"], p["a2"])) if p["a1"] else None
    if not d:
        return None
    d = re.sub(r"^District\s+|\s+(District|district|Division)$", "", d).strip()
    return d or None


priority = sorted(final, key=lambda p: (not p.get("hq"), rank.get(p["code"], 9), -p["pop"]))
for level in (1, 2):
    first, hqs = {}, {}
    for p in priority:
        first.setdefault(p["display"].lower(), p)
        hqs[p["display"].lower()] = hqs.get(p["display"].lower(), 0) + (1 if p.get("hq") else 0)
    for p in priority:
        # Two headquarters of one name in one state (the two Akbarpurs) both name their district.
        if first[p["display"].lower()] is p and (level == 2 or hqs[p["display"].lower()] < 2):
            continue
        if first[p["display"].lower()] is p and p["display"].lower() == p["name"].lower():
            continue
        d = district_label(p)
        if level == 1 and d:
            p["display"] = f'{p["name"]}, {d}, {p["state"]}'
        else:
            p["display"] = f'{p["display"]} ({p["lat"]:.2f}, {p["lon"]:.2f})'

# Aliases: headquarters spellings and hand-list spellings, never shadowing a real name.
taken = {p["display"].lower() for p in final} | {p["name"].lower() for p in final} | set(hand_all)
alias_rows = {}
hand_spelling = {m.group(1).lower(): m.group(1) for m in re.finditer(r'india\("([^"]+)"', src)}


def shown_as(p):
    """The name a place has in the finished list (its twin's, or the hand-checked one)."""
    while p.get("dup_of"):
        p = p["dup_of"]
    return hand_spelling.get(p["hand"]) if p.get("hand") else p.get("display")


for label, p in aliases:
    target = shown_as(p)
    if not target or label.isupper() or label.lower() == target.lower():
        continue
    if label.lower() in taken:
        label = f'{label}, {p["state"]}'
    if label.lower() not in taken:
        alias_rows[label.lower()] = (label, target)
for alias, h in hand_aliases:
    target = hand_spelling.get(h)
    if target and alias.lower() not in taken:
        alias_rows.setdefault(alias.lower(), (alias, target))

state_list = sorted({p["state"] for p in final} | set(states.values()))
index = {s: i for i, s in enumerate(state_list)}
final.sort(key=lambda p: p["display"].lower())
rows = [f'{p["display"]}|{index[p["state"]]}|{p["lat"]:.4f}|{p["lon"]:.4f}' for p in final]
alias_lines = [f"{a}|{t}" for a, t in sorted(alias_rows.values(), key=lambda x: x[0].lower())]

out = io.StringIO()
out.write("// GENERATED by tools/build_india_places.py from GeoNames (https://www.geonames.org, CC BY 4.0) and the\n")
out.write("// district headquarters in tools/india_district_hq.txt (Wikipedia, List of districts in India).\n")
out.write("// Every district headquarters, every town of 5,000+ people, and the largest town of any district\n")
out.write("// without one. Coordinates are GeoNames' town-centre points, rounded to 4 decimals. The hand-checked\n")
out.write("// list in cities.ts (matched to AstroSage) takes precedence and is not repeated.\n")
out.write("// Do not edit by hand: re-run the script with fresh GeoNames files instead.\n\n")
out.write(f"export const INDIA_STATES: readonly string[] = {json.dumps(state_list)};\n\n")
out.write("/** One place per line: display name | index into INDIA_STATES | latitude | longitude. */\n")
out.write(f"export const INDIA_PLACES = {json.dumps(chr(10).join(rows), ensure_ascii=False)};\n\n")
out.write("/** Other spellings, one per line: alias | the name it stands for. */\n")
out.write(f"export const INDIA_ALIASES = {json.dumps(chr(10).join(alias_lines), ensure_ascii=False)};\n")
io.open(os.path.join(root, "src", "astro", "citiesIndia.ts"), "w", encoding="utf-8", newline="\n").write(out.getvalue())

# A readable check list: every district headquarters and the entry it became.
by_row = {id(r): (p, how) for r, p, how in hq_report}
fix_by_hq = {norm(f["hq"]): f for f in fix_match if f.get("place") is not None}
extra_by_name = {norm(f["name"]): places["extra:" + f["name"]] for f in fix_extra}
report = ["# Every district headquarters in tools/india_district_hq.txt and the place-list entry it became.",
          "# GENERATED by tools/build_india_places.py. Matched by: name (the GeoNames town of that name, or with that",
          "# name among its other spellings, in that state), fixes (tools/india_hq_fixes.txt), or none.",
          "# State | District | Headquarters | Shown in the place list as | Latitude | Longitude | Matched by", ""]
for r in hq_rows:
    p, how = by_row.get(id(r), (None, None))
    key = norm(re.sub(r"\s*\([^)]*\)", "", r["hq"]))
    if p is None and key in fix_by_hq:
        p, how = fix_by_hq[key]["place"], "fixes"
    if p is None and key in extra_by_name:
        p, how = extra_by_name[key], "fixes (Wikipedia coordinates)"
    if p is None:
        report.append(f'{r["state"]} | {r["district"]} | {r["hq"]} | - | - | - | none')
        continue
    while p.get("dup_of"):
        p = p["dup_of"]
    lat, lon = (hand[p["hand"]] if p.get("hand") else (p["lat"], p["lon"]))
    shown = shown_as(p) + (" (hand-checked list)" if p.get("hand") else "")
    report.append(f'{r["state"]} | {r["district"]} | {r["hq"]} | {shown} | {lat:.4f} | {lon:.4f} | {how}')
io.open(os.path.join(here, "india_hq_places.txt"), "w", encoding="utf-8", newline="\n").write("\n".join(report) + "\n")

print(f"places written: {len(final)}; aliases: {len(alias_lines)}; second entries for the same town dropped: {dropped_duplicates}")
how_counts = {}
report_rows = [l for l in report if l and not l.startswith("#")]
for line in report_rows:
    how = line.rsplit("| ", 1)[1].split(" (")[0]
    how_counts[how] = how_counts.get(how, 0) + 1
print(f"district headquarters: {len(hq_rows)} listed; matched by name {how_counts.get('name', 0)}, "
      f"from the fixes file {how_counts.get('fixes', 0)}, without a place {how_counts.get('none', 0)}")
print(f"still without a place: {[l.split(' | ')[2] + ' (' + l.split(' | ')[1] + ')' for l in report_rows if l.endswith('| none')]}")
print(f"fixed by tools/india_hq_fixes.txt: {len(fix_match) - len(fix_missing)} matched, {len(fix_extra)} added from Wikipedia; fixes not found: {fix_missing}")
print(f"GeoNames districts given their largest town: {added_for_district}")
via_other = [f'{r["hq"]} ({r["state"]}) = GeoNames {p.get("geo_name")}' for r, p, how in hq_report
             if p.get("geo_name") and norm(p["geo_name"]) != norm(re.sub(r"\s*\([^)]*\)", "", r["hq"]))]
print(f"headquarters found under another GeoNames spelling ({len(via_other)}): {via_other}")
print(f"one place used for two headquarters ({len(shared_hq)}): {shared_hq}")
print(f"headquarters with a GeoNames seat point more than 10 km from the town used ({len(far_seats)}):")
for line in far_seats:
    print("  " + line)
print(f"names needing a state or district to tell them apart: {sum(1 for p in final if ',' in p['display'])}")
