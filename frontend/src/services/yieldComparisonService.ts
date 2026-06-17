import { apiService } from '@/services/apiService';
import {
  YieldHistoryRecord,
  YieldOpportunity,
  createYieldHistoryRecords,
  inferRiskLevel,
  rankYieldOpportunities,
} from '@/lib/yieldComparison';

const HISTORY_KEY = 'oryn-yield-history-v1';
const MAX_HISTORY_RECORDS = 240;

interface LiquidityPool {
  marketId: string;
  question: string;
  category: string;
  yesPrice?: number;
  noPrice?: number;
  totalVolume?: number;
  liquidity?: number;
  tvl?: number;
  utilizationPct?: number;
  volatility?: {
    score?: number;
  };
  apy?: {
    estimatedAPY?: number;
    feeAPY?: number;
    tradingAPY?: number;
    daily24hVolume?: number;
  };
}

function toNumber(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readHistory(storage: Storage = window.localStorage): YieldHistoryRecord[] {
  try {
    const raw = storage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(records: YieldHistoryRecord[], storage: Storage = window.localStorage) {
  storage.setItem(HISTORY_KEY, JSON.stringify(records.slice(-MAX_HISTORY_RECORDS)));
}

function mapPoolToOpportunity(pool: LiquidityPool): YieldOpportunity {
  const tvl = toNumber(pool.tvl, toNumber(pool.liquidity));
  const liquidity = toNumber(pool.liquidity, tvl);
  const dailyVolume = toNumber(pool.apy?.daily24hVolume, toNumber(pool.totalVolume) * 0.08);
  const utilizationPct = toNumber(pool.utilizationPct);
  const volatilityScore = toNumber(pool.volatility?.score);
  const yes = Math.round(toNumber(pool.yesPrice) * 100);
  const no = Math.round(toNumber(pool.noPrice) * 100);

  return {
    id: `pool-${pool.marketId}`,
    marketId: pool.marketId,
    name: pool.question,
    category: pool.category || 'other',
    protocol: 'Oryn AMM',
    assetPair: yes || no ? `YES ${yes}c / NO ${no}c` : 'YES / NO',
    apy: toNumber(pool.apy?.estimatedAPY),
    feeApy: toNumber(pool.apy?.feeAPY),
    incentiveApy: toNumber(pool.apy?.tradingAPY),
    tvl,
    liquidity,
    dailyVolume,
    utilizationPct,
    volatilityScore,
    riskLevel: inferRiskLevel(utilizationPct, volatilityScore),
    updatedAt: new Date().toISOString(),
  };
}

export const yieldComparisonService = {
  historyKey: HISTORY_KEY,

  getHistory(storage?: Storage) {
    return readHistory(storage);
  },

  persistSnapshot(opportunities, storage?: Storage) {
    const currentHistory = readHistory(storage);
    const snapshot = createYieldHistoryRecords(opportunities);
    const merged = [...currentHistory, ...snapshot];
    writeHistory(merged, storage);
    return merged.slice(-MAX_HISTORY_RECORDS);
  },

  clearHistory(storage?: Storage) {
    (storage || window.localStorage).removeItem(HISTORY_KEY);
  },

  async getComparison() {
    const poolsResponse = await apiService.liquidity.getPools({ status: 'active', limit: 100 });
    const pools: LiquidityPool[] = poolsResponse?.pools || [];
    const opportunities = pools.map(mapPoolToOpportunity);
    const history = readHistory();
    const ranked = rankYieldOpportunities(opportunities, history);
    const updatedHistory = this.persistSnapshot(ranked);

    return {
      opportunities: ranked,
      history: updatedHistory,
      updatedAt: new Date().toISOString(),
    };
  },
};

export type YieldComparisonResponse = Awaited<ReturnType<typeof yieldComparisonService.getComparison>>;
