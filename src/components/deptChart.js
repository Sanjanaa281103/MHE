/**
 * Dept. Employee Details Chart Component
 * Fully dynamic renderer for stacked column mosaic breakdown and legend.
 * Calculates total and column percentages dynamically without hardcoded limits.
 */

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getBlockFontSize(heightPercent) {
  if (heightPercent >= 25) return '13px';
  if (heightPercent >= 14) return '11.5px';
  if (heightPercent >= 7) return '10px';
  if (heightPercent >= 4) return '8.5px';
  return '7.5px';
}

export function renderDeptChart(containerId, data = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const columns = data.columns || [];
  const legend = data.legend || [];

  if (columns.length === 0) {
    container.innerHTML = `<div class="chart-empty-state">No department employee data available</div>`;
    return;
  }

  // Calculate total plant headcount dynamically if not provided
  const total = data.totalPlant ||
                columns[0]?.total ||
                columns[0]?.items?.reduce((sum, it) => sum + (it.value || 0), 0) ||
                1;

  // Build HTML for the mosaic chart
  let columnsHtml = '';
  columns.forEach((col, colIdx) => {
    let blocksHtml = '';
    const items = col.items || [];
    const isLeafCol = colIdx === columns.length - 1;
    const minLeafPct = items.length > 0
      ? Math.min(...items.map(it => ((it.value || 0) / total) * 100))
      : 0;
    const showAllLeafNames = isLeafCol && items.length <= 6 && minLeafPct >= 10.5;

    items.forEach(item => {
      const val = item.value || 0;
      const pct = (val / total) * 100;
      const heightPercent = Math.max(0.5, pct).toFixed(2);
      const fontSize = getBlockFontSize(pct);
      const showInlineName = isLeafCol ? showAllLeafNames : pct >= 12;
      const safeName = escapeHtml(item.name);
      const pctLabel = pct.toFixed(1);

      blocksHtml += `
        <div class="mosaic-block"
             data-dept-name="${safeName}"
             data-dept-value="${val}"
             data-dept-pct="${pctLabel}"
             style="height: ${heightPercent}%; background-color: ${item.color}; color: ${item.textColor || '#fff'}; font-size: ${fontSize};"
             title="${safeName}: ${val} (${pctLabel}%)">
          ${showInlineName ? `<span class="block-name">${safeName}</span>` : ''}
          <span class="block-value">${val}</span>
        </div>
      `;
    });

    columnsHtml += `
      <div class="mosaic-col">
        <div class="mosaic-bar-track">
          ${blocksHtml}
        </div>
        <div class="col-axis-label">${escapeHtml(col.label)}</div>
      </div>
    `;
  });

  // Build legend items (switch to compact 2-column grid when many items exist)
  const useTwoColLegend = legend.length > 10;
  let legendHtml = '';
  legend.forEach(item => {
    const safeName = escapeHtml(item.name);
    legendHtml += `
      <div class="dept-legend-item" data-dept-name="${safeName}" title="${safeName}">
        <span class="legend-color-box" style="background-color: ${item.color};"></span>
        <span class="legend-text">${safeName}</span>
      </div>
    `;
  });

  container.innerHTML = `
    <div class="dept-chart-wrapper">
      <div class="dept-chart-main">
        <div class="mosaic-chart-area">
          ${columnsHtml}
        </div>
      </div>
      <div class="dept-legend-area ${useTwoColLegend ? 'dept-legend-two-col' : ''}">
        ${legendHtml}
      </div>
      <div class="dept-chart-tooltip" aria-hidden="true"></div>
    </div>
  `;

  // Interactive hover highlighting + floating tooltip
  const wrapper = container.querySelector('.dept-chart-wrapper');
  const tooltip = container.querySelector('.dept-chart-tooltip');
  const blocks = container.querySelectorAll('.mosaic-block');
  const legendItems = container.querySelectorAll('.dept-legend-item');

  const setHighlight = (deptName) => {
    blocks.forEach(b => {
      b.classList.toggle('is-highlighted', b.dataset.deptName === deptName);
      b.classList.toggle('is-dimmed', Boolean(deptName) && b.dataset.deptName !== deptName);
    });
    legendItems.forEach(l => {
      l.classList.toggle('is-highlighted', l.dataset.deptName === deptName);
    });
  };

  const showTooltip = (e, text) => {
    if (!tooltip || !wrapper) return;
    tooltip.textContent = text;
    tooltip.classList.add('visible');
    const rect = wrapper.getBoundingClientRect();
    const x = Math.min(Math.max(8, e.clientX - rect.left + 10), Math.max(8, rect.width - 170));
    const y = Math.max(6, e.clientY - rect.top - 28);
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${y}px`;
  };

  const hideTooltip = () => {
    if (tooltip) tooltip.classList.remove('visible');
  };

  blocks.forEach(block => {
    block.addEventListener('mouseenter', (e) => {
      const name = block.dataset.deptName;
      setHighlight(name);
      showTooltip(e, `${name}: ${block.dataset.deptValue} (${block.dataset.deptPct}%)`);
    });
    block.addEventListener('mousemove', (e) => {
      showTooltip(e, `${block.dataset.deptName}: ${block.dataset.deptValue} (${block.dataset.deptPct}%)`);
    });
    block.addEventListener('mouseleave', () => {
      setHighlight('');
      hideTooltip();
    });
  });

  legendItems.forEach(item => {
    item.addEventListener('mouseenter', () => {
      setHighlight(item.dataset.deptName);
    });
    item.addEventListener('mouseleave', () => {
      setHighlight('');
    });
  });
}
