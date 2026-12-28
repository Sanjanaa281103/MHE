/**
 * Dept. Employee Details Chart Component
 * Fully dynamic renderer for stacked column mosaic breakdown and legend.
 * Calculates total and column percentages dynamically without hardcoded limits.
 */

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
  columns.forEach(col => {
    let blocksHtml = '';
    const items = col.items || [];
    
    items.forEach(item => {
      const heightPercent = Math.max(0.5, ((item.value / total) * 100)).toFixed(2);
      blocksHtml += `
        <div class="mosaic-block" 
             style="height: ${heightPercent}%; background-color: ${item.color}; color: ${item.textColor || '#fff'};"
             title="${item.name}: ${item.value}">
          <span class="block-value">${item.value}</span>
        </div>
      `;
    });

    columnsHtml += `
      <div class="mosaic-col">
        <div class="mosaic-bar-track">
          ${blocksHtml}
        </div>
        <div class="col-axis-label">${col.label}</div>
      </div>
    `;
  });

  // Build legend items
  let legendHtml = '';
  legend.forEach(item => {
    legendHtml += `
      <div class="dept-legend-item">
        <span class="legend-color-box" style="background-color: ${item.color};"></span>
        <span class="legend-text">${item.name}</span>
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
      <div class="dept-legend-area">
        ${legendHtml}
      </div>
    </div>
  `;
}
