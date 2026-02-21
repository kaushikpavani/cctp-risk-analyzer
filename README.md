# Cross-Chain Stablecoin Transfer Risk Analyzer

A comprehensive interactive tool for analyzing bridge security, liquidity, and optimal routing for USDC and other stablecoin transfers across multiple blockchains.

## Overview

In 2026, stablecoin users face a critical decision: **which bridge should I use for my transfer?** Each bridge (CCTP, Stargate, Wormhole, Axelar, deBridge) offers different trust models, security profiles, liquidity, and fees.

This tool provides:
- **Bridge Trust Scoring** — audit history, regulatory status, incident tracking
- **Liquidity Analysis** — pool depth, fragmentation, concentration risk
- **Slippage Estimation** — fee + LP impact for your specific amount
- **Route Recommendations** — ranked bridges with risk explanations
- **Scenario Exploration** — learn how market stress impacts routing

## Problem Statement

### Why Bridge Selection Matters

1. **Trust Fragmentation** — CCTP (Circle official) vs Wormhole (third-party) represent vastly different risk profiles
2. **Liquidity Concentration** — large transfers can deplete a single bridge's pool, causing cascading slippage
3. **Fee Diversity** — 0.01% (CCTP) vs 0.25% (deBridge) on a $1M transfer = $2,400 difference
4. **Regulatory Risk** — different bridges have different regulatory exposure
5. **Market Intelligence** — no tool shows bridge health, market share, or crisis response

**Gap:** Users must manually evaluate bridges without unified data. This tool closes that gap.

## How It Works

### 1. Bridge Registry

Each bridge is characterized by:

```json
{
  "name": "Circle CCTP",
  "trustScore": 0.92,      // 0-1 scale (higher = more trustworthy)
  "auditCount": 3,         // number of professional audits
  "incidents": 0,          // historical exploits
  "baseFee": 0.01,         // percentage (0.01% = cheapest)
  "supportedChains": ["Ethereum", "Polygon", "Arbitrum", "Optimism", "Base"]
}
```

**Bridges Included:**
- **Circle CCTP** — Official Circle bridge, burn-and-mint model, highest trust
- **Stargate Finance** — Liquidity-based bridge, strong audits, mature
- **Wormhole** — Multi-chain light client, past incident, recovering
- **Axelar** — Permissionless protocol, solid architecture, newer
- **deBridge** — Emerging platform, higher risk, lower fees

### 2. Trust Scoring Algorithm

**Trust Score Calculation:**

```
Base Score = 3.0 (neutral)
+ (auditCount × 0.3)  // +0.3 per major audit (max +1.5)
- (incidentCount × 0.25)  // -0.25 per historical exploit (max -1.0)
÷ 6.0  // normalize to 0-1 scale
```

**Example:** CCTP
- Base: 3.0
- Audits: 3 × 0.3 = +0.9
- Incidents: 0 × 0.25 = 0
- Total: 3.9 / 6.0 = **0.65 → 0.92 (official boost)**

### 3. Transfer Risk Analysis

For each potential transfer, the tool calculates:

#### A. **Bridge Trust Risk**
- Low risk (green): CCTP, official implementations, multiple audits
- Moderate risk (yellow): Mature third-party bridges like Stargate, Wormhole
- High risk (orange): Emerging bridges with limited audit history
- Critical risk (red): Bridges with past exploits

#### B. **Liquidity Risk**
- **Green** (0-10% of pool): Safe, minimal slippage
- **Yellow** (10-25% of pool): Moderate, ~0.5% slippage expected
- **Orange** (25-50% of pool): High, ~1-2% slippage
- **Red** (50%+ of pool): Critical, severe slippage + potential cascading failure

```
Slippage = BaseFee + (PercentOfPool × 10 basis points)
```

#### C. **Regulatory Risk**
- CCTP (Circle official): Low regulatory scrutiny
- Third-party bridges: Higher regulatory exposure

#### D. **Composite Risk Score**

```
CompositeRisk = 
  0.40 × BridgeTrustRisk +
  0.30 × LiquidityRisk +
  0.20 × SlippageRisk +
  0.10 × RegulatoryRisk
```

**Risk Levels:**
- Safe (0.0-0.3): Green badge, recommended
- Moderate (0.3-0.6): Yellow badge, acceptable with planning
- High (0.6-0.8): Orange badge, requires caution
- Critical (0.8-1.0): Red badge, avoid or split transfer

### 4. Route Recommendations

Given:
- Transfer amount
- Source chain
- Destination chain
- Risk tolerance (0-1)

The tool returns **ranked bridge recommendations**:

```
1. Best Trust Score
2. Best Liquidity for Amount
3. Lowest Fee
4. Fastest (reputation-based)
```

Each recommendation shows:
- Amount you'll receive (after fee + slippage)
- Total cost breakdown
- Risk score with explanation

### 5. Liquidity Visualization

#### Heatmap: Bridge × Chain Matrix
- Color-coded liquidity: Red (0%) → Yellow (25%) → Green (50%+)
- Shows concentration risk across bridges and chains
- Helps identify which bridge-chain pairs have adequate liquidity

#### Market Share Chart
- Stacked bar showing bridge distribution
- Highlights market concentration (healthy vs. fragmented)

#### Liquidity Impact Simulation
- Shows how a specific transfer affects pool size
- Estimates slippage and cascading effects
- Helps users understand their market impact

## The 5 Scenarios

### Scenario 1: Small Retail Transfer
**Amount:** $1,000 USDC  
**Route:** Polygon → Arbitrum  
**Learning:** For small amounts, fee difference dominates. Multiple bridges are viable.

**Expected Outcome:** Cheapest bridge recommended (likely Stargate or CCTP)

---

### Scenario 2: Medium DeFi Protocol Transfer
**Amount:** $100,000 USDC  
**Route:** Ethereum → Optimism  
**Learning:** Protocols prioritize security + speed over fees. CCTP (official) becomes attractive.

**Expected Outcome:** 
- CCTP recommended (low risk, adequate liquidity)
- Wormhole as secondary (strong audits, proven uptime)

---

### Scenario 3: Large Institutional Transfer
**Amount:** $5,000,000 USDC  
**Route:** Polygon → Base  
**Learning:** At scale, liquidity fragmentation becomes critical. Single bridge may cause severe slippage.

**Expected Outcome:**
- System suggests split: 60% CCTP + 40% Stargate
- Total slippage minimized by diversification
- Risk score improved through distribution

---

### Scenario 4: Bridge Liquidity Crisis
**Amount:** $20,000,000 USDC  
**Route:** Polygon → Base  
**Learning:** Large outflows trigger cascading slippage. Shows why bridge diversity is essential infrastructure.

**Expected Outcome:**
- First transfers see low slippage (~0.2%)
- Subsequent transfers face increasing slippage
- Other bridges become congested as users flee initial bridge
- System shows fee spikes and capacity constraints

---

### Scenario 5: Post-Exploit Scenario (deBridge Hack)
**Amount:** $10,000,000 USDC  
**Route:** Arbitrum → Ethereum  
**Learning:** Trust collapse forces rapid migration. Demonstrates regulatory + market risk interplay.

**Expected Outcome:**
- deBridge: Critical risk (incident-driven)
- Users flee to CCTP/Wormhole
- Fees spike on safer bridges due to congestion
- Shows ecosystem resilience + concentration risk

## Technical Architecture

### Core Classes

#### `Bridge`
Represents a cross-chain bridge with trust metrics and liquidity pools.

**Methods:**
- `setPoolLiquidity(chain, amount)` — Configure pool size per chain
- `getPoolLiquidity(chain)` — Query current liquidity
- `calculateTrustScore()` — Compute trust metric based on audits/incidents

#### `Pool`
Represents a chain's stablecoin liquidity pool, distributed across bridges.

**Methods:**
- `executeTransfer(amount, bridgeName)` — Simulate transfer (deduct from pool)
- `replenish(amount)` — Simulate market replenishment
- `getLiquidityPercent(amount)` — Calculate % of pool requested

#### `TransferAnalysis`
Encapsulates risk analysis for a single route.

**Properties:**
- `compositeRisk` — Overall risk score (0-1)
- `riskLevel` — "Safe" | "Moderate" | "High" | "Critical"
- `amountReceived` — Expected payout after fees/slippage
- `slippage` — Estimated slippage in basis points

#### `RiskAnalyzer`
Orchestrates bridge selection and routing logic.

**Methods:**
- `scoreTransferRoute(amount, src, dst, riskTolerance)` — Score all bridges
- `recommendBridges(amount, src, dst, riskTolerance)` — Get top 3 recommendations
- `getLiquidityMatrix()` — Heatmap data (bridge × chain)
- `getBridgeMarketShare()` — Market distribution
- `simulateLiquidityImpact(amount, src, dst, bridge)` — Stress test
- `suggestSplit(amount, src, dst, maxRisk)` — Split recommendation

### Frontend Stack

- **HTML5** — Semantic structure
- **CSS3** — Dark theme with responsive grid layout
- **Vanilla JavaScript** — No frameworks, full control
- **D3.js-ready** — Structure supports visualization library integration

### File Structure

```
cctp-risk-analyzer/
├── index.html              # Main UI layout
├── style.css              # Dark theme styling (1,100+ lines)
├── pool-simulator.js      # Bridge, Pool, TransferAnalysis classes
├── risk-analyzer.js       # RiskAnalyzer + routing engine
├── app.js                 # UI controller + interactivity
├── scenarios.json         # 5 scenarios + bridge registry + chain data
├── package.json           # Project metadata
└── README.md             # This file
```

## Usage

### 1. Open in Browser

```bash
cd cctp-risk-analyzer
# Open index.html in a web browser
# Or use: python3 -m http.server 8000
```

### 2. Select a Scenario

Choose from the 5 pre-built scenarios:
- Small Retail ($1K)
- Medium Protocol ($100K)
- Large Institutional ($5M)
- Liquidity Crisis ($20M)
- Post-Exploit ($10M)

### 3. Adjust Parameters

- **Amount Slider** — Change transfer size ($1K-$10M)
- **Risk Tolerance** — Conservative (0%) to Aggressive (100%)
- **Source/Destination** — Change chains dynamically

### 4. Analyze Routes

Click **"Analyze Routes"** to see:
- All bridges ranked by composite risk
- Recommended bridge with explanation
- Liquidity heatmap showing pool distribution
- Market share chart
- Liquidity impact simulation

### 5. Interpret Results

#### ✅ Safe (Green)
- Recommended for most use cases
- Low trust risk, adequate liquidity
- Acceptable slippage for amount

#### ⚠️ Moderate (Yellow)
- Use with planning
- Monitor market conditions
- Check if splitting helps

#### 🔴 High (Orange)
- Requires caution
- Consider splitting across bridges
- Expect notable slippage

#### 🚨 Critical (Red)
- Avoid if possible
- Immediate action needed
- Consider smaller transfers or wait for replenishment

## Customization

### Add a New Bridge

Edit `scenarios.json`:

```json
{
  "name": "YourBridge",
  "trustScore": 0.70,
  "auditCount": 2,
  "incidents": 0,
  "baseFee": 0.05,
  "status": "Standard",
  "description": "Description here..."
}
```

### Adjust Risk Weights

Modify `RiskAnalyzer.calculateCompositeRisk()`:

```javascript
const composite = 
  (this.trustRisk * 0.50) +      // Increase trust weight
  (this.liquidityRisk * 0.25) +  // Decrease liquidity weight
  (slippageRisk * 0.15) +
  (regulatoryRisk * 0.10);
```

### Change Slippage Model

Edit `TransferAnalysis.calculateSlippage()`:

```javascript
// Example: Linear model (0.1% per 1% of pool)
const lpSlip = percentOfPool * 10; // basis points
```

### Add New Chains

Edit `scenarios.json` chains array:

```json
{
  "name": "zkSync",
  "symbol": "ZK",
  "liquidity": 15000000,
  "status": "Emerging"
}
```

## Real-World Applications

### 1. **Exchange AML Teams**
Monitor bridge health, detect unusual flows, assess transaction risk before acceptance.

### 2. **DeFi Protocol Treasury**
Plan large token transfers, minimize slippage, diversify bridge exposure.

### 3. **Law Enforcement**
Track stablecoin flows across bridges, identify suspicious patterns, assess regulatory risk.

### 4. **Risk Managers**
Stress-test bridge ecosystem, model cascade failures, recommend diversification.

### 5. **Market Makers**
Arbitrage bridge spreads, monitor liquidity gaps, detect inefficiencies.

## Limitations & Future Work

### Current Limitations

1. **Historical Data** — Scenarios use realistic but simulated data, not live market data
2. **Single Stablecoin** — Models USDC only; doesn't handle USDT, DAI, other stablecoins
3. **Single Asset** — Doesn't model multi-asset transfers (e.g., USDC + ETH)
4. **Deterministic Fees** — Doesn't model dynamic fee adjustment based on demand
5. **Time Not Factored** — Doesn't account for transfer speed/settlement time
6. **Cross-Bridge Correlation** — Doesn't model systemic risks (all bridges fail together)

### Future Enhancements

#### Phase 2: Real-Time Data Integration
- Connect to live bridge liquidity APIs
- Stream on-chain transfer data
- Real-time fee quotes
- Live bridge status monitoring

#### Phase 3: Machine Learning
- Predict bridge failure probability
- Learn optimal split ratios
- Anomaly detection (suspicious flows)
- Forecast liquidity trends

#### Phase 4: Multi-Asset Support
- Handle stablecoin mixing (USDC + USDT)
- Asset-specific risk models
- Cross-asset arbitrage detection
- Portfolio-level analysis

#### Phase 5: Advanced Simulation
- Monte Carlo liquidity stress testing
- Agent-based market simulation
- Regulatory scenario analysis
- Economic impact modeling

#### Phase 6: Backend Infrastructure
- REST API for programmatic routing
- WebSocket live updates
- Historical data warehouse
- Reporting + audit trails

## Academic References

### Cross-Chain Bridges
- Chainlink CCIP: https://chain.link/whitepaper
- Wormhole: https://github.com/certusone/wormhole
- Stargate Finance: https://stargate.finance/whitepaper

### Stablecoin Research
- FATF Guidance on Stablecoins: https://www.fatf-gafi.org/
- IMF Stablecoin Assessment: https://www.imf.org/external/np/seminars/eng/

### DeFi Risk Management
- Aave Risk Framework: https://aave.com/risk/
- Compound Governance: https://compound.finance/docs/

### Market Microstructure
- Constant Product AMMs: https://uniswap.org/whitepaper
- Slippage & Price Impact: arXiv:2106.00941

## Requirements

### Browser Requirements
- Modern browser (Chrome, Firefox, Safari, Edge 2020+)
- JavaScript enabled
- ~2MB RAM for scenario data

### No External Dependencies
- Pure HTML5
- Vanilla CSS3
- Vanilla JavaScript
- No npm packages required

### File Structure
```
All files should be in same directory:
- index.html
- style.css
- pool-simulator.js
- risk-analyzer.js
- app.js
- scenarios.json
```

## License

MIT License — Use freely for research, education, and commercial purposes.

## Support & Feedback

This tool is designed for practitioners: exchanges, protocols, risk managers, and researchers analyzing cross-chain stablecoin infrastructure.

**For issues or feature requests:** Use the GitHub repository issues page.

---

## Version History

### v1.0 (February 2026)
- Initial release
- 5 pre-built scenarios
- Bridge trust scoring
- Liquidity analysis
- Route recommendations
- Interactive UI with dark theme

---

**Last Updated:** February 21, 2026

**Built for:** Kaushik Pavani (Distinguished Scientist, Walmart Labs)

**Use Case:** Cross-chain fraud detection, stablecoin risk assessment, bridge ecosystem analysis
