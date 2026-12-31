/**
 * Section -Wise P Vs A (Planned vs Actual) Chart Component
 * Fully dynamic renderer with auto-scaling Y-axis, grouped bars, data values, and linear trend.
 * Adapts automatically to any categories, planned, and actual values from real-time APIs.
 */

export function renderSectionWisePAChart(containerId, data = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const categories = data.categories || [];
  const planned = data.planned || [];
  const actual = data.actual || [];

  if (categories.length === 0) {
    container.innerHTML = `<div class="chart-empty-state">No section data available</div>`;
    return;
  }

  const svgWidth = 460;
  const svgHeight = 220;
  const padding = { top: 25, right: 25, bottom: 65, left: 45 };

  const chartWidth = svgWidth - padding.left - padding.right;
  const chartHeight = svgHeight - padding.top - padding.bottom;

  // Dynamically calculate maxY and nice ticks based on incoming data
  const maxDataVal = Math.max(...planned, ...actual, 10);
  
  // Calculate a round, comfortable scale ceiling
  let step = 50;
  if (maxDataVal > 500) step = 200;
  else if (maxDataVal > 250) step = 100;
  else if (maxDataVal > 100) step = 50;
  else if (maxDataVal > 40) step = 25;
  else step = 10;

  const maxY = Math.ceil(maxDataVal / step) * step;
  
  // Generate Y-axis grid ticks (e.g. 0, mid, max)
  const yTicks = [0, Math.round(maxY / 2), maxY];

  const getY = (val) => padding.top + chartHeight - ((val || 0) / maxY) * chartHeight;

  // Render dynamic grid lines
  let yGridHtml = '';
  yTicks.forEach(tick => {
    const yPos = getY(tick);
    yGridHtml += `
      <line x1="${padding.left}" y1="${yPos}" x2="${svgWidth - padding.right}" y2="${yPos}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="${tick === 0 ? 'none' : '3,3'}" />
      <text x="${padding.left - 8}" y="${yPos + 4}" fill="#64748b" font-size="11.5" font-weight="600" text-anchor="end">${tick}</text>
    `;
  });

  const numCats = categories.length;
  const catWidth = chartWidth / numCats;
  const barWidth = Math.min(28, Math.max(12, Math.floor(catWidth * 0.28)));

  let barsHtml = '';
  const actualPoints = [];

  categories.forEach((cat, i) => {
    const catCenter = padding.left + i * catWidth + catWidth / 2;
    const pVal = planned[i] ?? 0;
    const aVal = actual[i] ?? 0;

    const pX = catCenter - barWidth - 1;
    const pY = getY(pVal);
    const pHeight = Math.max(0, getY(0) - pY);

    const aX = catCenter + 1;
    const aY = getY(aVal);
    const aHeight = Math.max(0, getY(0) - aY);

    // Actual point center for trend line
    actualPoints.push({ x: aX + barWidth / 2, y: aY, val: aVal });

    // Format multiline category label if needed
    const catLines = String(cat).split('\n');
    let catTextHtml = '';
    if (catLines.length === 1) {
      catTextHtml = `<text x="${catCenter}" y="${padding.top + chartHeight + 20}" fill="#333" font-size="11" text-anchor="middle">${cat}</text>`;
    } else {
      catTextHtml = `
        <text x="${catCenter}" y="${padding.top + chartHeight + 16}" fill="#333" font-size="11" text-anchor="middle">${catLines[0]}</text>
        <text x="${catCenter}" y="${padding.top + chartHeight + 29}" fill="#333" font-size="11" text-anchor="middle">${catLines[1]}</text>
      `;
    }

    const pLabelInside = pHeight >= 22;
    const pLabelY = pLabelInside ? pY + 15 : pY - 5;
    const pLabelFill = pLabelInside ? '#ffffff' : '#333333';

    barsHtml += `
      <!-- Planned Bar (Orange) -->
      <rect x="${pX}" y="${pY}" width="${barWidth}" height="${pHeight}" fill="#ea580c" rx="3" />
      <text x="${pX + barWidth / 2}" y="${pLabelY}" fill="${pLabelFill}" font-size="10.5" font-weight="bold" text-anchor="middle">${pVal}</text>

      <!-- Actual Bar (Green) -->
      <rect x="${aX}" y="${aY}" width="${barWidth}" height="${aHeight}" fill="#16a34a" rx="3" />
      <text x="${aX + barWidth / 2}" y="${aY - 5}" fill="#0f172a" font-size="10.5" font-weight="bold" text-anchor="middle">${aVal}</text>

      <!-- Category Label -->
      ${catTextHtml}
    `;
  });

  // Calculate Linear Trend Line for Actual Manpower if at least 2 points exist
  let trendLineHtml = '';
  const n = actualPoints.length;
  if (n >= 2) {
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += actualPoints[i].val;
      sumXY += i * actualPoints[i].val;
      sumXX += i * i;
    }
    const denom = (n * sumXX - sumX * sumX) || 1;
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    const trendYStartVal = intercept;
    const trendYEndVal = slope * (n - 1) + intercept;
    const trendX1 = actualPoints[0].x - 12;
    const trendY1 = getY(trendYStartVal);
    const trendX2 = actualPoints[n - 1].x + 12;
    const trendY2 = getY(trendYEndVal);

    trendLineHtml = `
      <line x1="${trendX1}" y1="${trendY1}" x2="${trendX2}" y2="${trendY2}" 
            stroke="#42a5f5" stroke-width="1.8" stroke-dasharray="3,3" />
    `;
  }

  container.innerHTML = `
    <div class="pa-chart-container">
      <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="pa-svg" preserveAspectRatio="xMidYMid meet">
        ${yGridHtml}
        ${barsHtml}
        ${trendLineHtml}
      </svg>
      
      <!-- Dynamic Legend -->
      <div class="pa-legend">
        <div class="pa-legend-item">
          <span class="pa-legend-box" style="background-color: #d9652a;"></span>
          <span>Planned Manpower</span>
        </div>
        <div class="pa-legend-item">
          <span class="pa-legend-box" style="background-color: #439e38;"></span>
          <span>Actual Manpower</span>
        </div>
        <div class="pa-legend-item">
          <span class="pa-legend-dotted">·······</span>
          <span>Linear (Actual Manpower)</span>
        </div>
      </div>
    </div>
  `;
}
