# 2026 season review: how to reproduce

Every number in `docs/SEASON_REVIEW_2026.md` comes from these scripts. No Blob writes: the replays stub `api/_store.js` with local files under `$EDGE_DATA` (default `~/.cache/edge-review`).

```sh
export EDGE_DATA=~/.cache/edge-review
node reports/season-2026/replay.js . $EDGE_DATA/games.json               # 2026: every finished game, run through scan() + verdict.js
for y in 2023 2024 2025; do node reports/season-2026/replay_year.js . $y $EDGE_DATA/games_$y.json; done
curl -s https://nfl-edge-kappa.vercel.app/api/record -o $EDGE_DATA/record.json   # live-logged board calls
cd $EDGE_DATA && python3 ~/nfl-edge/reports/season-2026/analyze.py && python3 ~/nfl-edge/reports/season-2026/seasons.py
node ~/nfl-edge/reports/season-2026/rescore.js ~/nfl-edge/verdict.js     # staked plays per season under a given verdict.js
```

The totals model (`api/_logit.json`) was fit on 2023–25. Those three seasons are **in-sample** for it, and the scripts label them that way. Only 2026 is held out.
