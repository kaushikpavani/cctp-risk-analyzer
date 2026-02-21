/**
 * Pool Simulator: Bridge + Chain + Liquidity Management
 * Models cross-chain stablecoin pools and transfer mechanics
 */

class Bridge {
  constructor(name, trustScore, auditCount, incidents, supportedChains, baseFee) {
    this.name = name;
    this.trustScore = trustScore; // 0-10
    this.auditCount = auditCount;
    this.incidents = incidents; // count of historical exploits
    this.supportedChains = supportedChains; // array of chain names
    this.baseFee = baseFee; // 0.01% to 0.5%
    this.liquidityPools = {}; // { chainName: liquidityAmount }
  }

  setPoolLiquidity(chain, amount) {
    if (this.supportedChains.includes(chain)) {
      this.liquidityPools[chain] = amount;
    }
  }

  getPoolLiquidity(chain) {
    return this.liquidityPools[chain] || 0;
  }

  calculateTrustScore() {
    // Base 3.0 (neutral)
    let score = 3.0;
    
    // Audits: +0.3 per audit (max +1.5)
    score += Math.min(this.auditCount * 0.3, 1.5);
    
    // Incidents: -0.25 per incident (max -1.0)
    score -= Math.min(this.incidents * 0.25, 1.0);
    
    // Normalize to 0-1 range
    return Math.max(0, Math.min(score / 6.0, 1.0));
  }
}

class Pool {
  constructor(chain, baseAmount) {
    this.chain = chain;
    this.liquidityAmount = baseAmount;
    this.gatewayReserves = {}; // { bridgeName: amount }
    this.transferHistory = [];
  }

  addBridgeReserve(bridgeName, amount) {
    this.gatewayReserves[bridgeName] = amount;
  }

  executeTransfer(amount, bridgeName) {
    // Deduct from pool and gateway
    if (this.liquidityAmount >= amount && (this.gatewayReserves[bridgeName] || 0) >= amount) {
      this.liquidityAmount -= amount;
      this.gatewayReserves[bridgeName] = (this.gatewayReserves[bridgeName] || 0) - amount;
      this.transferHistory.push({
        amount,
        bridge: bridgeName,
        timestamp: Date.now(),
        liquidityAfter: this.liquidityAmount
      });
      return true;
    }
    return false;
  }

  replenish(amount) {
    // Simulate bridge replenishment (market forces)
    this.liquidityAmount += amount;
  }

  getLiquidityPercent(amount) {
    return (amount / Math.max(this.liquidityAmount, amount)) * 100;
  }

  getAverageTransferSize() {
    if (this.transferHistory.length === 0) return 0;
    const total = this.transferHistory.reduce((sum, t) => sum + t.amount, 0);
    return total / this.transferHistory.length;
  }
}

class TransferAnalysis {
  constructor(amount, srcChain, dstChain, bridgeName, bridge, slippage, fee, trustRisk) {
    this.amount = amount;
    this.srcChain = srcChain;
    this.dstChain = dstChain;
    this.bridgeName = bridgeName;
    this.bridge = bridge;
    this.slippage = slippage; // in basis points
    this.fee = fee; // in basis points
    this.trustRisk = trustRisk; // 0-1
    this.liquidityRisk = this.calculateLiquidityRisk();
    this.compositeRisk = this.calculateCompositeRisk();
    this.amountReceived = this.calculateAmountReceived();
    this.riskLevel = this.getRiskLevel();
  }

  calculateLiquidityRisk() {
    // Assume typical pool size for analysis
    const poolSize = 50000000; // $50M baseline
    const percentOfPool = (this.amount / poolSize) * 100;
    
    if (percentOfPool <= 10) return 0.1; // Low
    if (percentOfPool <= 25) return 0.4; // Moderate
    if (percentOfPool <= 50) return 0.7; // High
    return 0.95; // Critical
  }

  calculateSlippage() {
    // Slippage = baseFee + LP slip based on % of pool
    const baseFee = this.fee; // in basis points
    const poolSize = 50000000;
    const percentOfPool = (this.amount / poolSize);
    
    // LP slip: ~10 basis points per 1% of pool
    const lpSlip = percentOfPool * 1000; // convert to basis points
    
    return baseFee + lpSlip;
  }

  calculateCompositeRisk() {
    // Weights: 40% bridge trust + 30% liquidity + 20% slippage + 10% regulatory
    const trustWeight = 0.40;
    const liquidityWeight = 0.30;
    const slippageWeight = 0.20;
    const regulatoryWeight = 0.10;

    // Slippage risk: normalize from basis points (0-100 bps = 0-1 risk)
    const slippageRisk = Math.min(this.slippage / 100, 1.0);
    
    // Regulatory risk: CCTP (Circle official) = 0.1, others = 0.3
    const regulatoryRisk = this.bridgeName === "Circle CCTP" ? 0.1 : 0.3;

    const composite = 
      (this.trustRisk * trustWeight) +
      (this.liquidityRisk * liquidityWeight) +
      (slippageRisk * slippageWeight) +
      (regulatoryRisk * regulatoryWeight);

    return Math.min(composite, 1.0);
  }

  calculateAmountReceived() {
    // Amount after fee and slippage
    const feeBps = this.fee;
    const slippageBps = this.slippage;
    const totalBps = feeBps + slippageBps;
    
    const deduction = (this.amount * totalBps) / 10000;
    return this.amount - deduction;
  }

  getRiskLevel() {
    const risk = this.compositeRisk;
    if (risk < 0.3) return "Safe";
    if (risk < 0.6) return "Moderate";
    if (risk < 0.8) return "High";
    return "Critical";
  }

  getExplanation() {
    const parts = [];
    
    if (this.trustRisk > 0.6) {
      parts.push("Bridge has limited audit history or historical incidents");
    }
    
    if (this.liquidityRisk > 0.6) {
      parts.push(`Transfer represents ${((this.amount / 50000000) * 100).toFixed(1)}% of pool - high slippage risk`);
    }
    
    if (this.slippage > 50) {
      parts.push(`High slippage expected (${(this.slippage / 100).toFixed(2)}%)`);
    }
    
    if (this.bridgeName !== "Circle CCTP") {
      parts.push("Using non-official bridge - higher regulatory scrutiny");
    }
    
    return parts.length > 0 ? parts.join(" | ") : "Standard transfer profile";
  }
}

// Export classes
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { Bridge, Pool, TransferAnalysis };
}
