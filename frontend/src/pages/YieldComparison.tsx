import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BarChart3,
  Filter,
  History,
  RefreshCw,
  Search,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Layout } from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MagicCard } from '@/components/magicui/magic-card';
import {
  RankedYieldOpportunity,
  SortDirection,
  YieldSortField,
  filterYieldOpportunities,
  sortYieldOpportunities,
} from '@/lib/yieldComparison';
import { yieldComparisonService } from '@/services/yieldComparisonService';

const SORT_FIELDS: { label: string; value: YieldSortField }[] = [
  { label: 'Rank', value: 'rank' },
  { label: 'APY', value: 'apy' },
  { label: 'Risk adjusted', value: 'riskAdjustedApy' },
  { label: 'Score', value: 'score' },
  { label: 'TVL', value: 'tvl' },
  { label: 'Volume', value: 'dailyVolume' },
  { label: 'Utilization', value: 'utilizationPct' },
  { label: 'Trend', value: 'trend' },
];

function formatMoney(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(value || 0);
}

function formatPct(value: number) {
  return `${(value || 0).toFixed(2)}%`;
}

function riskClass(risk: RankedYieldOpportunity['riskLevel']) {
  if (risk === 'low') return 'border-green-500/30 bg-green-500/10 text-green-400';
  if (risk === 'medium') return 'border-yellow-500/30 bg-yellow-500/10 text-yellow-400';
  return 'border-red-500/30 bg-red-500/10 text-red-400';
}

export default function YieldComparison() {
  const [opportunities, setOpportunities] = useState<RankedYieldOpportunity[]>([]);
  const [history, setHistory] = useState(yieldComparisonService.getHistory());
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [minApy, setMinApy] = useState(0);
  const [maxRisk, setMaxRisk] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [sortField, setSortField] = useState<YieldSortField>('rank');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const loadComparison = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await yieldComparisonService.getComparison();
      setOpportunities(response.opportunities);
      setHistory(response.history);
      setUpdatedAt(response.updatedAt);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load yield opportunities');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComparison();
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(opportunities.map((item) => item.category))).sort()],
    [opportunities],
  );

  const filtered = useMemo(() => {
    const next = filterYieldOpportunities(opportunities, {
      search,
      category,
      minApy,
      maxRisk,
    });
    return sortYieldOpportunities(next, sortField, sortDirection);
  }, [opportunities, search, category, minApy, maxRisk, sortField, sortDirection]);

  const leaders = useMemo(() => {
    const top = opportunities[0];
    const averageApy = opportunities.length
      ? opportunities.reduce((sum, item) => sum + item.apy, 0) / opportunities.length
      : 0;
    const averageScore = opportunities.length
      ? opportunities.reduce((sum, item) => sum + item.score, 0) / opportunities.length
      : 0;
    const totalTvl = opportunities.reduce((sum, item) => sum + item.tvl, 0);

    return { top, averageApy, averageScore, totalTvl };
  }, [opportunities]);

  const historyChart = useMemo(() => {
    return history.slice(-40).map((record) => ({
      time: new Date(record.capturedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      name: record.name.length > 20 ? `${record.name.slice(0, 20)}...` : record.name,
      apy: record.apy,
      score: record.score,
    }));
  }, [history]);

  const toggleDirection = () => {
    setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12">
        <div className="flex flex-col gap-4 mb-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
              <TrendingUp className="w-8 h-8 text-green-400" />
              Yield Comparison
            </h1>
            <p className="text-muted-foreground">
              Compare APY, risk, liquidity depth, trend, and ranking scores across active yield pools.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadComparison} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 mb-8 md:grid-cols-2 xl:grid-cols-4">
          <MagicCard className="glass-card p-5" gradientColor="#1c2a22">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm text-muted-foreground">Top Opportunity</p>
              <BarChart3 className="w-4 h-4 text-green-400" />
            </div>
            <p className="text-xl font-bold truncate">{leaders.top?.name || 'No active pool'}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {leaders.top ? `${formatPct(leaders.top.apy)} APY - score ${leaders.top.score}` : 'Waiting for data'}
            </p>
          </MagicCard>
          <MagicCard className="glass-card p-5" gradientColor="#24231d">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm text-muted-foreground">Average APY</p>
              <TrendingUp className="w-4 h-4 text-yellow-400" />
            </div>
            <p className="text-2xl font-bold">{formatPct(leaders.averageApy)}</p>
            <p className="text-xs text-muted-foreground mt-1">Across {opportunities.length} opportunities</p>
          </MagicCard>
          <MagicCard className="glass-card p-5" gradientColor="#1a2530">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm text-muted-foreground">Total TVL</p>
              <ShieldAlert className="w-4 h-4 text-blue-400" />
            </div>
            <p className="text-2xl font-bold">{formatMoney(leaders.totalTvl)}</p>
            <p className="text-xs text-muted-foreground mt-1">Comparable active liquidity</p>
          </MagicCard>
          <MagicCard className="glass-card p-5" gradientColor="#2a2030">
            <div className="flex items-center justify-between mb-1">
              <p className="text-sm text-muted-foreground">History Records</p>
              <History className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-bold">{history.length}</p>
            <p className="text-xs text-muted-foreground mt-1">
              {updatedAt ? `Updated ${new Date(updatedAt).toLocaleString()}` : 'No update yet'}
            </p>
          </MagicCard>
        </div>

        <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center">
          <div className="relative w-full xl:max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search opportunity, protocol, or pair"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              className="h-10 rounded-md border border-border bg-muted px-3 text-sm outline-none"
            >
              {categories.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
            <select
              value={maxRisk}
              onChange={(event) => setMaxRisk(event.target.value as typeof maxRisk)}
              className="h-10 rounded-md border border-border bg-muted px-3 text-sm outline-none"
            >
              <option value="all">All risk</option>
              <option value="low">Low risk only</option>
              <option value="medium">Up to medium risk</option>
              <option value="high">Up to high risk</option>
            </select>
            <Input
              type="number"
              min={0}
              step={0.5}
              value={minApy}
              onChange={(event) => setMinApy(Number(event.target.value))}
              className="w-28"
              aria-label="Minimum APY"
            />
            <select
              value={sortField}
              onChange={(event) => setSortField(event.target.value as YieldSortField)}
              className="h-10 rounded-md border border-border bg-muted px-3 text-sm outline-none"
            >
              {SORT_FIELDS.map((field) => (
                <option key={field.value} value={field.value}>{field.label}</option>
              ))}
            </select>
            <Button variant="outline" size="icon" onClick={toggleDirection} aria-label="Toggle sort direction">
              <ArrowDownUp className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <MagicCard className="glass-card mb-8 overflow-hidden p-0" gradientColor="#1d2930">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/40 text-muted-foreground">
                  <th className="px-4 py-3 text-left font-medium">Rank</th>
                  <th className="px-4 py-3 text-left font-medium">Opportunity</th>
                  <th className="px-4 py-3 text-right font-medium">APY</th>
                  <th className="px-4 py-3 text-right font-medium">Risk Adj.</th>
                  <th className="px-4 py-3 text-right font-medium">Fee / Incentive</th>
                  <th className="px-4 py-3 text-right font-medium">TVL</th>
                  <th className="px-4 py-3 text-right font-medium">24h Volume</th>
                  <th className="px-4 py-3 text-right font-medium">Score</th>
                  <th className="px-4 py-3 text-center font-medium">Risk</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">Loading opportunities...</td>
                  </tr>
                )}
                {!loading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-muted-foreground">No opportunities match the current filters.</td>
                  </tr>
                )}
                {!loading && filtered.map((item) => (
                  <tr key={item.id} className="border-b border-border/20 transition-colors hover:bg-muted/10">
                    <td className="px-4 py-3 font-semibold">#{item.rank}</td>
                    <td className="max-w-sm px-4 py-3">
                      <p className="truncate font-medium" title={item.name}>{item.name}</p>
                      <p className="text-xs text-muted-foreground">{item.protocol} - {item.assetPair} - {item.category}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-green-400">{formatPct(item.apy)}</td>
                    <td className="px-4 py-3 text-right">{formatPct(item.riskAdjustedApy)}</td>
                    <td className="px-4 py-3 text-right text-xs">
                      {formatPct(item.feeApy)} / {formatPct(item.incentiveApy)}
                    </td>
                    <td className="px-4 py-3 text-right">{formatMoney(item.tvl)}</td>
                    <td className="px-4 py-3 text-right">{formatMoney(item.dailyVolume)}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-semibold">{item.score}</span>
                      <span className={`ml-2 text-xs ${item.trend >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {item.trend >= 0 ? '+' : ''}{item.trend.toFixed(2)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="outline" className={`capitalize ${riskClass(item.riskLevel)}`}>
                        {item.riskLevel}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </MagicCard>

        <MagicCard className="glass-card p-6" gradientColor="#25242e">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-semibold">Historical Yield Tracking</h2>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={historyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" />
                <YAxis yAxisId="left" stroke="hsl(var(--muted-foreground))" />
                <YAxis yAxisId="right" orientation="right" stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  formatter={(value: any, name: string) => [
                    name === 'apy' ? formatPct(Number(value)) : Number(value).toFixed(2),
                    name.toUpperCase(),
                  ]}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                  }}
                />
                <Legend />
                <Line yAxisId="left" type="monotone" dataKey="apy" stroke="hsl(var(--chart-yes))" strokeWidth={2} dot={false} name="APY" />
                <Line yAxisId="right" type="monotone" dataKey="score" stroke="hsl(var(--chart-volume))" strokeWidth={2} dot={false} name="Score" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </MagicCard>
      </div>
    </Layout>
  );
}
