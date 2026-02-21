/**
 * CCTP Risk Analyzer - Main Application Logic
 * Handles UI state, scenario loading, and interactive analysis
 */

class CCTPAnalyzerApp {
  constructor() {
    this.bridges = {};
    this.pools = {};
    this.analyzer = null;
    this.currentScenario = null;
    this.scenarioData = null;
    this.selectedRoute = null;
    
    this.init();
  }

  async init() {
    // Load scenario data
    await this.loadScenarios();
    
    // Initialize first scenario
    this.selectScenario('retail_small');
    
    // Setup event listeners
    this.setupEventListeners();
  }

  async loadScenarios() {
    try {
      const response = await fetch('scenarios.json');
      this.scenarioData = await response.json();
    } catch (error) {
      console.error('Error loading scenarios:', error);
      this.showError('Failed to load scenario data');
    }
  }

  initializeBridgesAndPools() {
    this.bridges = {};
    this.pools = {};

    // Create bridges from scenario data
    for (const bridgeData of this.scenarioData.bridges) {
      const bridge = new Bridge(
        bridgeData.name,
        bridgeData.trustScore * 10, // convert to 0-10 scale
        bridgeData.auditCount,
        bridgeData.incidents,
        [], // will add chains dynamically
        bridgeData.baseFee / 100 // convert to decimal
      );
      this.bridges[bridgeData.name] = bridge;
    }

    // Create pools and set up bridge liquidity
    const bridgeNames = Object.keys(this.bridges);
    for (const chainData of this.scenarioData.chains) {
      const pool = new Pool(chainData.name, chainData.liquidity);
      
      // Distribute bridge liquidity across chains
      for (const bridgeName of bridgeNames) {
        const bridgeLiquidity = chainData.liquidity * (0.15 + Math.random() * 0.25); // 15-40% per bridge
        this.bridges[bridgeName].setPoolLiquidity(chainData.name, bridgeLiquidity);
        pool.addBridgeReserve(bridgeName, bridgeLiquidity);
      }
      
      this.pools[chainData.name] = pool;
    }

    // Add supported chains to each bridge
    for (const bridge of Object.values(this.bridges)) {
      bridge.supportedChains = this.scenarioData.chains.map(c => c.name);
    }

    // Create analyzer
    this.analyzer = new RiskAnalyzer(this.bridges, this.pools);
  }

  selectScenario(scenarioId) {
    const scenario = this.scenarioData.scenarios.find(s => s.id === scenarioId);
    if (!scenario) {
      console.error('Scenario not found:', scenarioId);
      return;
    }

    this.currentScenario = scenario;
    this.initializeBridgesAndPools();
    this.updateUI();
  }

  updateUI() {
    this.updateScenarioPanel();
    this.updateTransferForm();
    this.updateLiquidityHeatmap();
    this.updateBridgeMetrics();
    this.updateRouteRecommendations();
    this.updateMarketShare();
    this.updateLiquidityImpact();
  }

  updateScenarioPanel() {
    const panel = document.getElementById('scenario-details');
    if (!panel || !this.currentScenario) return;

    panel.innerHTML = `
      <div class="scenario-card">
        <h3>${this.currentScenario.name}</h3>
        <p class="scenario-desc">${this.currentScenario.description}</p>
        <div class="scenario-metrics">
          <div class="metric-row">
            <span>Amount:</span>
            <strong>$${this.formatNumber(this.currentScenario.amount)}</strong>
          </div>
          <div class="metric-row">
            <span>Route:</span>
            <strong>${this.currentScenario.sourceChain} → ${this.currentScenario.destinationChain}</strong>
          </div>
          <div class="metric-row">
            <span>Risk Tolerance:</span>
            <strong>${(this.currentScenario.riskTolerance * 100).toFixed(0)}%</strong>
          </div>
          <div class="metric-row">
            <span>Insight:</span>
            <strong>${this.currentScenario.insight}</strong>
          </div>
        </div>
      </div>
    `;
  }

  updateTransferForm() {
    const form = document.getElementById('transfer-form');
    if (!form) return;

    const chains = this.scenarioData.chains.map(c => c.name);
    const chainOptions = chains.map(c => 
      `<option value="${c}" ${c === this.currentScenario.sourceChain ? 'selected' : ''}>${c}</option>`
    ).join('');

    const dstOptions = chains.map(c => 
      `<option value="${c}" ${c === this.currentScenario.destinationChain ? 'selected' : ''}>${c}</option>`
    ).join('');

    form.innerHTML = `
      <div class="form-group">
        <label>Amount (USDC)</label>
        <div class="amount-input-group">
          <input type="range" id="amount-slider" min="1000" max="10000000" step="100000" 
                 value="${this.currentScenario.amount}" class="slider">
          <input type="number" id="amount-input" value="${this.currentScenario.amount}" class="input-field">
        </div>
        <div class="amount-display">$${this.formatNumber(this.currentScenario.amount)}</div>
      </div>
      
      <div class="form-group">
        <label>Source Chain</label>
        <select id="source-chain" class="select-field">${chainOptions}</select>
      </div>
      
      <div class="form-group">
        <label>Destination Chain</label>
        <select id="dest-chain" class="select-field">${dstOptions}</select>
      </div>
      
      <div class="form-group">
        <label>Risk Tolerance (${(this.currentScenario.riskTolerance * 100).toFixed(0)}%)</label>
        <input type="range" id="risk-slider" min="0" max="1" step="0.05" 
               value="${this.currentScenario.riskTolerance}" class="slider">
        <div class="risk-labels">
          <span>Conservative</span>
          <span>Balanced</span>
          <span>Aggressive</span>
        </div>
      </div>
      
      <button id="analyze-btn" class="button-primary">Analyze Routes</button>
    `;

    // Add event listeners
    document.getElementById('amount-slider').addEventListener('change', (e) => {
      this.currentScenario.amount = parseInt(e.target.value);
      document.getElementById('amount-input').value = this.currentScenario.amount;
      document.querySelector('.amount-display').textContent = 
        `$${this.formatNumber(this.currentScenario.amount)}`;
      this.updateUI();
    });

    document.getElementById('amount-input').addEventListener('change', (e) => {
      this.currentScenario.amount = parseInt(e.target.value) || this.currentScenario.amount;
      document.getElementById('amount-slider').value = this.currentScenario.amount;
      document.querySelector('.amount-display').textContent = 
        `$${this.formatNumber(this.currentScenario.amount)}`;
      this.updateUI();
    });

    document.getElementById('risk-slider').addEventListener('change', (e) => {
      this.currentScenario.riskTolerance = parseFloat(e.target.value);
      this.updateUI();
    });

    document.getElementById('analyze-btn').addEventListener('click', () => {
      this.currentScenario.sourceChain = document.getElementById('source-chain').value;
      this.currentScenario.destinationChain = document.getElementById('dest-chain').value;
      this.updateUI();
    });
  }

  updateLiquidityHeatmap() {
    const heatmap = document.getElementById('liquidity-heatmap');
    if (!heatmap || !this.analyzer) return;

    const matrix = this.analyzer.getLiquidityMatrix();
    const chains = Object.keys(matrix);
    const bridges = Object.keys(this.bridges);

    let html = '<table class="heatmap-table"><tr><th>Chain / Bridge</th>';
    
    for (const bridge of bridges) {
      html += `<th>${bridge}</th>`;
    }
    html += '</tr>';

    for (const chain of chains) {
      html += `<tr><td class="chain-label">${chain}</td>`;
      
      for (const bridge of bridges) {
        const data = matrix[chain][bridge];
        const percent = data.percent;
        const color = this.getLiquidityColor(percent);
        const statusClass = data.healthStatus.toLowerCase().replace(' ', '-');
        
        html += `<td class="heatmap-cell ${statusClass}" style="background: ${color}" 
                title="${data.healthStatus}: $${this.formatNumber(data.amount)} (${percent.toFixed(1)}%)">
                ${percent.toFixed(0)}%</td>`;
      }
      html += '</tr>';
    }
    html += '</table>';

    heatmap.innerHTML = html;
  }

  updateBridgeMetrics() {
    const metrics = document.getElementById('bridge-metrics');
    if (!metrics || !this.analyzer) return;

    const bridgeData = this.analyzer.getBridgeMetrics();
    let html = '<div class="metrics-grid">';

    for (const [name, data] of Object.entries(bridgeData)) {
      const trustColor = this.getTrustColor(parseFloat(data.trustScore));
      html += `
        <div class="bridge-card">
          <h4>${name}</h4>
          <div class="trust-score" style="color: ${trustColor}">
            Trust: ${(parseFloat(data.trustScore) * 100).toFixed(0)}%
          </div>
          <div class="bridge-details">
            <div>Fee: ${data.baseFee}</div>
            <div>Audits: ${data.auditCount}</div>
            <div>Incidents: ${data.incidentCount}</div>
            <div>Status: <span class="badge badge-${data.status.toLowerCase()}">${data.status}</span></div>
            <div>Liquidity: $${this.formatNumber(parseFloat(data.totalLiquidity))}</div>
          </div>
        </div>
      `;
    }
    html += '</div>';

    metrics.innerHTML = html;
  }

  updateRouteRecommendations() {
    const routes = document.getElementById('route-recommendations');
    if (!routes || !this.analyzer) return;

    const recommendations = this.analyzer.recommendBridges(
      this.currentScenario.amount,
      this.currentScenario.sourceChain,
      this.currentScenario.destinationChain,
      this.currentScenario.riskTolerance
    );

    let html = '<div class="routes-list">';
    
    if (recommendations.warning) {
      html += `<div class="warning-banner">${recommendations.warning}</div>`;
    }

    for (let i = 0; i < recommendations.recommended.length; i++) {
      const route = recommendations.recommended[i];
      const riskColor = this.getRiskColor(route.riskLevel);
      
      html += `
        <div class="route-card">
          <div class="route-header">
            <h5>${i + 1}. ${route.bridgeName}</h5>
            <span class="risk-badge" style="background: ${riskColor}">${route.riskLevel}</span>
          </div>
          <div class="route-details">
            <div class="detail-row">
              <span>Amount Received:</span>
              <strong>$${this.formatNumber(route.amountReceived.toFixed(2))}</strong>
            </div>
            <div class="detail-row">
              <span>Fee + Slippage:</span>
              <strong>${(route.slippage / 100).toFixed(3)}%</strong>
            </div>
            <div class="detail-row">
              <span>Total Cost:</span>
              <strong>$${this.formatNumber((route.amount - route.amountReceived).toFixed(2))}</strong>
            </div>
            <div class="detail-row">
              <span>Risk Score:</span>
              <strong>${(route.compositeRisk * 100).toFixed(1)}%</strong>
            </div>
            <div class="explanation">${route.getExplanation()}</div>
          </div>
        </div>
      `;
    }
    html += '</div>';

    routes.innerHTML = html;
  }

  updateMarketShare() {
    const share = document.getElementById('market-share');
    if (!share || !this.analyzer) return;

    const marketShare = this.analyzer.getBridgeMarketShare();
    let html = '<div class="market-share-chart">';

    // Sort by share descending
    const sorted = Object.entries(marketShare).sort((a, b) => b[1] - a[1]);

    for (const [bridge, percent] of sorted) {
      const width = percent;
      html += `
        <div class="market-share-row">
          <div class="bridge-label">${bridge}</div>
          <div class="share-bar-container">
            <div class="share-bar" style="width: ${width}%">
              ${percent > 5 ? percent.toFixed(1) + '%' : ''}
            </div>
          </div>
        </div>
      `;
    }

    html += '</div>';
    share.innerHTML = html;
  }

  updateLiquidityImpact() {
    const impact = document.getElementById('liquidity-impact');
    if (!impact || !this.analyzer) return;

    const sim = this.analyzer.simulateLiquidityImpact(
      this.currentScenario.amount,
      this.currentScenario.sourceChain,
      this.currentScenario.destinationChain,
      'Circle CCTP'
    );

    if (sim.error) {
      impact.innerHTML = `<div class="error">${sim.error}</div>`;
      return;
    }

    const html = `
      <div class="impact-panel">
        <h4>Liquidity Impact (Circle CCTP)</h4>
        <div class="impact-metrics">
          <div class="impact-row">
            <span>Pool before:</span>
            <strong>$${this.formatNumber(sim.chainBefore)}</strong>
          </div>
          <div class="impact-row">
            <span>Pool after:</span>
            <strong>$${this.formatNumber(sim.chainAfter)}</strong>
          </div>
          <div class="impact-row">
            <span>% of pool:</span>
            <strong>${sim.percentOfPool}%</strong>
          </div>
          <div class="impact-row">
            <span>Slippage:</span>
            <strong>${(parseFloat(sim.slippageBps) / 100).toFixed(3)}%</strong>
          </div>
          <div class="impact-row">
            <span>Amount received:</span>
            <strong>$${this.formatNumber(sim.amountReceived)}</strong>
          </div>
        </div>
      </div>
    `;

    impact.innerHTML = html;
  }

  setupEventListeners() {
    const scenarioSelector = document.getElementById('scenario-selector');
    if (scenarioSelector) {
      scenarioSelector.addEventListener('change', (e) => {
        this.selectScenario(e.target.value);
      });
    }
  }

  // Utility methods
  formatNumber(num) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  }

  getLiquidityColor(percent) {
    if (percent === 0) return '#374151';
    if (percent < 10) return '#ef4444';
    if (percent < 25) return '#f97316';
    if (percent < 50) return '#eab308';
    return '#22c55e';
  }

  getTrustColor(score) {
    if (score > 0.8) return '#22c55e';
    if (score > 0.6) return '#eab308';
    if (score > 0.4) return '#f97316';
    return '#ef4444';
  }

  getRiskColor(riskLevel) {
    switch (riskLevel) {
      case 'Safe':
        return '#22c55e';
      case 'Moderate':
        return '#eab308';
      case 'High':
        return '#f97316';
      case 'Critical':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  }

  showError(message) {
    console.error(message);
    // Could show toast notification here
  }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.app = new CCTPAnalyzerApp();
  });
} else {
  window.app = new CCTPAnalyzerApp();
}
