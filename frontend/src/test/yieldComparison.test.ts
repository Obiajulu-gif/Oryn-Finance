import { describe, expect, it } from 'vitest';
import {
  YieldOpportunity,
  createYieldHistoryRecords,
  filterYieldOpportunities,
  inferRiskLevel,
  rankYieldOpportunities,
  sortYieldOpportunities,
} from '@/lib/yieldComparison';
import { yieldComparisonService } from '@/services/yieldComparisonService';

class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length() {
    return this.data.size;
  }

  clear() {
    this.data.clear();
  }

  getItem(key: string) {
    return this.data.get(key) ?? null;
  }

  key(index: number) {
    return Array.from(this.data.keys())[index] ?? null;
  }

  removeItem(key: string) {
    this.data.delete(key);
  }

  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const opportunities: YieldOpportunity[] = [
  {
    id: 'pool-1',
    marketId: '1',
    name: 'BTC year end pool',
    category: 'crypto',
    protocol: 'Oryn AMM',
    assetPair: 'YES 62c / NO 38c',
    apy: 18,
    feeApy: 12,
    incentiveApy: 6,
    tvl: 100000,
    liquidity: 95000,
    dailyVolume: 16000,
    utilizationPct: 62,
    volatilityScore: 20,
    riskLevel: 'low',
    updatedAt: '2026-06-17T10:00:00.000Z',
  },
  {
    id: 'pool-2',
    marketId: '2',
    name: 'Election turnout pool',
    category: 'politics',
    protocol: 'Oryn AMM',
    assetPair: 'YES 51c / NO 49c',
    apy: 28,
    feeApy: 22,
    incentiveApy: 6,
    tvl: 35000,
    liquidity: 24000,
    dailyVolume: 2000,
    utilizationPct: 91,
    volatilityScore: 77,
    riskLevel: 'high',
    updatedAt: '2026-06-17T10:00:00.000Z',
  },
  {
    id: 'pool-3',
    marketId: '3',
    name: 'AI index pool',
    category: 'technology',
    protocol: 'Oryn AMM',
    assetPair: 'YES 57c / NO 43c',
    apy: 14,
    feeApy: 9,
    incentiveApy: 5,
    tvl: 80000,
    liquidity: 76000,
    dailyVolume: 7000,
    utilizationPct: 48,
    volatilityScore: 34,
    riskLevel: 'low',
    updatedAt: '2026-06-17T10:00:00.000Z',
  },
];

describe('yield comparison engine', () => {
  it('infers opportunity risk from utilization and volatility', () => {
    expect(inferRiskLevel(35, 10)).toBe('low');
    expect(inferRiskLevel(60, 20)).toBe('medium');
    expect(inferRiskLevel(40, 72)).toBe('high');
  });

  it('ranks by blended risk-adjusted opportunity score', () => {
    const ranked = rankYieldOpportunities(opportunities);

    expect(ranked).toHaveLength(3);
    expect(ranked[0].rank).toBe(1);
    expect(ranked[0].id).toBe('pool-1');
    expect(ranked[0].riskAdjustedApy).toBe(16.56);
    expect(ranked.every((item) => item.score > 0)).toBe(true);
  });

  it('uses persisted APY history to calculate trend', () => {
    const ranked = rankYieldOpportunities(opportunities, [
      {
        id: 'old-1',
        opportunityId: 'pool-1',
        marketId: '1',
        name: 'BTC year end pool',
        category: 'crypto',
        apy: 15.5,
        feeApy: 10,
        incentiveApy: 5.5,
        tvl: 90000,
        dailyVolume: 12000,
        score: 70,
        capturedAt: '2026-06-17T09:00:00.000Z',
      },
    ]);

    expect(ranked.find((item) => item.id === 'pool-1')?.trend).toBe(2.5);
  });

  it('filters by search, category, APY floor, and maximum risk', () => {
    const ranked = rankYieldOpportunities(opportunities);
    const filtered = filterYieldOpportunities(ranked, {
      search: 'btc',
      category: 'crypto',
      minApy: 10,
      maxRisk: 'low',
    });

    expect(filtered.map((item) => item.id)).toEqual(['pool-1']);
  });

  it('sorts opportunities by selected metric and preserves rank as tie breaker', () => {
    const ranked = rankYieldOpportunities(opportunities);
    const byApy = sortYieldOpportunities(ranked, 'apy', 'desc');
    const byTvl = sortYieldOpportunities(ranked, 'tvl', 'asc');

    expect(byApy[0].id).toBe('pool-2');
    expect(byTvl[0].id).toBe('pool-2');
  });

  it('creates persistable historical records for every ranked opportunity', () => {
    const ranked = rankYieldOpportunities(opportunities);
    const records = createYieldHistoryRecords(ranked, '2026-06-17T11:00:00.000Z');

    expect(records).toHaveLength(3);
    expect(records[0]).toMatchObject({
      opportunityId: ranked[0].id,
      apy: ranked[0].apy,
      score: ranked[0].score,
      capturedAt: '2026-06-17T11:00:00.000Z',
    });
  });

  it('persists and clears historical snapshots through the service', () => {
    const storage = new MemoryStorage();
    const ranked = rankYieldOpportunities(opportunities);

    const persisted = yieldComparisonService.persistSnapshot(ranked, storage);

    expect(persisted).toHaveLength(3);
    expect(storage.getItem(yieldComparisonService.historyKey)).toBeTruthy();
    expect(yieldComparisonService.getHistory(storage)).toHaveLength(3);
    expect(yieldComparisonService.getHistory(storage)[0]).toMatchObject({
      opportunityId: ranked[0].id,
      score: ranked[0].score,
    });

    yieldComparisonService.clearHistory(storage);

    expect(yieldComparisonService.getHistory(storage)).toEqual([]);
  });
});
