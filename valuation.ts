import type { Protocol, Snapshot } from './snapshot.ts';
import { trialPlan } from './trial-plan.ts';

const dayMs = 86_400_000;
const productCategories = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const peripheralName = /\b(?:wrapped|staked|staking|bridged)\b|\s(?:v\d+(?:\.\d+)?|\d+\.\d+)$/i;
const exchangePrefix = /^(?:Binance|Coinbase|Bybit|Kraken|Bitget|OKX|Bitfinex|Gemini)\b/i;

function hasTokenEvidence(protocol: Protocol): boolean {
  return protocol.gecko_id !== null || protocol.symbol !== null || (protocol.mcap_usd !== null && protocol.mcap_usd > 0);
}

function isRecognizableProduct(protocol: Protocol): boolean {
  return (protocol.category !== null && productCategories.has(protocol.category))
    || peripheralName.test(protocol.name) || exchangePrefix.test(protocol.name);
}

function quantile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) throw new RangeError('Cannot value a protocol without a comparable token cohort.');
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (position - lower);
}

function limit(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function compareSlug(a: Protocol, b: Protocol): number {
  return a.slug < b.slug ? -1 : Number(a.slug > b.slug);
}

type Peer = { protocol: Protocol; ratio: number };

function findPeers(protocol: Protocol, pool: readonly Peer[], count: number): Peer[] {
  const size = Math.log(protocol.tvl_usd);
  return [...pool].sort((a, b) => {
    const distanceA = Math.abs(Math.log(a.protocol.tvl_usd) - size);
    const distanceB = Math.abs(Math.log(b.protocol.tvl_usd) - size);
    return distanceA - distanceB || compareSlug(a.protocol, b.protocol);
  }).slice(0, count);
}

function valuation(protocol: Protocol, pool: readonly Peer[], snapshotDate: string) {
  const general = findPeers(protocol, pool, 20);
  const category = protocol.category === null ? [] : findPeers(
    protocol, pool.filter((peer) => peer.protocol.category === protocol.category), 12,
  );
  const globalRatios = general.map((peer) => peer.ratio).sort((a, b) => a - b);
  const categoryRatios = category.map((peer) => peer.ratio).sort((a, b) => a - b);
  const weight = category.length / (category.length + 6);
  const multiple = (percentile: number): number => {
    const generalMultiple = quantile(globalRatios, percentile);
    if (categoryRatios.length === 0) return generalMultiple;
    const categoryMultiple = quantile(categoryRatios, percentile);
    return Math.exp(weight * Math.log(categoryMultiple) + (1 - weight) * Math.log(generalMultiple));
  };
  const ageDays = protocol.listed_at === null ? null
    : Math.max(0, Math.round((Date.parse(snapshotDate) - Date.parse(protocol.listed_at)) / dayMs));
  const growthFactor = protocol.change_7d === null ? 1 : 1 + limit(protocol.change_7d, -25, 25) / 125;
  const ageFactor = ageDays === null ? 0.94 : 0.88 + 0.18 * (1 - Math.exp(-ageDays / 400));
  const mark = (percentile: number): number => Math.max(1, Math.round(protocol.tvl_usd * multiple(percentile) * growthFactor * ageFactor));
  const middle = multiple(0.5);
  const mainPeers = category.length > 0 ? category : general;
  return {
    implied_value_usd: mark(0.5),
    scenario_low_usd: mark(0.25),
    scenario_high_usd: mark(0.75),
    peer_multiple: middle,
    category_peer_count: category.length,
    size_peer_count: general.length,
    category_weight: weight,
    growth_factor: growthFactor,
    age_factor: ageFactor,
    age_days: ageDays,
    peers: mainPeers.slice(0, 4).map((peer) => ({ name: peer.protocol.name, ratio: peer.ratio })),
  };
}

export function createBoard(snapshot: Snapshot) {
  const watchlist = new Set(snapshot.watchlist);
  const candidates = snapshot.protocols.filter((protocol) => watchlist.has(protocol.slug)
    || (!hasTokenEvidence(protocol) && !isRecognizableProduct(protocol)));
  const pricedPeers: Peer[] = snapshot.protocols.flatMap((protocol) => {
    if (protocol.mcap_usd === null || protocol.mcap_usd <= 0 || isRecognizableProduct(protocol)) return [];
    return [{ protocol, ratio: limit(protocol.mcap_usd / protocol.tvl_usd, 0.02, 8) }];
  });
  if (pricedPeers.length < 8 || candidates.length < 100) {
    throw new RangeError(`Insufficient snapshot coverage: ${pricedPeers.length} priced peers and ${candidates.length} candidates.`);
  }
  const valued = candidates.map((protocol) => {
    const inWatchlist = watchlist.has(protocol.slug);
    const estimate = valuation(protocol, pricedPeers, snapshot.as_of);
    return {
      slug: protocol.slug,
      name: protocol.name,
      category: protocol.category ?? 'Unclassified',
      chains: protocol.chains,
      tvl_usd: protocol.tvl_usd,
      change_7d: protocol.change_7d,
      watchlist: inWatchlist,
      ...estimate,
      ...trialPlan(protocol),
    };
  });
  valued.sort((a, b) => b.implied_value_usd - a.implied_value_usd || (a.slug < b.slug ? -1 : Number(a.slug > b.slug)));
  return {
    as_of: snapshot.as_of,
    floor_usd: snapshot.floor_usd,
    candidate_count: valued.length,
    watchlist_count: watchlist.size,
    priced_peer_count: pricedPeers.length,
    scanned_count: snapshot.protocols.length,
    rows: valued.map((row, index) => ({ rank: index + 1, ...row })),
  };
}
