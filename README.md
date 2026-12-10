# Signal Desk

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/sfc66666/signal-desk/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard)
[![Reward](https://make.fun/badge/token-radar-01/sfc66666/signal-desk/reward.svg)](https://make.fun/bounty/token-radar-01)

An offline launch radar for make.fun's `token-radar-01`. Run it with Node 22.18 or later and the competition's sealed DeFiLlama snapshot. The application has no package dependencies.

```text
node main.ts --input <kit>/input/snapshot.json --output <output-directory>
```

Open `dashboard/index.html` inside the output directory. Keep `data.js` beside the `dashboard/` directory. The run also writes `board.json`, the three dashboard captures and `dossier.json`. In the grader, `node main.ts` reads `/input/snapshot.json` and writes to `/output`.

## Valuation

- Include all official watchlist members. For additional candidates, exclude rows with token identifiers or a positive market cap, and recognizable wrapped, staking, exchange, bridge and versioned products. The snapshot does not expose the parent-protocol field, so the exclusion beyond the watchlist is heuristic.
- Compare each candidate against the 20 nearest priced protocols by log TVL and up to 12 nearest protocols in the same category. Clamp peer market-cap / TVL ratios between 0.02× and 8×. Blend each category quantile with its size-cohort counterpart in log space, weighting the category by `n/(n+6)`.
- Multiply the resulting 25th, 50th and 75th percentiles by TVL and by bounded seven-day TVL growth and tracking-age factors. Rank by the middle scenario. The range is peer dispersion under this model. It does not estimate the probability of a launch or a payout.
- Trial plans distinguish principal, total fee caps and review windows. Costs are planning limits. Verify the current product, eligibility, liquidity and exit terms before taking any action.

The vendored dossier library comes from the official competition kit and is included under MIT.
