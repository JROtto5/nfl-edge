# Changelog

## 2027-01-02 — NFL backup-QB OVER lean (no stake)

**New lean only. No kept rule, tier or stake changed.**

- **What.** When an NFL team's usual starting QB (the one who started most of its earlier games this season, 2+ games needed) is listed Out, Doubtful, Injured Reserve or Suspended on ESPN's injury report, the game gets an OVER **lean**. It never overrides a rule that already fires; then it is a note on the game. Code: `api/_qb.js`, flag `backupqb` in `api/_scan.js`, call in `verdict.js`.
- **Evidence (held-out only).** Walk-forward on 2023–26 NFL games, playoffs included, ESPN lines; the threshold and gates were written down first (edge-research `notes/tests/2027-01-01-nfl-backup-qb-*`). Training seasons picked the direction (OVER, both folds). Held-out: 2025 50–36, 2026 43–38, **pooled 93–74 (55.7%), n = 167**. That is about z = 1.5 against a coin flip, lean strength, not stake strength.
- **Live vs tested.** The test counted a backup start when the usual starter threw no passes. Before kickoff only the injury report is visible, so a benched or traded starter is missed live. The live lean is a subset of the tested rule.
- **Going forward.** Graded from today. It becomes a staking candidate only after n ≥ 40 forward leans at ≥ 55%, and staking is a separate decision.
- **Cost.** One ESPN summary per past NFL game this season, fetched once and cached in Blob (`edge/nflqb-<season>.json`, at most 120 per build), plus the summary for each NFL game in the next 3 days (indoor games too now).

## 2026-12-30 — college model % shown calibrated; one number, one meaning

**Display only. No rule, tier or stake changed.**

- **College model % is calibrated.** On held-out games (edge-research `notes/tests/2026-12-30-shrink-RESULT.md`, walk-forward k ≈ .4) the college totals model's raw number was about 2.5× too sure: a raw 60% hit about 54%. Every college model % a person sees is now 50 + 0.4 × (raw − 50), with the raw number in brackets, and the text says the model is near a coin flip. Rules still read the raw number (`verdict.js` `CFB_K`, `calConf`). The NFL model is shown raw (its held-out calibration was fine). The Board's ¼-Kelly "est. hit rate" is the Board's own staking math and is unchanged.
- **Results:** the big number is the fair test (since Sep 27, −$29 at the time of writing); the whole-season +$313 is smaller and labelled "replay". College / NFL now show since Sep 27 with the replay beside it. "Your plan" uses the same Sep 27 date as the rest of the page (no plays fell between Sep 27 and Oct 3, so its numbers do not move).
- **Picks** headline College / NFL numbers come from `/api/applog`, the same file and maths as Results, so the two pages agree. The `/api/record` table is labelled as the Board's own live log, a different count. The rules card matches `verdict.js` (college model calls are leans from week 7).
- **Board:** a failed feed says "We could not load the … games" with Try again, the status dot turns red, and the spinner stops. "BET" / "Bet this" read "CALL" / "Add to ticket".

## 2026-12-28 — college model calls from week 7 on are leans, 58%+ included (bowls too)

**What happened.** The totals model was fit on 2023–25, so every 2026 game is out of sample for it. Over all 927 finished 2026 college games its pick went 469–458 (50.6%). Its Brier score was 0.2516, worse than a coin flip's 0.25. The in-sample seasons scored 0.2467 / 0.2461 / 0.2484. The 58%+ tier held up early (weeks 1–6: 11–7) and failed late (week 7 on: 15–21, 41.7%, ROI −18.6% at the posted juice). Bowls across 2023–26 went 3–8 at 58%+.

**What changed.** `verdict.js`: from week 7 on, a college model-only call at 58%+ is a lean (shown, not staked), the same as the 55–58% tier since 2026-11-14. Bowls count as week 16+. A dog-implied ≤10 OVER that the model backs is still a play. NFL is unchanged.

**Numbers (app's staked plays, replay on ESPN closing lines; 2023–25 are in-sample for the model).** 2023 205–164 → 188–146; 2024 187–138 → 168–128; 2025 213–136 → 191–122; **2026 186–140 (57.1%, +$256) → 171–120 (58.8%, +$313)**. Since the rules were set (after 9/27): 52–56 → 37–36. The dropped plays went 17–18 / 19–10 / 22–14 in 2023–25, so two of the three in-sample seasons liked them. This is a demotion to watch next season, not a proven cut. Full review: `docs/SEASON_REVIEW_2026.md`.

## 2026-11-23 — TD model: the line's points count for less than a straight line, and teams differ in TDs per point

**What was wrong.** The board turned the betting line into team TDs with a straight line (implied points × k). On 2026 games the model under-rated the top players of teams the line expects to score little (college teams under 14 implied points: model 14.8% on held-out weeks vs 25.0% actual, 224 rows) and over-rated high-scoring teams (NFL 25+ points: 24.8% vs 17.2%). Blowouts spread TDs across backups, and offenses differ in how often points become TDs.

**What changed** (all constants in `api/_tdcal.js`). Team TDs = k × avg × (implied/avg)^0.5, times the team's own recent TDs-per-point (shrunk, 150 points of league-rate history). Platt calibration re-fit and moved into `_tdcal.js`. The board's "expected team TDs" and the how-it-works text match.

**How much better (held-out weeks 9+, top 8 per team, Platt re-fit weekly on earlier weeks only):** log-loss −0.0036 ± 0.0009 per player (4,712 rows, 297 games; NFL −0.0034 ± 0.0015 on 656 rows / 41 games, college −0.0036 ± 0.0010 on 4,056 / 256). Better in 14 of 15 league-weeks. A modest gain; the model was already near what box scores can say.

**Tested and dropped** (held-out Δ in `reports/td-better-1123.md`): opponent TD-allowed split, QB rushing, goal-line carries and red-zone targets from play-by-play, game script from the spread, team pace, missed-last-game multiplier, re-tuned alpha/window/decay, Platt re-fit alone, injury redistribution caps. **Not changed:** the play rule, K_SHRINK .25, the 12-pt cap. FanDuel's anytime-TD price exists only for logged plays (191 non-void, 2026-11-01 → 11-23), too few to test them; the report recommends storing the price for every listed player.

## 2026-11-14 — college plays decayed after week 3; the 55–58% tier is now a lean from week 7

**What happened.** The app's own college plays (`/api/applog`) went 123–78 (61%) in September, 39–43 (48%) in October and 10–14 (42%) in November. The first three weeks are always the best weeks of the college season (56% pooled in 2023–25, 63.5% in 2026), and 2026 totals plays from week 4 on went 58–64 (47.5%) against 339–261 (56.5%) in 2023–25.

**What I changed.**
1. `verdict.js`: a college totals-model call at 55–58% confidence is a staked play only in weeks 1–6. From week 7 it is a lean (shown, not staked). 58%+ and the dog-implied ≤10 OVER are unchanged. A game with no week number is never gated.
2. `board.html`: "total 60+ → UNDER" can no longer be promoted to a strong call (lean only). Its backtest prior now includes 2026 (20–36, 35.7%).
3. The "why" text in `verdict.js` quoted "this season" records from September (41–20, 36–24, 15–9, 52–32). They now quote the measured four-season numbers.
4. `scripts/selftest.js` tests the week gate. README backtest table has a 2026 column.

**Numbers (app's own staked plays, before → after).** 2023 195–164 → 147–126 (53.8%); 2024 203–141 → 147–100 (59.5%); 2025 211–163 → 160–105 (60.4%); 2026 172–135 (56.0%) → 148–109 (57.6%). Every season stays above 52.4%.

**What this does not fix.** October after the change is still 21–27 (44%): what is left is a 58%+ model tier at 10–10 in weeks 7+, the unranked-favorite side at 0–3 in week 7, and the dog-implied OVER. Those are too few games to judge (under 60) and I did not touch them. The gate itself leans on 2025–26 (the dropped plays went 56% / 58% in 2023 / 2024, 47% / 48% in 2025 / 2026), so treat it as a demotion to watch, not a proven cut.

**Not changed, on purpose.** A "don't fight a big line move" filter (against a 3+ pt total move the model went 54–36, 60%, in 2023–25 and 24–28 in 2026); re-fitting `_logit.json`; dropping `dogimp10`. The unranked-favorite-vs-FCS side is still staked although it went 43% in 2023 — the house rule says lean; that is Otto's call. Full numbers are in the private lab workspace (edge-decay-cfb-1114 report).
