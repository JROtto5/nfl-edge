# The Edge Board: 2026 season review

*Written 2026-12-28, after NFL week 16 and the first bowl games. The playoffs and bowls run to early February; see the playoff section at the end.*

**Short version.** The board was profitable in September and roughly break-even or worse after that. The September profit came from rules that were picked by looking at September. Only five things held up on data they were not tuned on:

- the college dog-implied ≤10 OVER;
- the NFL totals model at 58%+;
- the NFL weather unders;
- the NFL anytime-TD plays;
- the in-game live-pace totals, with a price caveat.

In 2026 the college totals model did no better than a coin flip over the full season. The board still does what the honesty banner says: it shows where the line and the conditions disagree. It has not shown that it beats the book over a full season.

## How this was measured (and what doesn't count)

- **Held-out only.** The totals model (`api/_logit.json`) was fit on 2023–25, so for the model **only 2026 counts**. 2023–25 numbers appear for context and are marked *in-sample*.
- **Rules changed during the season.** `verdict.js` tiers were set on 2026-09-27 after looking at September 2026 results, and changed again on 11-14 and today. For those rules, games *before* the change are in-sample. The "forward" rows only count games after the rule existed.
- **Two records, two meanings.**
  1. **Board record** (`/api/record`): every call logged live the moment it appeared, with the line frozen. That makes it a true forward record. It has no price stored, so ROI assumes −110.
  2. **App plays** (`/api/applog`): today's `verdict.js` replayed over every finished game, using only what was known before kickoff, graded at the closing line and the posted juice. This is a replay, so it carries every rule choice made with hindsight.
- **Calibration.** Brier score (lower is better; a coin flip is 0.2500) and log-loss (coin flip 0.6931) on the model's probability for its own pick, over **every** game with a line, not just the plays.
- **Data.** ESPN public feeds (DraftKings lines). That covers 927 FBS college games (902 regular season, 25 bowls) and 239 NFL games through 2026-12-27. Scripts: `reports/season-2026/`.

### A bug changed the headline before this review started

From 12-13, ESPN's postseason week numbering made the site drop college weeks 3–15, so the History screen showed **115–58, +$424, 66%**. The real season under the same rules was **186–140, +$256** (fixed in #6). History also said "expect the real rate to settle nearer 57–60%". The forward record says otherwise (below).

## 1. The app's staked plays

Replay of `verdict.js`, closing line, posted juice ($10 stakes, $5 on NFL model-only plays; sides at −110).

| | record | hit | P/L | ROI |
|---|---|---|---|---|
| **2026, rules as of this morning** | 186–140 | 57.1% | +$256 on $3,175 | +8.1% |
| September (the month the tiers were chosen on) | 134–84 | 61.5% | | +17.1% |
| **After 9/27, rules already set (forward)** | **52–56** | **48.1%** | **−$86 on $1,050** | **−8.2%** |
| 2026 with today's demotion (#7) | 171–120 | 58.8% | +$313 on $2,825 | +11.1% |
| forward after 9/27 with #7 | 37–36 | 50.7% | −$29 on $700 | −4.2% |

By month: Sep 134–84, Oct 24–30, Nov 18–19, Dec 10–7.

The rows after #7 still score the gate on games the gate was chosen from. The forward row (−8.2%) is the number to remember.

### By rule (2026)

| rule | league · bet | 2026 record | hit | ROI | after 9/27 | 2023 / 2024 / 2025 | verdict |
|---|---|---|---|---|---|---|---|
| Dog implied ≤10 → OVER | CFB total | **47–29** | 61.8% | **+17.4%** | 8–3 | 54 / 56 / 58% | **held up** (4 of 4 seasons) |
| Unranked fav laying 21+ vs FCS | CFB side | 53–38 | 58.2% | +11.2% | 1–6 | **43** / 58 / 59% | holds 3 of 4; early-season only; watch |
| Model 55–58%, weeks 1–6 | CFB total | 30–27 | 52.6% | +0.7% | 6–11 | 59 / 56 / 69%* | break-even; demote candidate |
| Model 58%+, weeks 1–6 | CFB total | 11–7 | 61.1% | +16.5% | | 69 / 62 / 58%* | keep (small n) |
| Model 58%+, week 7+ and bowls | CFB total | **15–21** | 41.7% | **−18.6%** | | 47 / 66 / 59%* | **lean since today (#7)** |
| Both teams' last game under + model OVER ≥55% | NFL total | 17–14 | 54.8% | +5.1% | 15–10 | 59 / 61 / 65%* | keep, thin |
| Model 58%+ ($5) | NFL total | 13–4 | 76.5% | +46% | 4–2 | 68 / 40 / 59%* | keep at $5 |

\* in-sample for the model.

By league: college 156–122 (56.1%, +7.2%), NFL 30–18 (62.5%, +19.7%). By bet type: totals 133–102 (56.6%), sides 53–38 (58.2%, all from the college FCS spot).

## 2. Is the totals model calibrated? (every 2026 game, fully held out)

| | games | model's pick | Brier | log-loss | in-sample Brier 2023 / 24 / 25 |
|---|---|---|---|---|---|
| **NFL** | 239 | 131–108 (54.8%) | **0.2479** | 0.6888 | 0.2407 / 0.2474 / 0.2442 |
| **College** | 927 | 469–458 (50.6%) | **0.2516** | 0.6964 | 0.2467 / 0.2461 / 0.2484 |
| coin flip | | | 0.2500 | 0.6931 | |

What the stated confidence was worth:

| model said | NFL n | NFL hit | college n | college hit |
|---|---|---|---|---|
| 50–52% | 63 | 57.1% | 283 | 50.5% |
| 52–54% | 55 | 54.5% | 278 | 50.4% |
| 54–56% | 39 | 51.3% | 211 | 51.7% |
| 56–58% | 48 | 47.9% | 101 | 50.5% |
| 58–60% | 16 | 68.8% | 32 | **43.8%** |
| 60%+ | 17 | 58.8% | 22 | 54.5% |
| **58%+ total** | 33 | **22–12, 64.7%** (+23.5% ROI) | 54 | 26–28, 48.1% |

- **NFL**: slightly better than a coin flip over all games, and the 58%+ tier held up out of sample. NFL samples are small (±8.6 pts on the 58%+ tier).
- **College**: no skill in 2026. The in-sample Brier was already worsening each season (0.2461 → 0.2484 → 0.2516), so this looks like the market catching up, not one bad year. The model also calls the OVER on 69% of college games while overs hit 51%. **The college model needs a re-fit before it stakes anything again**, other than the dog-implied OVER, which works on its own.

## 3. The board's live-logged record (true forward; −110 assumed)

| signal | league · bet | record | hit | ROI | note |
|---|---|---|---|---|---|
| dog implied ≤10 (any stack) | CFB total | 58–36 | 61.7% | +17.8% | alone: 10–13. It needs the model or another signal with it |
| 60+ total → UNDER | CFB total | **33–45** | 42.3% | −19.2% | lean since 11-14; **drop** |
| fitted model (board) | CFB total | 17–20 | 45.9% | −12.3% | same story as §2 |
| wind | CFB total | 13–16 | 44.8% | −14.4% | college wind never backtested well (50%) |
| precip | CFB total | 7–5 | | | thin |
| all pregame college totals | | 116–108 | 51.8% | −1.1% | |
| **weather: precip / wind** | NFL total | **14–9 / 8–5** | 61% / 62% | +16% / +18% | historically swingy (71 / 43 / 61% by season) |
| both-last-under | NFL total | 5–3 | | | thin |
| all pregame NFL totals | | **26–15** | 63.4% | +21.1% | |
| QB out | NFL side | **20–29** | 40.8% | −22.1% | lean since 11-14; **drop** |
| line moved vs ranked team → unranked | CFB side | 5–4 | | | thin |
| **live pace vs live total** | CFB total | **716–528** | 57.6% | +9.9% | Sep 52%, Oct 61.5%, Nov 58%, Dec 56% |
| live pace vs live total | NFL total | 157–130 | 54.7% | +4.4% | |

**Live pace caveat.** It is the board's biggest and best-looking sample, and the least verified. It is graded against ESPN's displayed live total at the moment of the call. That number can lag the book by minutes, and live juice is usually −115 to −120, not −110. At −120 the college line is +5.6% and the NFL line is +0.3%, so roughly break-even. Before anyone acts on it, it needs a timestamped price from a real book (see the plan).

**Closing-line value** can't be judged yet: only about a quarter of pregame total calls have a recorded close. The dog-implied OVER beat the close on average (+0.24 pts, n=25). Everything else is too thin.

## 4. Anytime-TD plays (frozen FanDuel price, graded from box scores)

| | plays | record | shown chance → hit | FanDuel implied | P/L ($5) | ROI ± SE | Brier ours / FanDuel |
|---|---|---|---|---|---|---|---|
| **NFL since the 11-14 rule** | 112 | 39–73 | 29.7% → **34.8%** | 27.6% | **+$162** | +28.9% ± 18 | **.2177** / .2216 |
| NFL all (from Oct 4) | 255 | 72–183 | 34.5% → 28.2% | 25.0% | +$99 | +7.7% ± 12 | .2055 / .1849 |
| **College all (from Oct 3)** | 348 | 83–265 | 34.6% → **23.9%** | 23.2% | −$32 | −1.9% ± 10 | .1813 / **.1668** |
| College, current model (11-24+) | 47 | 11–36 | 31.4% → 23.4% | 29.4% | −$36 | −15.5% ± 23 | .1932 / **.1902** |

Since the shrink/cap rule, the NFL model has been calibrated to slightly conservative and has beaten the price. The college model has overstated every era by ~10 points, and FanDuel's price was the better forecast every time. **College TD plays are paper ($0) since today (#8).**

## 5. What went well

- **The process caught its own mistakes.** QB-out, hightotal and the college 55–58% late tier were demoted on live evidence, and every rule carries its backtest in its "why" text.
- **Dog implied ≤10 OVER.** Four seasons out of four, 61.8% in 2026. The best rule on the board.
- **The NFL totals model at 58%+** held up on a held-out season. NFL weather unders were good again, but with history saying they swing.
- **NFL TD plays** after the shrink/cap rule: +$162 on 112 plays at real FanDuel prices.
- **The infrastructure.** One rule file shared by the app and the grader, live-frozen calls, server grading every 10 minutes, and a TD log at real prices. This season is fully replayable.

## 6. What didn't

- **Rules were tuned on the season they were then scored on.** The September tiers made History look like 61–66%; forward it was 48%. This is the biggest lesson.
- **The college totals model lost its edge**, and its "60% confident" numbers were not real confidence.
- **The supply of easy spots collapses after week 3.** FCS games and huge mismatches dry up, and the board kept betting at the same volume anyway.
- **Postseason handling was never tested.** The week-numbering bug hid 80% of the college season for two weeks (fixed in #6).
- **No price stored on board calls**, closes recorded on only ~25% of calls, and no live price. ROI and CLV on the board record are estimates.

## 7. Next-season plan (2027)

### Offseason data collection (Feb–Jul)
- Freeze the 2026 dataset in mid-February after the Super Bowl: `reports/season-2026/replay_year.js 2026` plus the board record, TD log, and `pastfull` odds cache, saved with the repo's data (not in Blob).
- Backfill free kickoff weather for 2026 (Open-Meteo archive, same pipeline as 2023–25) so weather rules get a fourth season.
- **Store the price on every board call**: book and juice at the call, at the close, and the close line itself. CLV becomes the main way signals are judged, because it separates skill from noise in far fewer games than W/L.
- **Timestamped live lines** for live-pace calls, logged when called, so the live record can be graded at a real price.
- Store FanDuel's price and our number for **every listed TD player** each build, not just plays. That gives thousands of rows per week to re-fit the shrink and thresholds.
- Re-bake `PRIOR_CFB_2026` (board.html `priorblend`) from final 2026 ratings before August.

### Re-fits, train / held-out from the start
- **Totals model**: season-ordered walk-forward. Train ≤2023 → test 2024, ≤2024 → 2025, ≤2025 → 2026. Ship a new fit only if its **2026 held-out** Brier beats the current model's 0.2516 college / 0.2479 NFL and the 58%+ tier beats 52.4% on the held-out fold. Report only held-out folds.
- Check calibration by month on each fold. If late-season college is still a coin flip, the college model stays lean-only from week 7, permanently.
- **TD model**: re-fit the Platt and the shrink walk-forward by week on the full 2026 log. College TD stays paper until its held-out Brier beats FanDuel's on ≥150 plays.
- **No in-season rule promotions from in-season data** without a threshold written down in advance (e.g. ≥100 forward plays and ≥55%). Every in-season change is scored forward from its merge date only.

### Drop or demote
- **Drop**: 60+ total → UNDER (2026 OOS 36%, board 33–45), NFL QB-out sides (20–29), college wind as a signal (13–16; never backtested above 50%).
- **Demote**: college model-only plays from week 7 on (done, #7); college model 55–58% in weeks 1–6 (30–27, +0.7%) to lean unless the re-fit rescues it; college TD plays (paper, done, #8).
- **Watch**: unranked-fav-vs-FCS side (failed 2023, 1–6 after September); keep it for weeks 1–4 only, where it lives.
- **Keep**: dog-implied ≤10 OVER; NFL model 58%+ ($5); NFL both-last-under + model; NFL weather unders as leans; NFL TD plays.

### New signals worth testing (held-out only)
- **"Don't fight a big move"**: skip model calls against a 3+ pt total move (60% in 2023–25, 46% in 2026; needs the walk-forward).
- **Market-relative model**: predict the *close* from the open (CLV target), not the final score.
- Line shopping across books with the-odds-api free tier. **Needs johnr's free key; no paid feeds.**
- NFL backup-QB starts from historical box-score leaders, as a total/side feature (QB-out as a flag failed; QB quality might not).
- College returning production / portal movement for weeks 1–4 (a free source with a key would need johnr's OK).
- Season-phase volume control: cap plays per week from week 4 on, when the soft spots dry up.

## 8. The playoffs and bowls (now → early Feb)

- **Bowls**: with #6 they are on Today, History and the Poll. With #7, college model-only calls in bowls are leans. Bowls in 2023–26 went 3–8 at 58%+, and opt-outs make lines move late. Only the dog-implied OVER can still be a play.
- **NFL playoffs**: postseason weeks are now fetched (#6). The model calls the OVER in almost every playoff game (34 of 37 in 2023–25, 20–17 overall, in-sample). It stays at $5 for model-only plays. There's no change before more evidence. The weather unders still apply.
- **Grader and TD logging** keep running every 10 minutes through the Super Bowl (Feb 2027). College TD plays log at $0.
- **After the Super Bowl**: freeze the season and start the offseason list above.

## 9. Bigger edges: where to look next (ranked, 2026-12-28)

Ranked by (likely size of edge × how cheaply we can test it with free data). Each one is back-tested on held-out data before it stakes anything. The daily research runner on ax1 (`~/dev/edge-research/notes/IDEAS.md`) works this list.

1. **Snapshot every price we see.** `/api/markets` already pulls DraftKings and FanDuel lines and FanDuel props every few minutes, then throws them away. Store a timestamped copy. That gives real line history, closing-line value for every call, and the data for everything below. It is the cheapest thing on this list and the one everything else needs.
2. **Two-book line shopping, measured.** How often do DK and FD differ by half a point or 10+ cents? How much does taking the better number add against the close? That edge is free and real. Its size is unknown until it's measured.
3. **Player props (yards, receptions) from box scores.** Prop markets are softer than sides and totals, and the TD model (the one NFL thing that beat its price after 11-14) proves that a role-share model works here. Extend it to yardage over/unders against FanDuel lines. Paper first, for ≥150 graded props.
4. **Predict the close, not the score.** Train on open → close moves (CLV target). It needs far fewer games to show skill than W/L does.
5. **"Don't fight a 3+ point move."** Skip model calls against a big total move: 60% in 2023–25, 46% in 2026. It needs the walk-forward.
6. **NFL backup-QB starts as a feature,** from historical box-score passing leaders. QB-out as a side flag failed (20–29), but QB quality inside the totals model is untested.
7. **Live pace at a real price.** It's the board's biggest sample (CFB 716–528), but it's graded against ESPN's displayed live total. Log a timestamped live price first.
8. **Weekly play cap from week 4** (season-phase volume control). Not a new edge, but it stops betting the same volume after the soft spots dry up.
9. **College returning production for weeks 1–4,** where the early-season profit came from.
10. **Postseason re-check in February:** re-run `reports/postseason/backtest.py` with the 2026 bowls and playoffs added. The dome-bowl OVER and the fade-the-move bowl side are leans at 21–14 and 37–31. Neither gets promoted without new held-out games.
