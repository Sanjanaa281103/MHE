/**
 * MHE View Line Charts Component
 * High-fidelity SVG renderer with fully dynamic auto-scaling, ticks, and bounds.
 * No hardcoded limits: automatically handles any real-time API or dummy data ranges.
 */

/**
 * Calculates dynamic nice tick values and min/max limits for any dataset
 */
function calculateDynamicScale(values, options = {}) {
  const valid = values.filter(v => v !== null && v !== undefined && !isNaN(v));
  if (valid.length === 0) {
    return { minY: 0, maxY: 100, yTicks: [0, 50, 100], isDecimal: false };
  }

  const minVal = Math.min(...valid);
  const maxVal = Math.max(...valid);
  const isDecimal = options.format === 'decimal' || valid.some(v => v % 1 !== 0);

  // If user or API explicitly provided ticks and bounds, respect them
  if (options.minY !== undefined && options.maxY !== undefined && Array.isArray(options.yTicks) && options.yTicks.length > 0) {
    return {
      minY: options.minY,
      maxY: options.maxY,
      yTicks: options.yTicks,
      isDecimal
    };
  }

  if (isDecimal) {
    // Narrow decimal range (e.g. 3.8 to 4.6)
    const step = 0.2;
    const minY = options.minY !== undefined ? options.minY : Math.max(0, Math.floor((minVal - 0.1) / step) * step);
    const maxY = options.maxY !== undefined ? options.maxY : Math.ceil((maxVal + 0.1) / step) * step;

    const yTicks = [];
    for (let t = minY; t <= maxY + 0.0001; t += step) {
      yTicks.push(Number(t.toFixed(1)));
    }

    return { minY: Number(minY.toFixed(1)), maxY: Number(maxY.toFixed(1)), yTicks, isDecimal: true };
  }

  // Integer range (e.g. 0 to 400, 0 to 200, 0 to 1000)
  const minY = options.minY !== undefined ? options.minY : 0;
  const range = Math.max(maxVal - minY, 10);
  
  // Choose nice step interval
  const targetTicks = 3;
  const rawStep = range / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;

  let stepMultiplier = 1;
  if (normalized > 5) stepMultiplier = 10;
  else if (normalized > 2) stepMultiplier = 5;
  else if (normalized > 1) stepMultiplier = 2;
  const step = Math.max(1, stepMultiplier * magnitude);

  const maxY = options.maxY !== undefined ? options.maxY : Math.ceil(maxVal / step) * step;
  const yTicks = [];
  for (let t = minY; t <= maxY + 0.0001; t += step) {
    yTicks.push(Math.round(t));
  }

  return { minY, maxY, yTicks, isDecimal: false };
}

export function renderMheLineChart(containerId, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const {
    labels = [],
    values = [],
    isMonthly = false,
    legendLabel = null,
    strokeColor = '#166589',
    pointColor = '#166589',
    title = null
  } = options;

  // Update card title dynamically if title is provided
  if (title) {
    const card = container.closest('.dashboard-card');
    if (card) {
      const titleEl = card.querySelector('.card-title');
      if (titleEl) titleEl.textContent = title;
    }
  }

  // Compute dynamic scale and ticks
  const scale = calculateDynamicScale(values, options);
  const { minY, maxY, yTicks, isDecimal } = scale;

  const defaultFormat = (v) => {
    if (v === null || v === undefined) return '';
    return isDecimal ? Number(v).toFixed(1) : v;
  };
  const formatValue = options.formatValue || defaultFormat;

  const svgWidth = 620;
  const svgHeight = 220;
  const padding = {
    top: 30,
    right: 25,
    bottom: isMonthly ? 48 : 42,
    left: isMonthly ? 38 : 48
  };

  const chartWidth = svgWidth - padding.left - padding.right;
  const chartHeight = svgHeight - padding.top - padding.bottom;
  const rangeY = (maxY - minY) || 1;

  const getY = (val) => {
    if (val === null || val === undefined) return null;
    return padding.top + chartHeight - ((val - minY) / rangeY) * chartHeight;
  };

  const numPoints = Math.max(labels.length, 1);
  const getX = (idx) => numPoints === 1 ? padding.left + chartWidth / 2 : padding.left + (idx / (numPoints - 1)) * chartWidth;

  // Render dynamic horizontal grid lines
  let gridHtml = '';
  yTicks.forEach(tick => {
    const yPos = getY(tick);
    if (yPos !== null) {
      gridHtml += `
        <line x1="${padding.left}" y1="${yPos}" x2="${svgWidth - padding.right}" y2="${yPos}" stroke="#e2e8f0" stroke-width="1" stroke-dasharray="3,3" />
        <text x="${padding.left - 6}" y="${yPos + 4}" fill="#64748b" font-size="10.5" font-weight="600" text-anchor="end">${isDecimal ? tick.toFixed(1) : tick}</text>
      `;
    }
  });

  // Calculate polyline points & soft area fill path
  const validPoints = [];
  let pathD = '';

  values.forEach((val, idx) => {
    if (val !== null && val !== undefined) {
      const x = getX(idx);
      const y = getY(val);
      validPoints.push({ x, y, val, idx });

      if (pathD === '') {
        pathD = `M ${x} ${y}`;
      } else {
        pathD += ` L ${x} ${y}`;
      }
    }
  });

  const baselineY = padding.top + chartHeight;
  const areaD = validPoints.length > 1
    ? `${pathD} L ${validPoints[validPoints.length - 1].x} ${baselineY} L ${validPoints[0].x} ${baselineY} Z`
    : '';

  // Points and Value labels
  let pointsHtml = '';
  validPoints.forEach(p => {
    const valText = formatValue(p.val);
    pointsHtml += `
      <!-- Point Circle with crisp white ring -->
      <circle cx="${p.x}" cy="${p.y}" r="4" fill="${pointColor}" stroke="#ffffff" stroke-width="1.5" />
      <!-- Value Text Above Point -->
      <text x="${p.x}" y="${p.y - 8}" fill="#0f172a" font-size="${isMonthly ? '9' : '10.5'}" font-weight="700" text-anchor="middle">${valText}</text>
    `;
  });

  // X Axis Ticks and Labels
  let xLabelsHtml = '';
  labels.forEach((label, idx) => {
    const x = getX(idx);
    const y = padding.top + chartHeight;

    if (isMonthly || String(label).includes('\n')) {
      const parts = String(label).split('\n');
      xLabelsHtml += `
        <text x="${x}" y="${y + 14}" fill="#444" font-size="9" text-anchor="middle">${parts[0]}</text>
        <text x="${x}" y="${y + 24}" fill="#444" font-size="9" text-anchor="middle">${parts[1] || ''}</text>
      `;
    } else {
      xLabelsHtml += `
        <text x="${x}" y="${y + 15}" fill="#444" font-size="9.5" text-anchor="end" transform="rotate(-35 ${x} ${y + 15})">${label}</text>
      `;
    }
  });

  // Bottom legend if specified
  let legendHtml = '';
  if (legendLabel) {
    legendHtml = `
      <div class="mhe-line-legend">
        <span class="mhe-legend-marker" style="background-color: ${strokeColor};"></span>
        <span class="mhe-legend-text">${legendLabel}</span>
      </div>
    `;
  }

  const gradId = `mheArea-${containerId}`;

  container.innerHTML = `
    <div class="mhe-chart-card-inner">
      <div class="mhe-chart-svg-wrap">
        <svg viewBox="0 0 ${svgWidth} ${svgHeight}" class="mhe-line-svg" preserveAspectRatio="xMidYMid meet">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.22" />
              <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.01" />
            </linearGradient>
          </defs>

          <!-- Dynamic Grid Lines -->
          ${gridHtml}

          <!-- Soft Area Fill -->
          ${areaD ? `<path d="${areaD}" fill="url(#${gradId})" />` : ''}
          
          <!-- Line path -->
          <path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />

          <!-- Points and Values -->
          ${pointsHtml}

          <!-- X axis ticks and labels -->
          ${xLabelsHtml}
        </svg>
      </div>
      ${legendHtml}
    </div>
  `;
}
