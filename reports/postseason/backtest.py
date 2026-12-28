"""Postseason back-test: college bowls + CFP and NFL playoffs (2023-25 = test seasons; 2026 bowls so far = extra check),
plus NFL week 18. Graded at the closing line ESPN/DraftKings posted, -110 unless the posted juice exists.

GATES (written before the first run, 2026-12-28; do not edit after seeing results):
  A factor may become a STAKED postseason rule only if, on 2023-25 postseason games:
    n >= 40, hit >= 56%, hit >= 52.4% in each of the three seasons, and it is not below 50% on the
    2026 postseason games graded so far (when there are >= 5).
  Otherwise: LEAN if hit >= 54% on n >= 20 (and >= 50% in 2 of 3 seasons); else INFO only.
  An existing staked rule is demoted in the postseason if its 2023-25 postseason record is < 47.6% on n >= 12
  (the -110 break-even minus 5 points).
  The totals model (api/_logit.json) was fit on 2023-25, so every row that uses the model's number is IN-SAMPLE
  for 2023-25 and is marked that way; only 2026 is held out for it.

Run:  EDGE_DATA=~/dev/edge-review python3 reports/postseason/backtest.py > reports/postseason/RESULTS.md
"""
import json, os, sys
from collections import defaultdict
from datetime import datetime, timezone

D = os.path.expanduser(os.environ.get("EDGE_DATA", "~/.cache/edge-review"))
FILES = {2023: "games_2023.json", 2024: "games_2024.json", 2025: "games_2025.json", 2026: "games.json"}
PN = json.load(open(os.path.join(D, "plays_now.json"))) if os.path.exists(os.path.join(D, "plays_now.json")) else {}
WX = json.load(open(os.path.join(D, "post_weather.json"))) if os.path.exists(os.path.join(D, "post_weather.json")) else {}
TEST = (2023, 2024, 2025)

def ts(s): return datetime.fromisoformat(s.replace("Z", "+00:00"))

def load():
    out = {}
    for y, f in FILES.items():
        G = json.load(open(os.path.join(D, f)))["games"]
        G = [g for g in G if not g.get("noLine") and g.get("state") == "post" and "AFC" not in (g["home"], g["away"])]
        G.sort(key=lambda g: g["date"])
        last = {}
        for g in G:   # days since each team's previous game (same league, same file)
            for side in ("home", "away"):
                t = (g["lg"], g[side]); g["rest_" + side] = (ts(g["date"]) - last[t]).days if t in last else None
            for side in ("home", "away"): last[(g["lg"], g[side])] = ts(g["date"])
        out[y] = G
    return out

def tot_res(g, d):
    t = g["hs"] + g["as"]
    if t == g["total"]: return None
    return (t > g["total"]) == (d == "OVER")

def ats(g, team):   # team covers at the close (home spread)
    cm = (g["hs"] - g["as"]) + g["spread"]
    if cm == 0: return None
    return (cm > 0) == (team == g["home"])

def price(g, d):
    p = g.get("overOdds") if d == "OVER" else g.get("underOdds") if d == "UNDER" else None
    return p if isinstance(p, (int, float)) and p != 0 else -110

def roi(rows):
    pl = 0; n = 0
    for r, p in rows:
        if r is None: continue
        n += 1; pl += (100 / abs(p) if p < 0 else p / 100) if r else -1
    return 100 * pl / n if n else 0

def fmt(rows):
    w = sum(1 for r, _ in rows if r is True); l = sum(1 for r, _ in rows if r is False)
    return w, l, (100 * w / (w + l) if w + l else 0)

def verdict(by, kind="new"):
    rows = [x for y in TEST for x in by.get(y, [])]
    w, l, h = fmt(rows); n = w + l
    seas = [fmt(by.get(y, [])) for y in TEST]
    w6, l6, h6 = fmt(by.get(2026, []))
    if kind == "existing":
        return "DEMOTE in postseason" if n >= 12 and h < 47.6 else "keep"
    if n >= 40 and h >= 56 and all(s[2] >= 52.4 and s[0] + s[1] > 0 for s in seas) and not (w6 + l6 >= 5 and h6 < 50):
        return "STAKE"
    if n >= 20 and h >= 54 and sum(1 for s in seas if s[2] >= 50) >= 2:
        return "lean"
    return "info"

def row(name, by, kind="new", insample=False):
    cells = []
    for y in (2023, 2024, 2025, 2026):
        w, l, h = fmt(by.get(y, [])); cells.append(f"{w}-{l}" + (f" ({h:.0f}%)" if w + l else ""))
    rows = [x for y in TEST for x in by.get(y, [])]; w, l, h = fmt(rows)
    return f"| {name}{' *' if insample else ''} | {' | '.join(cells)} | **{w}-{l} {h:.1f}%** | {roi(rows):+.1f}% | {verdict(by, kind)} |"

HEAD = "| factor | 2023 | 2024 | 2025 | 2026 so far | 2023-25 | ROI 23-25 | gate |\n|---|---|---|---|---|---|---|---|"

def collect(S, pred):
    by = defaultdict(list)
    for y, G in S.items():
        for g in G:
            x = pred(g)
            if x is None: continue
            r, p = x; by[y].append((r, p))
    return by

def tot(d): return lambda g: (tot_res(g, d), price(g, d))

def main():
    S = load()
    bowls = {y: [g for g in G if g["lg"] == "cfb" and g.get("post")] for y, G in S.items()}
    playo = {y: [g for g in G if g["lg"] == "nfl" and g.get("post")] for y, G in S.items()}
    wk18 = {y: [g for g in G if g["lg"] == "nfl" and not g.get("post") and g.get("wk") == 18] for y, G in S.items()}
    reg = {y: [g for g in G if g["lg"] == "nfl" and not g.get("post") and g.get("wk", 0) <= 17] for y, G in S.items()}
    w = lambda g: WX.get(g["id"], {})
    out = []
    P = out.append
    P(f"# Postseason back-test (generated {datetime.now(timezone.utc):%Y-%m-%d %H:%M} UTC)\n")
    P("Graded at the closing line and posted juice (-110 when none). 2023-25 is the test set; the 2026 column is the bowls/playoffs graded so far. `*` = uses the totals model, which was fit on 2023-25, so those three seasons are in-sample for it. Gates are in the script header and were written before the first run.\n")
    P(f"Games: bowls+CFP {', '.join(f'{y} {len(bowls[y])}' for y in FILES)}; NFL playoffs {', '.join(f'{y} {len(playo[y])}' for y in FILES)}; NFL week 18 {', '.join(f'{y} {len(wk18[y])}' for y in FILES)}. Kickoff weather from Open-Meteo for {sum(1 for v in WX.values() if 'gust' in v)} outdoor postseason games.\n")

    P("## College bowls and CFP\n"); P(HEAD)
    P(row("every bowl → OVER", collect(bowls, tot("OVER"))))
    P(row("every bowl → UNDER", collect(bowls, tot("UNDER"))))
    P(row("dome / indoor → OVER", collect(bowls, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if (g.get("indoor") or w(g).get("indoor")) else None)))
    P(row("outdoor, gust ≥ 20 mph → UNDER", collect(bowls, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if not w(g).get("indoor") and w(g).get("gust", 0) >= 20 else None)))
    P(row("outdoor, rain ≥ 2 mm in the game window → UNDER", collect(bowls, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if not w(g).get("indoor") and w(g).get("precip", 0) >= 2 else None)))
    P(row("outdoor, ≤ 40°F → UNDER", collect(bowls, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if not w(g).get("indoor") and w(g).get("temp") is not None and w(g)["temp"] <= 40 else None)))
    P(row("both teams rested ≥ 25 days → UNDER", collect(bowls, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if (g.get("rest_home") or 0) >= 25 and (g.get("rest_away") or 0) >= 25 else None)))
    def restdiff(g):
        a, h = g.get("rest_away"), g.get("rest_home")
        if a is None or h is None or abs(a - h) < 7: return None
        t = g["home"] if h > a else g["away"]; return (ats(g, t), -110)
    P(row("rest edge ≥ 7 days → more-rested team ATS", collect(bowls, restdiff)))
    P(row("neutral-site favorite ATS", collect(bowls, lambda g: (ats(g, g["home"] if g["spread"] < 0 else g["away"]), -110) if g.get("neutral") and g["spread"] != 0 else None)))
    P(row("neutral-site underdog ATS", collect(bowls, lambda g: (ats(g, g["away"] if g["spread"] < 0 else g["home"]), -110) if g.get("neutral") and g["spread"] != 0 else None)))
    def follow_spread(g):   # opt-outs / transfers show up as late spread moves; does the move keep going past the close?
        if g.get("openSpread") is None: return None
        mv = g["spread"] - g["openSpread"]
        if abs(mv) < 2.5: return None
        t = g["home"] if mv < 0 else g["away"]; return (ats(g, t), -110)
    P(row("spread moved ≥ 2.5 from open (opt-out news) → follow the move ATS", collect(bowls, follow_spread)))
    def fade_spread(g):
        x = follow_spread(g); return None if x is None or x[0] is None else (not x[0], -110)
    P(row("… fade the move ATS", collect(bowls, fade_spread)))
    def tmove(d):
        def f(g):
            if g.get("openTotal") is None: return None
            mv = g["total"] - g["openTotal"]
            if abs(mv) < 3: return None
            dd = ("UNDER" if mv < 0 else "OVER") if d == "follow" else ("OVER" if mv < 0 else "UNDER")
            return (tot_res(g, dd), price(g, dd))
        return f
    P(row("total moved ≥ 3 from open → follow the move", collect(bowls, tmove("follow"))))
    P(row("… fade the move", collect(bowls, tmove("fade"))))
    P(row("dog implied ≤ 10 → OVER (staked rule)", collect(bowls, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if g.get("dogImp") is not None and g["dogImp"] <= 10 else None), "existing"))
    P(row("model 58%+ (lean in bowls since #7)", collect(bowls, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 58 else None), "existing", True))
    P(row("model 55%+", collect(bowls, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 55 else None), "existing", True))
    P(row("today's verdict.js staked plays", collect(bowls, lambda g: None), "existing"))
    out.pop()   # (replaced by the staked-plays line below, which needs per-play rows)
    bp = defaultdict(list)
    for y, G in bowls.items():
        for g in G:
            for p in PN.get(g["id"], g.get("plays") or []):
                if p.get("r") in ("win", "loss"): bp[y].append((p["r"] == "win", p.get("price") or -110))
    P(row("staked plays under the replayed verdict.js", bp, "existing"))

    P("\n## NFL playoffs (wild card → Super Bowl)\n"); P(HEAD)
    P(row("every playoff game → OVER", collect(playo, tot("OVER"))))
    P(row("every playoff game → UNDER", collect(playo, tot("UNDER"))))
    P(row("model calls OVER (any conf)", collect(playo, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if g["model"]["dir"] == "OVER" else None), "existing", True))
    P(row("model 58%+ (staked rule, $5)", collect(playo, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 58 else None), "existing", True))
    P(row("model 60%+", collect(playo, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 60 else None), "existing", True))
    P(row("both last games under + model OVER ≥ 55 (staked rule)", collect(playo, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if g["flags"].get("bothunder") and g["model"]["dir"] == "OVER" and g["model"]["conf"] >= 55 else None), "existing", True))
    P(row("outdoor, gust ≥ 20 or rain ≥ 2 mm → UNDER", collect(playo, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if not w(g).get("indoor") and (w(g).get("gust", 0) >= 20 or w(g).get("precip", 0) >= 2) else None)))
    P(row("outdoor, ≤ 32°F → UNDER", collect(playo, lambda g: (tot_res(g, "UNDER"), price(g, "UNDER")) if not w(g).get("indoor") and w(g).get("temp") is not None and w(g)["temp"] <= 32 else None)))
    P(row("dome → OVER", collect(playo, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if g.get("indoor") or w(g).get("indoor") else None)))
    P(row("home favorite ATS", collect(playo, lambda g: (ats(g, g["home"]), -110) if g["spread"] < 0 and not g.get("neutral") else None)))
    P(row("underdog ATS", collect(playo, lambda g: (ats(g, g["away"] if g["spread"] < 0 else g["home"]), -110) if g["spread"] != 0 else None)))
    pp = defaultdict(list)
    for y, G in playo.items():
        for g in G:
            for p in PN.get(g["id"], g.get("plays") or []):
                if p.get("r") in ("win", "loss"): pp[y].append((p["r"] == "win", p.get("price") or -110))
    P(row("staked plays under the replayed verdict.js", pp, "existing"))

    P("\n## NFL week 18 (rest-risk week) vs weeks 1-17\n"); P(HEAD)
    P(row("wk 18: model 58%+", collect(wk18, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 58 else None), "existing", True))
    P(row("wks 1-17: model 58%+", collect(reg, lambda g: (tot_res(g, g["model"]["dir"]), price(g, g["model"]["dir"])) if g["model"]["conf"] >= 58 else None), "existing", True))
    P(row("wk 18: both last under + model OVER ≥ 55", collect(wk18, lambda g: (tot_res(g, "OVER"), price(g, "OVER")) if g["flags"].get("bothunder") and g["model"]["dir"] == "OVER" and g["model"]["conf"] >= 55 else None), "existing", True))
    P(row("wk 18: every game → UNDER", collect(wk18, tot("UNDER"))))
    wp = defaultdict(list)
    for y, G in wk18.items():
        for g in G:
            for p in PN.get(g["id"], g.get("plays") or []):
                if p.get("r") in ("win", "loss"): wp[y].append((p["r"] == "win", p.get("price") or -110))
    P(row("wk 18: staked plays under the replayed verdict.js", wp, "existing"))
    def absmove(G):
        m = [abs(g["total"] - g["openTotal"]) for g in G if g.get("openTotal") is not None]
        return sum(m) / len(m) if m else 0
    P("\nAverage total move open → close: week 18 " + ", ".join(f"{y} {absmove(wk18[y]):.1f}" for y in TEST) +
      "; weeks 1-17 " + ", ".join(f"{y} {absmove(reg[y]):.1f}" for y in TEST) + " points.")
    print("\n".join(out))

if __name__ == "__main__":
    main()
