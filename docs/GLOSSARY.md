# Glossary: the words Edge uses

One term per concept. The UI reads these words from [`words.js`](../words.js) (`TERMS`), and
`scripts/selftest.js` fails if this table and `words.js` disagree. To rename something, change
`words.js` and this file together.

## App and views

The app is called **Edge**. Every page title reads `Edge · <view title>`. There are two main views;
everything else sits under **More**. Old links still work: `#tonight`, `#today`, `#td`, `#tds`, `#poll`
open Plays; `#hist`, `#history` open Results.

| term | view title | what it is |
|---|---|---|
| Plays | Plays | Every play coming up, in one list on one card: spread, total, moneyline, TD scorer and player props, grouped "Today · next 24 h", "This week", "Later". Leans and Watch picks show too; "Every price" adds every market we price at DraftKings and FanDuel. |
| Results | Results | Graded plays, newest first, on the same card with a Won / Lost / Push / Void badge; the forward record since Sep 27 (the big number) beside the replay of the whole season (labelled replay), the season chart, by rule, the TD record, the TD model and its back-test. |
| More | | Parlay maker, Power poll, Board, Picks. |
| Parlay maker | Parlay maker | (More) builds a 2–4 leg ticket from today's plays at real prices, with fair odds and expected value |
| Power poll | Power poll | (More) neutral-field power rankings, college and NFL |
| Board | Board | (More) the full analysis board: every signal on every game, alerts, data, the parlay tracker |
| Picks | Picks | (More) the older reference page: what the model says for the next 7 days, the game plays by league (same numbers as Results), and the Board's own live log (a different count) |

The time groups on Plays: **Today · next 24 h** (games starting within 24 hours, plus live games),
**This week** (within 7 days), **Later**.

## What we do with a pick (tiers)

| term | meaning |
|---|---|
| Play | a measured rule stakes real money on it ($10, or $5 on NFL model plays) |
| Paper $0 | tracked at $0, not staked |
| Lean | shown, not staked |
| Watch | the model is far above the price; gaps that big have lost money, so not a play |
| No edge | the book's price looks fair to us |
| No model | we have no model for this market; the price is shown for reference |
| Live · not rated | the game has started; we don't rate live prices |

On Results each card also carries **Won**, **Lost**, **Push** or **Void** (a TD scorer who doesn't play).

"Bet" is not used for our picks. A **play** is what Edge stakes; a bet is what you place at a book.

## The numbers on a pick

| term | meaning |
|---|---|
| chance | our probability that the pick wins. For a play it is the rule's graded hit rate pulled toward 50% (2023–25 is in-sample). For a TD pick it is the TD model. Only plays and TD picks have one. |
| books | on leans and unrated prices, which have no chance of ours: the books' own no-vig chance, averaged over the books shown |
| fair | the American price that breaks even at our chance |
| edge | expected profit per $1 at the best price shown, at our chance |
| vs books | on leans and unrated prices: the best price against the books' no-vig chance. Usually a little negative (the vig). Not an edge |
| model | the totals model's percentage. NFL: shown raw. College: shown calibrated, 50% + 0.4 × (raw − 50%), because on held-out games the raw college number ran about 2.5× too sure (a raw 60% hit about 54%); the raw number is in brackets. The rules still use the raw number. Context, not the chance. |
| price | the American odds at one book (DK = DraftKings, FD = FanDuel) |

## Other names

| term | meaning |
|---|---|
| Parlay tracker | (Board) logs a parlay you placed, at your book's odds, and grades it |
