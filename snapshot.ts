export type Protocol = {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
};

export type Snapshot = {
  as_of: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
};

function isDictionary(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isText);
}

function isDay(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value));
}

function isOptionalText(value: unknown): value is string | null {
  return value === null || isText(value);
}

function isProtocol(value: unknown): value is Protocol {
  if (!isDictionary(value)) return false;
  return isText(value.slug) && /^[^\s]{1,128}$/.test(value.slug) && isText(value.name)
    && isOptionalText(value.category) && isTextList(value.chains)
    && typeof value.tvl_usd === 'number' && Number.isFinite(value.tvl_usd) && value.tvl_usd > 0
    && (value.mcap_usd === null || (typeof value.mcap_usd === 'number' && Number.isFinite(value.mcap_usd)))
    && (value.change_7d === null || (typeof value.change_7d === 'number' && Number.isFinite(value.change_7d)))
    && (value.listed_at === null || isDay(value.listed_at))
    && isOptionalText(value.gecko_id) && isOptionalText(value.symbol);
}

export function readSnapshot(content: string): Snapshot {
  const value: unknown = JSON.parse(content);
  if (!isDictionary(value) || !isDay(value.as_of) || !isTextList(value.watchlist)
    || typeof value.floor_usd !== 'number' || !Number.isFinite(value.floor_usd) || value.floor_usd <= 0
    || !Array.isArray(value.protocols) || !value.protocols.every(isProtocol)) {
    throw new TypeError('Invalid snapshot. Expected a dated DeFiLlama snapshot with complete protocol rows, TVL floor and watchlist.');
  }
  const slugs = new Set(value.protocols.map((protocol) => protocol.slug));
  if (slugs.size !== value.protocols.length || new Set(value.watchlist).size !== value.watchlist.length
    || value.watchlist.some((slug) => !slugs.has(slug))) {
    throw new RangeError('Snapshot contains duplicate slugs or watchlist slugs missing from its protocols.');
  }
  return { as_of: value.as_of, floor_usd: value.floor_usd, protocols: value.protocols, watchlist: value.watchlist };
}
