import type { Protocol } from './snapshot.ts';

type Trial = {
  label: string;
  action: string;
  monitor: string;
  exit: string;
  principal: number;
  days: number;
};

const lending: Trial = {
  label: 'Supply and redeem',
  action: 'Check the pool cap and withdrawal liquidity. Test one supported stablecoin supply without borrowing or enabling collateral.',
  monitor: 'Record the supplied balance and available liquidity. Recheck the borrow utilization and withdrawal quote after two days.',
  exit: 'Redeem the test deposit. Skip a market where withdrawal liquidity falls below the test deposit or where the stablecoin loses its peg.',
  principal: 30, days: 2,
};
const exchange: Trial = {
  label: 'Quoted spot execution',
  action: 'Compare two quotes on a liquid stable pair. If all-in slippage stays below 0.3%, test a single spot swap without opening an LP position.',
  monitor: 'Save the quoted and realized amounts, fees and route. Recheck that the same route still has depth after one day.',
  exit: 'Stop after one funded test. If you need the initial asset back, compare the reverse quote with doing nothing before paying a second fee.',
  principal: 20, days: 1,
};
const vault: Trial = {
  label: 'Vault round trip',
  action: 'Read the vault strategy and withdrawal queue. Preview shares for one supported stable asset, then use the smallest documented deposit if instant redemption is available.',
  monitor: 'Record the share balance and preview the redeemable assets after three days. Track the underlying asset and any change in strategy exposure.',
  exit: 'Redeem into the original asset while exits are open. Stop if the queue lengthens, the vault changes custody terms, or a performance fee wipes out the test budget.',
  principal: 25, days: 3,
};
const staking: Trial = {
  label: 'Exit liquidity review',
  action: 'Compare the documented unstake delay, redemption queue and any receipt-token discount. Use a public preview and record both exit routes without signing.',
  monitor: 'Recheck the receipt-token discount and validator or collateral terms over three days. Compare against the base asset risk.',
  exit: 'Keep the review read-only while the exit cost or minimum delegation is unclear. Leave any points or rewards as unverified.',
  principal: 0, days: 3,
};
const derivatives: Trial = {
  label: 'Paper execution',
  action: 'Open the order or position preview without a deposit. Write down spread, fees, funding, liquidation terms and quote size for a paper position.',
  monitor: 'Track a plausible entry and exit quote over two days. Include funding, liquidation risk and any minimum size in the paper ledger.',
  exit: 'Close the simulation on paper. Leave leverage and cross-margin off, and stop if the simulator or public quotes are unavailable.',
  principal: 0, days: 2,
};
const asset: Trial = {
  label: 'Eligibility and redemption review',
  action: 'Read custody, whitelist, jurisdiction, lock-up, minimum subscription and redemption terms. Model a round trip without using a wallet.',
  monitor: 'Recheck published backing and redemption cadence after three days. Separate a displayed mark from the cash price a holder could receive.',
  exit: 'Keep the review read-only when eligibility or on-demand redemption is missing. Never pay to skip a verification or jurisdiction requirement.',
  principal: 0, days: 3,
};
const review: Trial = {
  label: 'Product review',
  action: 'Identify the primary action in current documentation and confirm that it can be previewed or reversed. Record the chain, fee quote and exit requirements.',
  monitor: 'Recheck the preview and public activity after two days. Document any minimum balance, lock period or inaccessible withdrawal path.',
  exit: 'Leave the review read-only when the product or exit path is unclear. Create a dated note with the evidence you would need before rerunning it.',
  principal: 0, days: 2,
};

const categoryTrials: ReadonlyMap<string, Trial> = new Map([
  ['Lending', lending], ['Dexs', exchange], ['Dex Aggregator', exchange], ['Stablecoin', asset],
  ['RWA', asset], ['CDP', asset], ['Yield', vault], ['Yield Aggregator', vault], ['Risk Curators', vault],
  ['Onchain Capital Allocator', vault], ['Liquid Staking', staking], ['Staking', staking],
  ['Derivatives', derivatives], ['Perpetuals', derivatives], ['Basis Trading', derivatives],
  ['Options', derivatives], ['Leveraged Farming', derivatives],
]);

const lowerFeeChains = ['Base', 'Arbitrum', 'Optimism', 'Solana', 'Polygon', 'BNB Chain', 'Avalanche'];

export function trialPlan(protocol: Protocol) {
  const trial = categoryTrials.get(protocol.category ?? '') ?? review;
  const lowerFeeChain = lowerFeeChains.find((chain) => protocol.chains.includes(chain));
  const chain = lowerFeeChain ?? protocol.chains[0] ?? 'the network in the protocol documentation';
  const feeLimit = trial.principal === 0 ? 0 : lowerFeeChain ? 3 : 12;
  const setup = trial.principal === 0
    ? `Start with ${protocol.name} on ${chain}. Verify the official product and network. Use read-only quotes and reserve $0 of capital or fees.`
    : `Start with ${protocol.name} on ${chain}. Verify the official product, network and contract. Plan up to $${trial.principal} of principal plus a $${feeLimit} fee cap for the full round trip. Skip if the quote exceeds either cap.`;
  return {
    trial_label: trial.label,
    trial_chain: chain,
    trial_principal_usd: trial.principal,
    trial_fee_cap_usd: feeLimit,
    trial_days: trial.days,
    farm_steps: [setup, trial.action, trial.monitor, trial.exit],
  };
}
