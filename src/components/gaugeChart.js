/**
 * Speedometer Gauge Component for Absenteeism and Attrition
 * Fully dynamic renderer supporting custom threshold zones, needle angles, ticks, and legends.
 * Adapts automatically to API data and configuration.
 */

export function renderGaugeChart(containerId, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const {
    percentage = 0,
    statusLabel = 'METRIC',
    subHeader = 'OVERALL METRIC',
    thresholds = [
      { min: 0, max: 75, label: '0% - 75% (LOW)', color: '#e52b20' },
      { min: 75, max: 85, label: '75% - 85% (MODERATE)', color: '#fdb813' },
      { min: 85, max: 100, label: '85% - 100% (HIGH)', color: '#1e7e34' }
    ]
  } = options;

  const cx = 150;
  const cy = 135;
  const r = 95;
  const strokeWidth = 24;

  // Degrees: 180 (left / 0%) to 0 (right / 100%)
  const clampedPct = Math.min(100, Math.max(0, percentage));
  const pctToAngle = (p) => 180 - (Math.min(100, Math.max(0, p)) / 100) * 180;
  const degToRad = (deg) => (deg * Math.PI) / 180;

  // Arc path generator
  function describeArc(startPct, endPct) {
    const startDeg = pctToAngle(startPct);
    const endDeg = pctToAngle(endPct);
    const startRad = degToRad(startDeg);
    const endRad = degToRad(endDeg);

    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy - r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy - r * Math.sin(endRad);

    const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2}`;
  }

  // Generate dynamic zone arcs
  let zonesHtml = '';
  thresholds.forEach(zone => {
    zonesHtml += `
      <path d="${describeArc(zone.min, zone.max)}" fill="none" stroke="${zone.color}" stroke-width="${strokeWidth}" />
    `;
  });

  // Collect unique boundary values for ticks
  const tickSet = new Set([0, 100]);
  thresholds.forEach(z => {
    tickSet.add(z.min);
    tickSet.add(z.max);
  });
  const ticks = Array.from(tickSet).sort((a, b) => a - b);

  const getTickPos = (pct, offset = 18) => {
    const rad = degToRad(pctToAngle(pct));
    return {
      x: cx + (r + offset) * Math.cos(rad),
      y: cy - (r + offset) * Math.sin(rad)
    };
  };

  let ticksHtml = '';
  ticks.forEach(tick => {
    const pos = getTickPos(tick, 16);
    let anchor = 'middle';
    let dx = 0;
    let dy = -2;
    if (tick === 0) {
      dx = 8;
      dy = 4;
    } else if (tick === 100) {
      dx = -8;
      dy = 4;
    } else if (tick > 50) {
      anchor = 'start';
    }

    ticksHtml += `
      <text x="${pos.x + dx}" y="${pos.y + dy}" fill="#333" font-size="10" font-weight="bold" text-anchor="${anchor}">${tick}%</text>
    `;
  });

  // Needle tip & base coordinates for tapered pointer
  const needleDeg = pctToAngle(clampedPct);
  const needleRad = degToRad(needleDeg);
  const perpRad = needleRad + Math.PI / 2;
  const needleLen = 82;
  const baseHalfW = 4.2;
  const tipX = cx + needleLen * Math.cos(needleRad);
  const tipY = cy - needleLen * Math.sin(needleRad);
  const baseLeftX = cx + baseHalfW * Math.cos(perpRad);
  const baseLeftY = cy - baseHalfW * Math.sin(perpRad);
  const baseRightX = cx - baseHalfW * Math.cos(perpRad);
  const baseRightY = cy + baseHalfW * Math.sin(perpRad);

  // Determine value color from zone or colorType option
  let valueColor = '#16a34a';
  if (options.colorType === 'red') {
    valueColor = '#dc2626';
  } else if (options.colorType === 'green') {
    valueColor = '#16a34a';
  } else {
    const matchedZone = thresholds.find(z => clampedPct >= z.min && clampedPct <= z.max);
    if (matchedZone) valueColor = matchedZone.color;
  }

  // Dynamic legend
  let legendHtml = '';
  thresholds.forEach(z => {
    legendHtml += `
      <div class="gauge-legend-item">
        <span class="gauge-legend-box" style="background-color: ${z.color};"></span>
        <span>${z.label}</span>
      </div>
    `;
  });

  container.innerHTML = `
    <div class="gauge-card-inner">
      <div class="gauge-sub-header">${subHeader}</div>
      <div class="gauge-svg-wrap">
        <svg viewBox="0 0 300 170" class="gauge-svg">
          <!-- Subtle inner guide arc -->
          <path d="${describeArc(0, 100)}" fill="none" stroke="#f1f5f9" stroke-width="${strokeWidth + 6}" />

          <!-- Dynamic Threshold Zones -->
          ${zonesHtml}

          <!-- Dynamic Ticks -->
          ${ticksHtml}

          <!-- Tapered Dial Needle -->
          <polygon points="${baseLeftX.toFixed(1)},${baseLeftY.toFixed(1)} ${tipX.toFixed(1)},${tipY.toFixed(1)} ${baseRightX.toFixed(1)},${baseRightY.toFixed(1)}"
                   fill="#0f172a" />

          <!-- Center Pivot Hub -->
          <circle cx="${cx}" cy="${cy}" r="10" fill="#0f172a" />
          <circle cx="${cx}" cy="${cy}" r="6" fill="#334155" />
          <circle cx="${cx}" cy="${cy}" r="3.2" fill="#ffffff" />

          <!-- Central Value Text -->
          <text x="${cx}" y="${cy - 48}" fill="${valueColor}" font-size="28" font-weight="900" text-anchor="middle" stroke="#ffffff" stroke-width="3.5" paint-order="stroke fill">${percentage}%</text>
          <text x="${cx}" y="${cy - 30}" fill="#64748b" font-size="10.5" font-weight="700" letter-spacing="0.6" text-anchor="middle" stroke="#ffffff" stroke-width="3" paint-order="stroke fill">${statusLabel}</text>
        </svg>
      </div>

      <!-- Dynamic Legend -->
      <div class="gauge-legend">
        ${legendHtml}
      </div>
    </div>
  `;
}
