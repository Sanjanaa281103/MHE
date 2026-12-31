/**
 * Gender Split Chart Component
 * Fully dynamic donut chart with embedded male & female icons and summary metrics.
 * Computes totals and percentages dynamically without hardcoded values.
 */

export function renderGenderChart(containerId, data = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const femaleCount = data.female !== undefined ? data.female : 0;
  const maleCount = data.male !== undefined ? data.male : 0;
  const total = data.totalEmployees || (femaleCount + maleCount) || 1;

  const femalePct = data.femalePercentage !== undefined ? data.femalePercentage : Math.round((femaleCount / total) * 100);
  const malePct = data.malePercentage !== undefined ? data.malePercentage : (100 - femalePct);

  // SVG Donut calculation
  // Radius: 68, stroke-width: 26, Circumference: 2 * PI * 68 = 427.26
  const r = 68;
  const circ = 2 * Math.PI * r;
  const maleDash = (Math.max(0, Math.min(100, malePct)) / 100) * circ;
  const femaleDash = Math.max(0, circ - maleDash);

  // Position percentage labels at the exact midpoint of each arc (top = -PI/2, clockwise)
  const maleMidAngle = (-0.5 + (malePct / 100)) * Math.PI;
  const femaleMidAngle = (-0.5 + (2 * malePct + femalePct) / 100) * Math.PI;
  const maleLabelX = (95 + r * Math.cos(maleMidAngle)).toFixed(1);
  const maleLabelY = (95 + r * Math.sin(maleMidAngle) + 4).toFixed(1);
  const femaleLabelX = (95 + r * Math.cos(femaleMidAngle)).toFixed(1);
  const femaleLabelY = (95 + r * Math.sin(femaleMidAngle) + 4).toFixed(1);

  container.innerHTML = `
    <div class="gender-chart-wrapper">
      <div class="donut-container">
        <svg viewBox="0 0 190 190" class="donut-svg">
          <!-- Male Segment (Green) -->
          <circle cx="95" cy="95" r="${r}" 
                  fill="transparent" 
                  stroke="#1e7e34" 
                  stroke-width="26" 
                  stroke-dasharray="${maleDash} ${circ}" 
                  stroke-dashoffset="0"
                  transform="rotate(-90 95 95)" />
          
          <!-- Female Segment (Blue) -->
          <circle cx="95" cy="95" r="${r}" 
                  fill="transparent" 
                  stroke="#19638b" 
                  stroke-width="26" 
                  stroke-dasharray="${femaleDash} ${circ}" 
                  stroke-dashoffset="-${maleDash}"
                  transform="rotate(-90 95 95)" />

          <!-- Subtle Inner Ring -->
          <circle cx="95" cy="95" r="46" fill="none" stroke="#f1f5f9" stroke-width="1.5" />

          <!-- Percentage Labels centered on each Donut arc -->
          ${malePct >= 6 ? `<text x="${maleLabelX}" y="${maleLabelY}" fill="#ffffff" font-size="11.5" font-weight="bold" text-anchor="middle">${malePct}%</text>` : ''}
          ${femalePct >= 6 ? `<text x="${femaleLabelX}" y="${femaleLabelY}" fill="#ffffff" font-size="11.5" font-weight="bold" text-anchor="middle">${femalePct}%</text>` : ''}

          <!-- Inside Icons Group: Male (Green) & Female (Blue) -->
          <g transform="translate(68, 62)">
            <!-- Male icon (Green) -->
            <g fill="#1e7e34">
              <circle cx="12" cy="7" r="5.5" />
              <path d="M6 16 C6 13.5 8 13.5 12 13.5 C16 13.5 18 13.5 18 16 L18 28 C18 29 16.5 29 16.5 28 L16.5 42 C16.5 43.5 14 43.5 14 42 L14 29 L10 29 L10 42 C10 43.5 7.5 43.5 7.5 42 L7.5 28 C7.5 29 6 29 6 28 Z" />
            </g>
            <!-- Female icon (Blue) -->
            <g fill="#19638b" transform="translate(25, 0)">
              <circle cx="12" cy="7" r="5.5" />
              <path d="M7 16 C7 13.8 9.5 13.5 12 13.5 C14.5 13.5 17 13.8 17 16 L20 31 C20.3 32.5 18.2 32.8 17.5 31.5 L15 26 L15 42 C15 43.5 13 43.5 13 42 L13 28 L11 28 L11 42 C11 43.5 9 43.5 9 42 L9 26 L6.5 31.5 C5.8 32.8 3.7 32.5 4 31 Z" />
            </g>
          </g>
        </svg>
      </div>

      <!-- Metrics Callout on the right -->
      <div class="gender-metrics-side">
        <div class="metric-block">
          <div class="metric-title female-label">Female</div>
          <div class="metric-num female-num">${femaleCount}</div>
        </div>

        <div class="metric-block metric-total">
          <div class="metric-title total-label">Total Employees</div>
          <div class="metric-num total-num">${total}</div>
        </div>

        <div class="metric-block">
          <div class="metric-title male-label">Male</div>
          <div class="metric-num male-num">${maleCount}</div>
        </div>
      </div>
    </div>
  `;
}
