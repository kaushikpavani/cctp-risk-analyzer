/**
 * Risk Analyzer: Bridge Selection & Routing Engine
 * Analyzes cross-chain transfer risk and recommends optimal routes
 */

class RiskAnalyzer {
  constructor(bridges, pools) {
    this.bridges = bridges; // { name: Bridge }
    this.pools = pools; // { chainName: Pool }
  }

  /**
   * Score a single transfer across all bridges
   * Returns array of TransferAnalysis sorted by composite risk
   */
  scoreTransferRoute(amount, srcChain, dstChain, riskTolerance = 0.5) {
    const routes = [];

    for (const [bridgeName, bridge] of Object.entries(this.bridges)) {
      // Check if bridge supports both chains
      if (!bridge.supportedChains.includes(srcChain) || 
          !bridge.supportedChains.includes(dstChain)) {
        continue;
      }

      // Get pool liquidity for source chain
      const srcPool = this.pools[srcChain];
      if (!srcPool || srcPool.liquidityAmount < amount) {
        continue; // Not enough liquidity
      }

      // Calculate transfer metrics
      const trustRisk = 1.0 - bridge.calculateTrustScore();
      const baseFee = bridge.baseFee * 100; // convert to basis points
      
      const analysis = new TransferAnalysis(
        amount,
        srcChain,
        dstChain,
        bridgeName,
        bridge,
        0, // slippage will be calculated in constructor
        baseFee,
        trustRisk
      );

      // Override slippage with proper calculation
      const poolSize = srcPool.liquidityAmount;
      const percentOfPool = (amount / poolSize) * 100;
      const lpSlip = (percentOfPool / 100) * 1000; // basis points
      analysis.slippage = baseFee + lpSlip;
      analysis.compositeRisk = analysis.calculateCompositeRisk();
      analysis.amountReceived = analysis.calculateAmountReceived();
      analysis.riskLevel = analysis.getRiskLevel();

      routes.push(analysis);
    }

    // Sort by composite risk
    routes.sort((a, b) => a.compositeRisk - b.compositeRisk);
    
    return routes;
  }

  /**
   * Recommend bridges for a transfer given risk tolerance
   * Returns ranked recommendations
   */
  recommendBridges(amount, srcChain, dstChain, riskTolerance = 0.5) {
    const allRoutes = this.scoreTransferRoute(amount, srcChain, dstChain, riskTolerance);
    
    // Filter by risk tolerance
    const acceptable = allRoutes.filter(route => route.compositeRisk <= riskTolerance);
    
    // If none acceptable, return top 3 anyway
    if (acceptable.length === 0) {
      return {
        recommended: allRoutes.slice(0, 3),
        warning: `No bridges meet risk tolerance ${riskTolerance.toFixed(2)}. Showing best alternatives.`
      };
    }

    return {
      recommended: acceptable.slice(0, 3),
      warning: null
    };
  }

  /**
   * Analyze liquidity distribution across bridges
   * Returns matrix of available liquidity
   */
  getLiquidityMatrix() {
    const chains = Object.keys(this.pools);
    const bridges = Object.keys(this.bridges);
    const matrix = {};

    for (const chain of chains) {
      matrix[chain] = {};
      for (const bridgeName of bridges) {
        const bridge = this.bridges[bridgeName];
        const poolLiquidity = bridge.liquidityPools[chain] || 0;
        const totalPoolLiquidity = this.pools[chain].liquidityAmount;
        matrix[chain][bridgeName] = {
          amount: poolLiquidity,
          percent: totalPoolLiquidity > 0 ? (poolLiquidity / totalPoolLiquidity * 100) : 0,
          healthStatus: this.getLiquidityHealth(poolLiquidity, totalPoolLiquidity)
        };
      }
    }

    return matrix;
  }

  getLiquidityHealth(bridgeLiquidity, totalLiquidity) {
    const percent = totalLiquidity > 0 ? (bridgeLiquidity / totalLiquidity * 100) : 0;
    
    if (percent === 0) return "Empty";
    if (percent < 10) return "Low";
    if (percent < 25) return "Adequate";
    if (percent < 50) return "Healthy";
    return "Abundant";
  }

  /**
   * Get overall bridge market share
   */
  getBridgeMarketShare() {
    const shares = {};
    const chains = Object.keys(this.pools);
    
    let totalLiquidity = 0;
    for (const bridge of Object.values(this.bridges)) {
      let bridgeTotalLiquidity = 0;
      for (const chain of chains) {
        bridgeTotalLiquidity += bridge.liquidityPools[chain] || 0;
      }
      shares[bridge.name] = bridgeTotalLiquidity;
      totalLiquidity += bridgeTotalLiquidity;
    }

    // Convert to percentages
    for (const name in shares) {
      shares[name] = totalLiquidity > 0 ? (shares[name] / totalLiquidity * 100) : 0;
    }

    return shares;
  }

  /**
   * Simulate a large transfer and its impact on liquidity
   */
  simulateLiquidityImpact(amount, srcChain, dstChain, bridgeName) {
    const bridge = this.bridges[bridgeName];
    const srcPool = this.pools[srcChain];
    const dstPool = this.pools[dstChain];

    if (!srcPool || !bridge.liquidityPools[srcChain]) {
      return { error: "Invalid configuration" };
    }

    const srcLiquidityBefore = srcPool.liquidityAmount;
    const srcBridgeLiquidityBefore = bridge.liquidityPools[srcChain];

    // Calculate impact
    const percentOfPool = (amount / srcLiquidityBefore) * 100;
    const priceImpact = Math.pow(1.0001, percentOfPool) - 1.0; // 0.01% per 1%

    const slippage = bridge.baseFee + (percentOfPool * 10); // basis points
    const amountAfterSlippage = amount * (1 - slippage / 10000);

    const liquidityAfter = srcLiquidityBefore - amount;
    const bridgeLiquidityAfter = srcBridgeLiquidityBefore - amount;

    return {
      chainBefore: srcLiquidityBefore,
      chainAfter: liquidityAfter,
      bridgeBefore: srcBridgeLiquidityBefore,
      bridgeAfter: bridgeLiquidityAfter,
      percentOfPool: percentOfPool.toFixed(2),
      priceImpact: (priceImpact * 100).toFixed(3),
      slippageBps: slippage.toFixed(2),
      amountReceived: amountAfterSlippage.toFixed(2),
      liquidityDepleted: (srcLiquidityBefore - liquidityAfter).toFixed(2)
    };
  }

  /**
   * Suggest splitting a large transfer across multiple bridges
   */
  suggestSplit(amount, srcChain, dstChain, maxRisk = 0.5) {
    const routes = this.scoreTransferRoute(amount, srcChain, dstChain);
    const acceptable = routes.filter(r => r.compositeRisk <= maxRisk);

    if (acceptable.length === 0) {
      return { error: "No bridges within risk tolerance" };
    }

    if (acceptable.length === 1) {
      return {
        suggested: [{ bridge: acceptable[0].bridgeName, amount: amount }],
        reason: "Single bridge sufficient with acceptable risk"
      };
    }

    // Split across top 2-3 bridges by trust score
    const topBridges = acceptable.slice(0, Math.min(3, acceptable.length));
    const splitAmount = amount / topBridges.length;

    const splits = topBridges.map(analysis => ({
      bridge: analysis.bridgeName,
      amount: splitAmount,
      risk: analysis.compositeRisk.toFixed(3),
      received: analysis.amountReceived * (splitAmount / analysis.amount)
    }));

    return {
      suggested: splits,
      reason: `Split across ${topBridges.length} bridges to reduce concentration risk`
    };
  }

  /**
   * Get bridge trust metrics
   */
  getBridgeMetrics() {
    const metrics = {};
    
    for (const [name, bridge] of Object.entries(this.bridges)) {
      const trustScore = bridge.calculateTrustScore();
      const totalLiquidity = Object.values(bridge.liquidityPools).reduce((a, b) => a + b, 0);
      
      metrics[name] = {
        trustScore: trustScore.toFixed(3),
        trustRisk: (1 - trustScore).toFixed(3),
        auditCount: bridge.auditCount,
        incidentCount: bridge.incidents,
        baseFee: bridge.baseFee.toFixed(3) + "%",
        supportedChains: bridge.supportedChains.length,
        totalLiquidity: totalLiquidity.toFixed(2),
        status: this.getBridgeStatus(bridge)
      };
    }

    return metrics;
  }

  getBridgeStatus(bridge) {
    const trustScore = bridge.calculateTrustScore();
    
    if (bridge.incidents > 2) return "Caution";
    if (trustScore > 0.7) return "Verified";
    if (trustScore > 0.5) return "Standard";
    return "Emerging";
  }
}

// Export class
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RiskAnalyzer;
}
