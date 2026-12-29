# Glossary: the words Edge uses

One term per concept. The UI reads these words from [`words.js`](../words.js) (`TERMS`), and
`scripts/selftest.js` fails if this table and `words.js` disagree. To rename something, change
`words.js` and this file together.

## App and tabs

The app is called **Edge**. Every page title reads `Edge · <tab title>`. The tabs are in game-time
order: what you open at kickoff comes first.

| term | tab title | what it is |
|---|---|---|
| Tonight | Tonight | Today's and tonight's games, every market we can price (spread, total, moneyline, TD scorer, player props) at DraftKings and FanDuel. Holds the parlay maker. Opens by itself on NFL game days. |
| Plays | Plays | This week's plays, by day, strongest first; leans and every other game in folds. |
| Results | Results | The season record: running $, the forward record since the rules were set (Sep 27), by rule, recent plays. |
| TDs | TD scorers | Anytime-TD model at FanDuel prices, with its own record and back-test. |
| Poll | Power poll | Neutral-field power rankings, college and NFL. |
| Board | Board | The full analysis board: every signal on every game, alerts, data, the parlay tracker. For deep dives. |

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

"Bet" is not used for our picks. A **play** is what Edge stakes; a bet is what you place at a book.

## The numbers on a pick

| term | meaning |
|---|---|
| chance | our probability that the pick wins. For a play it is the rule's graded hit rate pulled toward 50% (2023–25 is in-sample). For a TD pick it is the TD model. Everywhere else it is the books' own no-vig number. |
| fair | the American price that breaks even at our chance |
| edge | expected profit per $1 at the best price shown |
| model | the raw totals-model percentage (e.g. "model 62%"). Context, not the chance. |
| price | the American odds at one book (DK = DraftKings, FD = FanDuel) |

## Other names

| term | meaning |
|---|---|
| Parlay maker | (Tonight) builds a 2–4 leg ticket from today's plays at real prices, with fair odds and expected value |
| Parlay tracker | (Board) logs a parlay you placed, at your book's odds, and grades it |
