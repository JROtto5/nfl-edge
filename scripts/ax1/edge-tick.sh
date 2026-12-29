#!/usr/bin/env bash
# Backstop scheduler for The Edge Board, run every 10 min on ax1 by dragon-edge-tick.timer.
# GitHub's */10 cron fires every 3-10 hours in practice (Dec 2026: gaps of 4h, 6h, 7h, 11h), so the
# board's grader, TD log and Power Poll were going stale between visits. /api/tick runs the grader only
# when the record is >8 min old and needs no key.
set -u
B=https://nfl-edge-kappa.vercel.app
for p in api/tick api/upcoming api/td api/power "api/markets?fresh=1"; do
  curl -sS --max-time 90 -o /dev/null -w "$p %{http_code} %{time_total}s\n" "$B/$p" || echo "$p failed"
done
