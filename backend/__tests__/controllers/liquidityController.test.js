const mockLean = jest.fn();
const mockMarket = {
  find: jest.fn(() => ({
    sort: jest.fn(() => ({
      skip: jest.fn(() => ({
        limit: jest.fn(() => ({ lean: mockLean })),
      })),
    })),
  })),
  countDocuments: jest.fn(),
};
const mockTrade = {
  aggregate: jest.fn(),
  find: jest.fn(),
};

jest.mock('../../src/models', () => ({
  Market: mockMarket,
  Trade: mockTrade,
}));

jest.mock('../../src/config/logger', () => ({
  error: jest.fn(),
}));

const LiquidityController = require('../../src/controllers/liquidityController');

describe('LiquidityController yield metrics', () => {
  let req;
  let res;

  beforeEach(() => {
    jest.clearAllMocks();
    req = { query: {} };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockMarket.countDocuments.mockResolvedValue(1);
    mockLean.mockResolvedValue([
      {
        marketId: 'market-1',
        question: 'Will BTC close above $100k?',
        category: 'crypto',
        status: 'active',
        initialLiquidity: 10000,
        totalVolume: 50000,
        yesPrice: 0.6,
        noPrice: 0.4,
      },
    ]);
    mockTrade.aggregate.mockResolvedValue([
      { _id: 'market-1', volume: 2000 },
    ]);
  });

  it('includes current APY and 24-hour volume in pool comparisons', async () => {
    await LiquidityController.getPools(req, res);

    const payload = res.json.mock.calls[0][0];
    expect(payload.success).toBe(true);
    expect(payload.data.pools[0].apy).toEqual({
      estimatedAPY: 26.9,
      feeAPY: 21.9,
      tradingAPY: 5,
      daily24hVolume: 2000,
    });
    expect(mockTrade.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({
        $match: expect.objectContaining({
          marketId: { $in: ['market-1'] },
          status: 'confirmed',
        }),
      }),
    ]));
  });

  it('still returns the base incentive APY when a pool has no recent trades', async () => {
    mockTrade.aggregate.mockResolvedValue([]);

    await LiquidityController.getPools(req, res);

    const pool = res.json.mock.calls[0][0].data.pools[0];
    expect(pool.apy).toMatchObject({
      estimatedAPY: 5,
      feeAPY: 0,
      tradingAPY: 5,
      daily24hVolume: 0,
    });
  });
});
