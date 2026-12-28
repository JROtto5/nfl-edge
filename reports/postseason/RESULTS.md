# Postseason back-test (generated 2026-12-28 21:21 UTC)

Graded at the closing line and posted juice (-110 when none). 2023-25 is the test set; the 2026 column is the bowls/playoffs graded so far. `*` = uses the totals model, which was fit on 2023-25, so those three seasons are in-sample for it. Gates are in the script header and were written before the first run.

Games: bowls+CFP 2023 43, 2024 46, 2025 46, 2026 25; NFL playoffs 2023 13, 2024 13, 2025 13, 2026 0; NFL week 18 2023 16, 2024 16, 2025 16, 2026 0. Kickoff weather from Open-Meteo for 152 outdoor postseason games.

## College bowls and CFP

| factor | 2023 | 2024 | 2025 | 2026 so far | 2023-25 | ROI 23-25 | gate |
|---|---|---|---|---|---|---|---|
| every bowl → OVER | 24-19 (56%) | 25-21 (54%) | 20-26 (43%) | 17-8 (68%) | **69-66 51.1%** | -2.6% | info |
| every bowl → UNDER | 19-24 (44%) | 21-25 (46%) | 26-20 (57%) | 8-17 (32%) | **66-69 48.9%** | -6.7% | info |
| dome / indoor → OVER | 7-5 (58%) | 7-4 (64%) | 7-5 (58%) | 3-0 (100%) | **21-14 60.0%** | +13.9% | lean |
| outdoor, gust ≥ 20 mph → UNDER | 5-6 (45%) | 8-4 (67%) | 4-4 (50%) | 5-4 (56%) | **17-14 54.8%** | +3.5% | lean |
| outdoor, rain ≥ 2 mm in the game window → UNDER | 2-1 (67%) | 0-0 | 1-0 (100%) | 1-0 (100%) | **3-1 75.0%** | +44.3% | info |
| outdoor, ≤ 40°F → UNDER | 0-2 (0%) | 5-2 (71%) | 4-1 (80%) | 1-3 (25%) | **9-5 64.3%** | +24.2% | info |
| both teams rested ≥ 25 days → UNDER | 14-17 (45%) | 9-11 (45%) | 9-7 (56%) | 2-4 (33%) | **32-35 47.8%** | -8.9% | info |
| rest edge ≥ 7 days → more-rested team ATS | 6-2 (75%) | 3-7 (30%) | 5-8 (38%) | 2-1 (67%) | **14-17 45.2%** | -13.8% | info |
| neutral-site favorite ATS | 19-22 (46%) | 19-22 (46%) | 21-19 (52%) | 11-9 (55%) | **59-63 48.4%** | -7.7% | info |
| neutral-site underdog ATS | 22-19 (54%) | 22-19 (54%) | 19-21 (48%) | 9-11 (45%) | **63-59 51.6%** | -1.4% | info |
| spread moved ≥ 2.5 from open (opt-out news) → follow the move ATS | 11-13 (46%) | 10-16 (38%) | 10-8 (56%) | 8-8 (50%) | **31-37 45.6%** | -13.0% | info |
| … fade the move ATS | 13-11 (54%) | 16-10 (62%) | 8-10 (44%) | 8-8 (50%) | **37-31 54.4%** | +3.9% | lean |
| total moved ≥ 3 from open → follow the move | 7-14 (33%) | 9-8 (53%) | 12-9 (57%) | 2-10 (17%) | **28-31 47.5%** | -9.5% | info |
| … fade the move | 14-7 (67%) | 8-9 (47%) | 9-12 (43%) | 10-2 (83%) | **31-28 52.5%** | +0.1% | info |
| dog implied ≤ 10 → OVER (staked rule) | 0-0 | 0-0 | 0-0 | 0-0 | **0-0 0.0%** | +0.0% | keep |
| model 58%+ (lean in bowls since #7) * | 1-2 (33%) | 0-4 (0%) | 2-0 (100%) | 0-2 (0%) | **3-6 33.3%** | -35.4% | keep |
| model 55%+ * | 5-5 (50%) | 3-5 (38%) | 4-2 (67%) | 1-4 (20%) | **12-12 50.0%** | -4.5% | keep |
| staked plays under the replayed verdict.js | 0-0 | 0-0 | 0-0 | 0-0 | **0-0 0.0%** | +0.0% | keep |

## NFL playoffs (wild card → Super Bowl)

| factor | 2023 | 2024 | 2025 | 2026 so far | 2023-25 | ROI 23-25 | gate |
|---|---|---|---|---|---|---|---|
| every playoff game → OVER | 6-5 (55%) | 7-6 (54%) | 6-7 (46%) | 0-0 | **19-18 51.4%** | -2.1% | info |
| every playoff game → UNDER | 5-6 (45%) | 6-7 (46%) | 7-6 (54%) | 0-0 | **18-19 48.6%** | -7.0% | info |
| model calls OVER (any conf) * | 6-5 (55%) | 6-6 (50%) | 6-5 (55%) | 0-0 | **18-16 52.9%** | +0.9% | keep |
| model 58%+ (staked rule, $5) * | 3-2 (60%) | 2-3 (40%) | 4-0 (100%) | 0-0 | **9-5 64.3%** | +22.5% | keep |
| model 60%+ * | 2-0 (100%) | 2-0 (100%) | 3-0 (100%) | 0-0 | **7-0 100.0%** | +91.6% | keep |
| both last games under + model OVER ≥ 55 (staked rule) * | 2-2 (50%) | 3-0 (100%) | 4-0 (100%) | 0-0 | **9-2 81.8%** | +56.8% | keep |
| outdoor, gust ≥ 20 or rain ≥ 2 mm → UNDER | 1-2 (33%) | 2-2 (50%) | 5-3 (62%) | 0-0 | **8-7 53.3%** | +1.8% | info |
| outdoor, ≤ 32°F → UNDER | 1-2 (33%) | 4-3 (57%) | 3-3 (50%) | 0-0 | **8-8 50.0%** | -4.6% | info |
| dome → OVER | 3-1 (75%) | 3-1 (75%) | 0-0 | 0-0 | **6-2 75.0%** | +42.7% | info |
| home favorite ATS | 4-6 (40%) | 5-4 (56%) | 5-2 (71%) | 0-0 | **14-12 53.8%** | +2.8% | info |
| underdog ATS | 9-4 (69%) | 8-5 (62%) | 6-7 (46%) | 0-0 | **23-16 59.0%** | +12.6% | lean |
| staked plays under the replayed verdict.js | 2-0 (100%) | 2-0 (100%) | 3-0 (100%) | 0-0 | **7-0 100.0%** | +91.6% | keep |

## NFL week 18 (rest-risk week) vs weeks 1-17

| factor | 2023 | 2024 | 2025 | 2026 so far | 2023-25 | ROI 23-25 | gate |
|---|---|---|---|---|---|---|---|
| wk 18: model 58%+ * | 2-2 (50%) | 5-1 (83%) | 5-3 (62%) | 0-0 | **12-6 66.7%** | +27.2% | keep |
| wks 1-17: model 58%+ * | 32-18 (64%) | 20-18 (53%) | 28-21 (57%) | 22-12 (65%) | **80-57 58.4%** | +11.2% | keep |
| wk 18: both last under + model OVER ≥ 55 * | 2-2 (50%) | 3-0 (100%) | 1-3 (25%) | 0-0 | **6-5 54.5%** | +2.9% | keep |
| wk 18: every game → UNDER | 9-7 (56%) | 5-11 (31%) | 8-8 (50%) | 0-0 | **22-26 45.8%** | -12.2% | info |
| wk 18: staked plays under the replayed verdict.js | 0-0 | 0-0 | 0-0 | 0-0 | **0-0 0.0%** | +0.0% | keep |

Average total move open → close: week 18 2023 1.8, 2024 2.0, 2025 1.8; weeks 1-17 2023 1.8, 2024 1.2, 2025 1.4 points.
