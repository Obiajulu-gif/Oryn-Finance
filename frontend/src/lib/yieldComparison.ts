export type YieldRiskLevel = 'low' | 'medium' | 'high';

export interface YieldOpportunity {
  id: string;
  marketId: string;
  name: string;
  category: string;
  protocol: string;
  assetPair: string;
  apy: number;
  feeApy: number;
  incentiveApy: number;
  tvl: number;
  liquidity: number;
  dailyVolume: number;
  utilizationPct: number;
  volatilityScore: number;
  riskLevel: YieldRiskLevel;
  updatedAt: string;
}

export interface RankedYieldOpportunity extends YieldOpportunity {
  rank: number;
  score: number;
  riskAdjustedApy: number;
  volumeToTvlRatio: number;
  liquidityDepthScore: number;
  trend: number;
}

export interface YieldHistoryRecord {
  id: string;
  opportunityId: string;
  marketId: string;
  name: string;
  category: string;
  apy: number;
  feeApy: number;
  incentiveApy: number;
  tvl: number;
  dailyVolume: number;
  score: number;
  capturedAt: string;
}

export type YieldSortField =
  | 'rank'
  | 'apy'
  | 'riskAdjustedApy'
  | 'score'
  | 'tvl'
  | 'dailyVolume'
  | 'utilizationPct'
  | 'trend';

export type SortDirection = 'asc' | 'desc';

export interface YieldFilters {
  search?: string;
  category?: string;
  minApy?: number;
  maxRisk?: YieldRiskLevel | 'all';
}

const riskPenalty: Record<YieldRiskLevel, number> = {
  low: 0.08,
  medium: 0.2,
  high: 0.38,
};

const riskOrder: Record<YieldRiskLevel | 'all', number> = {
  low: 1,
  medium: 2,
  high: 3,
  all: 99,
};

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function normalize(value: number, max: number) {
  if (!Number.isFinite(value) || max <= 0) return 0;
  return clamp((value / max) * 100);
}

function round(value: number, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function inferRiskLevel(utilizationPct: number, volatilityScore = 0): YieldRiskLevel {
  if (utilizationPct >= 85 || volatilityScore >= 70) return 'high';
  if (utilizationPct >= 55 || volatilityScore >= 35) return 'medium';
  return 'low';
}

export function getOpportunityTrend(
  opportunityId: string,
  currentApy: number,
  history: YieldHistoryRecord[],
) {
  const records = history
    .filter((record) => record.opportunityId === opportunityId)
    .sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt));

  if (records.length === 0) return 0;

  const baseline = records[records.length - 1].apy;
  return round(currentApy - baseline, 2);
}

export function rankYieldOpportunities(
  opportunities: YieldOpportunity[],
  history: YieldHistoryRecord[] = [],
): RankedYieldOpportunity[] {
  const maxApy = Math.max(...opportunities.map((item) => item.apy), 1);
  const maxTvl = Math.max(...opportunities.map((item) => item.tvl), 1);
  const maxVolumeRatio = Math.max(
    ...opportunities.map((item) => item.dailyVolume / Math.max(item.tvl, 1)),
    0.01,
  );

  return opportunities
    .map((item) => {
      const volumeToTvlRatio = item.dailyVolume / Math.max(item.tvl, 1);
      const riskAdjustedApy = item.apy * (1 - riskPenalty[item.riskLevel]);
      const liquidityDepthScore = normalize(item.liquidity, maxTvl);
      const trend = getOpportunityTrend(item.id, item.apy, history);
      const apyScore = normalize(riskAdjustedApy, maxApy);
      const tvlScore = normalize(item.tvl, maxTvl);
      const activityScore = normalize(volumeToTvlRatio, maxVolumeRatio);
      const utilizationScore = 100 - Math.abs(65 - clamp(item.utilizationPct)) * 1.35;
      const trendScore = clamp(50 + trend * 3);
      const riskScore = 100 - riskPenalty[item.riskLevel] * 100;

      const score =
        apyScore * 0.34 +
        tvlScore * 0.18 +
        activityScore * 0.16 +
        clamp(utilizationScore) * 0.12 +
        liquidityDepthScore * 0.1 +
        trendScore * 0.06 +
        riskScore * 0.04;

      return {
        ...item,
        rank: 0,
        score: round(score),
        riskAdjustedApy: round(riskAdjustedApy),
        volumeToTvlRatio: round(volumeToTvlRatio, 4),
        liquidityDepthScore: round(liquidityDepthScore),
        trend,
      };
    })
    .sort((a, b) => b.score - a.score)
    .map((item, index) => ({ ...item, rank: index + 1 }));
}

export function filterYieldOpportunities<T extends RankedYieldOpportunity>(
  opportunities: T[],
  filters: YieldFilters,
): T[] {
  const normalizedSearch = filters.search?.trim().toLowerCase();
  const minApy = Number(filters.minApy || 0);
  const maxRisk = filters.maxRisk || 'all';

  return opportunities.filter((item) => {
    const matchesSearch = !normalizedSearch
      || item.name.toLowerCase().includes(normalizedSearch)
      || item.protocol.toLowerCase().includes(normalizedSearch)
      || item.assetPair.toLowerCase().includes(normalizedSearch);
    const matchesCategory = !filters.category || filters.category === 'All' || item.category === filters.category;
    const matchesApy = item.apy >= minApy;
    const matchesRisk = maxRisk === 'all' || riskOrder[item.riskLevel] <= riskOrder[maxRisk];

    return matchesSearch && matchesCategory && matchesApy && matchesRisk;
  });
}

export function sortYieldOpportunities<T extends RankedYieldOpportunity>(
  opportunities: T[],
  sortField: YieldSortField,
  direction: SortDirection,
): T[] {
  const multiplier = direction === 'asc' ? 1 : -1;

  return [...opportunities].sort((a, b) => {
    const aValue = a[sortField];
    const bValue = b[sortField];

    if (aValue === bValue) return a.rank - b.rank;
    return (Number(aValue) - Number(bValue)) * multiplier;
  });
}

export function createYieldHistoryRecords(
  opportunities: RankedYieldOpportunity[],
  capturedAt = new Date().toISOString(),
): YieldHistoryRecord[] {
  return opportunities.map((item) => ({
    id: `${item.id}-${capturedAt}`,
    opportunityId: item.id,
    marketId: item.marketId,
    name: item.name,
    category: item.category,
    apy: item.apy,
    feeApy: item.feeApy,
    incentiveApy: item.incentiveApy,
    tvl: item.tvl,
    dailyVolume: item.dailyVolume,
    score: item.score,
    capturedAt,
  }));
}
