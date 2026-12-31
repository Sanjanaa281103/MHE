/**
 * Employee Type Distribution Horizontal Bar Chart Component
 * Fully dynamic renderer with auto-scaling X-axis, categories, and values.
 * Adapts automatically to any categories and headcount counts from real-time APIs.
 */

export function renderEmpTypeChart(containerId, data = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const categories = data.categories || [];
  const counts = data.counts || [];
  const barColor = data.color || '#00a651';
  const legendLabel = data.legendLabel || 'Attendance Count';

  if (categories.length === 0 || counts.length === 0) {
    container.innerHTML = `<div class="chart-empty-state">No employee type data available</div>`;
    return;
  }

  const svgWidth = 460;
  const svgHeight = 220;
  const padding = { top: 20, right: 35, bottom: 45, left: 55 };

  const chartWidth = svgWidth - padding.left - padding.right;
  const chartHeight = svgHeight - padding.top - padding.bottom;

  // Calculate dynamic X scale and ticks based on maximum count
  const maxVal = Math.max(...counts, 10);
  
  // Choose nice step interval
  let step = 20;
  if (maxVal > 500) step = 100;
  else if (maxVal > 200) step = 50;
  else if (maxVal > 80) step = 20;
  else if (maxVal > 30) step = 10;
  else step = 5;

  const minX = -Math.round(step / 2);
  const maxX = Math.ceil(maxVal / step) * step + Math.round(step / 2);

  const getX = (val) => padding.left + ((val - minX) / (maxX - minX)) * chartWidth;
  const zeroX = getX(0);

  // Generate dynamic X-axis ticks
  const xTicks = [];
  for (let t = minX; t <= maxX; t += step) {
    xTicks.push(t);
  }

  let xGridHtml = '';
  xTicks.forEach(tick => {
    const xPos = getX(tick);
    xGridHtml += `
      <line x1="${xPos}" y1="${padding.top}" x2="${xPos}" y2="${padding.top + chartHeight}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3,3" />
      <text x="${xPos}" y="${padding.top + chartHeight + 16}" fill="#64748b" font-size="11" font-weight="600" text-anchor="middle">${tick}</text>
    `;
  });

  // Render bars dynamically
  const numRows = categories.length;
  const rowHeight = chartHeight / numRows;
  const barHeight = Math.min(22, Math.max(12, Math.floor(rowHeight * 0.45)));

  let barsHtml = '';
  categories.forEach((cat, i) => {
    const val = counts[i] ?? 0;
    const yCenter = padding.top + i * rowHeight + rowHeight / 2;
    const barY = yCenter - barHeight / 2;
    const barW = Math.max(getX(val) - zeroX, 2);

    barsHtml += `
      <!-- Category Label on Y-axis -->
      <text x="${padding.left - 12}" y="${yCenter + 4}" fill="#222" font-size="12" font-weight="500" text-anchor="end">${cat}</text>

      <!-- Horizontal Bar -->
      <rect x="${zeroX}" y="${barY}" width="${barW}" height="${barHeight}" fill="url(#empBarGrad-${containerId})" rx="4" />

      <!-- Value text next to bar -->
      <text x="${zeroX + barW + 8}" y="${yCenter + 4}" fill="#222" font-size="12" font-weight="600">${val}</text>
    `;
  });

  container.innerHTML = `
    <div class="emp-type-chart-container">
      <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="emp-svg" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="empBarGrad-${containerId}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#16a34a" />
            <stop offset="100%" stop-color="#059669" />
          </linearGradient>
        </defs>
        ${xGridHtml}
        ${barsHtml}
      </svg>
      <div class="emp-legend">
        <span class="emp-legend-box" style="background-color: ${barColor};"></span>
        <span>${legendLabel}</span>
      </div>
    </div>
  `;
}
