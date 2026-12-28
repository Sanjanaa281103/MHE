/**
 * Planner Screen View Component
 * Renders Shift Production Planning, Stations Allocation, and MHE tracking for the selected date.
 */

export function renderPlannerView(filters = {}) {
  const selectedDate = filters.date || '25/08/2026';
  const selectedShift = filters.shift || 'All Shifts';
  const selectedDivision = filters.division || 'All Divisions';

  const badgeEl = document.getElementById('planner-active-date-badge');
  if (badgeEl) {
    badgeEl.textContent = `Date: ${selectedDate} | ${selectedShift} | ${selectedDivision}`;
  }

  // Sample schedule station items
  const stations = [
    { line: 'Block Machining Line', shift: '1st Shift', target: 80, actual: 78, planMp: 45, presentMp: 44, targetMhe: 4.2, actualMhe: 4.3, status: 'On Track' },
    { line: 'Cylinder Head Line', shift: '1st Shift', target: 75, actual: 75, planMp: 40, presentMp: 40, targetMhe: 4.1, actualMhe: 4.1, status: 'Completed' },
    { line: 'Crankshaft Machining', shift: '1st Shift', target: 85, actual: 80, planMp: 48, presentMp: 45, targetMhe: 4.2, actualMhe: 4.4, status: 'Lagging' },
    { line: 'TNGA Assembly Line 1', shift: '1st Shift', target: 110, actual: 106, planMp: 115, presentMp: 112, targetMhe: 4.3, actualMhe: 4.4, status: 'On Track' },
    { line: 'TNGA Assembly Line 2', shift: '1st Shift', target: 110, actual: 108, planMp: 113, presentMp: 110, targetMhe: 4.3, actualMhe: 4.3, status: 'On Track' },
    { line: 'GD Assembly Line', shift: '1st Shift', target: 120, actual: 116, planMp: 118, presentMp: 115, targetMhe: 4.2, actualMhe: 4.3, status: 'On Track' },
    { line: 'Testing & End-of-Line Audit', shift: '1st Shift', target: 90, actual: 88, planMp: 52, presentMp: 50, targetMhe: 4.0, actualMhe: 4.1, status: 'On Track' }
  ];

  const tbody = document.getElementById('planner-table-body');
  if (!tbody) return;

  tbody.innerHTML = stations.map(s => {
    let statusClass = 'status-ontrack';
    if (s.status === 'Lagging') statusClass = 'status-lagging';
    if (s.status === 'Completed') statusClass = 'status-completed';

    return `
      <tr>
        <td class="font-semibold">${s.line}</td>
        <td><span class="badge-shift">${s.shift}</span></td>
        <td>${s.target}</td>
        <td class="font-bold">${s.actual}</td>
        <td>${s.planMp}</td>
        <td>${s.presentMp}</td>
        <td>${s.targetMhe.toFixed(2)}</td>
        <td class="${s.actualMhe > s.targetMhe ? 'text-warning font-semibold' : ''}">${s.actualMhe.toFixed(2)}</td>
        <td><span class="planner-status-pill ${statusClass}">${s.status}</span></td>
      </tr>
    `;
  }).join('');
}
