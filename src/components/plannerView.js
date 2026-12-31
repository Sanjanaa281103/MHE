/**
 * Planner Screen View Component
 * Allows entering Daily / Month-wise Manpower Plan, MHE Formula (Expression), and Planned MHE.
 * Persists plan data via DataService (local store in Mock Mode / SQL DB endpoint in Live Mode).
 */

import { getFilteredPlannerData, normalizeFilters } from '../api/filterEngine.js';
import { validateMheFormula, calculateMhe } from '../api/mheCalculator.js';
import { dataService } from '../api/dataService.js';
import { resetPlannerStore } from '../api/plannerStore.js';

let listenersBound = false;
let activeTab = 'lines';
let currentFilters = {};
let currentNotify = null;

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function updateFormulaValidationUi(formulaStr) {
  const statusEl = document.getElementById('planner-formula-status');
  if (!statusEl) return true;

  const check = validateMheFormula(formulaStr);
  if (check.valid) {
    statusEl.className = 'formula-status-pill valid';
    statusEl.textContent = `Valid (MP=150, Eng=280 → ${check.sampleResult.toFixed(2)})`;
    return true;
  }

  statusEl.className = 'formula-status-pill invalid';
  statusEl.textContent = check.error;
  return false;
}

function switchPlannerTab(tabName) {
  activeTab = tabName;
  const tabLines = document.getElementById('tab-planner-lines');
  const tabMonthly = document.getElementById('tab-planner-monthly');
  const panelLines = document.getElementById('planner-lines-panel');
  const panelMonthly = document.getElementById('planner-monthly-panel');
  const btnSaveLines = document.getElementById('btn-save-station-plan');
  const btnSaveMonthly = document.getElementById('btn-save-monthly-plan');

  const isLines = tabName === 'lines';
  tabLines?.classList.toggle('active', isLines);
  tabMonthly?.classList.toggle('active', !isLines);
  if (panelLines) panelLines.style.display = isLines ? 'block' : 'none';
  if (panelMonthly) panelMonthly.style.display = isLines ? 'none' : 'block';
  if (btnSaveLines) btnSaveLines.style.display = isLines ? 'inline-flex' : 'none';
  if (btnSaveMonthly) btnSaveMonthly.style.display = isLines ? 'none' : 'inline-flex';
}

function bindPlannerEvents() {
  if (listenersBound) return;
  listenersBound = true;

  const formulaInput = document.getElementById('planner-formula-input');
  const targetMheInput = document.getElementById('planner-target-mhe-input');

  formulaInput?.addEventListener('input', () => {
    updateFormulaValidationUi(formulaInput.value);
  });

  // Variable chip insertion
  document.querySelectorAll('.var-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      if (!formulaInput) return;
      const v = chip.dataset.var;
      const start = formulaInput.selectionStart ?? formulaInput.value.length;
      const end = formulaInput.selectionEnd ?? formulaInput.value.length;
      const before = formulaInput.value.slice(0, start);
      const after = formulaInput.value.slice(end);
      formulaInput.value = `${before}${v}${after}`;
      formulaInput.focus();
      updateFormulaValidationUi(formulaInput.value);
    });
  });

  // Save MHE Formula & Planned MHE Target
  document.getElementById('btn-save-planner-config')?.addEventListener('click', async () => {
    const expr = formulaInput?.value?.trim() || '';
    const plannedMhe = parseFloat(targetMheInput?.value);

    if (!updateFormulaValidationUi(expr)) {
      currentNotify?.('Fix invalid MHE formula before saving.');
      return;
    }
    if (!Number.isFinite(plannedMhe) || plannedMhe <= 0) {
      currentNotify?.('Enter a valid Planned MHE value (> 0).');
      return;
    }

    const res = await dataService.savePlannerPlan({
      mheFormula: expr,
      plannedMhe
    });

    if (!res.success) {
      currentNotify?.(res.error || 'Could not save planner formula.');
      return;
    }

    renderPlannerView(currentFilters, currentNotify);
    currentNotify?.('Saved MHE Formula & Planned MHE Target.');
  });

  // Reset Planner Defaults
  document.getElementById('btn-reset-planner')?.addEventListener('click', () => {
    resetPlannerStore();
    renderPlannerView(currentFilters, currentNotify);
    currentNotify?.('Planner formula, targets & overrides reset to defaults.');
  });

  // Tab switchers
  document.getElementById('tab-planner-lines')?.addEventListener('click', () => switchPlannerTab('lines'));
  document.getElementById('tab-planner-monthly')?.addEventListener('click', () => switchPlannerTab('monthly'));

  // Live preview of Manhours & Target MHE when editing table inputs
  document.getElementById('planner-table-body')?.addEventListener('input', (e) => {
    const input = e.target;
    if (!input.classList.contains('planner-cell-input')) return;
    const row = input.closest('tr');
    if (!row) return;

    const targetVal = parseFloat(row.querySelector('.input-target-eng')?.value) || 0;
    const planMpVal = parseFloat(row.querySelector('.input-plan-mp')?.value) || 0;
    const formula = formulaInput?.value?.trim() || '(Manpower * 8) / Engines';

    const calc = calculateMhe({
      manpower: planMpVal,
      engines: targetVal,
      shiftHours: 8,
      formula
    });

    const mhCell = row.querySelector('.cell-planned-mh');
    const mheCell = row.querySelector('.cell-target-mhe');
    if (mhCell) mhCell.textContent = `${planMpVal * 8}`;
    if (mheCell) mheCell.textContent = calc.displayMhe;
  });

  // Save Shift Line Plans
  document.getElementById('btn-save-station-plan')?.addEventListener('click', async () => {
    const rows = document.querySelectorAll('#planner-table-body tr[data-line]');
    const stationEntries = [];
    rows.forEach(row => {
      const line = row.dataset.line;
      const shift = row.dataset.shift;
      const target = Math.max(0, Math.round(Number(row.querySelector('.input-target-eng')?.value) || 0));
      const planMp = Math.max(0, Math.round(Number(row.querySelector('.input-plan-mp')?.value) || 0));
      stationEntries.push({ line, shift, target, planMp });
    });

    await dataService.savePlannerPlan({
      date: currentFilters.date || '25/08/2026',
      stationEntries
    });

    renderPlannerView(currentFilters, currentNotify);
    currentNotify?.('Shift line plan saved & synced with dashboard.');
  });

  // Save Month-wise Daily MP Plan
  document.getElementById('btn-save-monthly-plan')?.addEventListener('click', async () => {
    const norm = normalizeFilters(currentFilters);
    const inputs = document.querySelectorAll('#planner-monthly-grid input[data-day]');
    const dayMap = {};
    inputs.forEach(inp => {
      dayMap[inp.dataset.day] = Math.max(0, Math.round(Number(inp.value) || 0));
    });

    await dataService.savePlannerPlan({
      monthlyDailyPlan: {
        year: norm.year,
        month: norm.month,
        division: norm.division,
        shift: norm.shift,
        dayMap
      }
    });

    renderPlannerView(currentFilters, currentNotify);
    currentNotify?.('Month-wise daily manpower plan saved & synced with MHE trends.');
  });
}

export function renderPlannerView(filters = {}, notifyFn = null) {
  currentFilters = { ...filters };
  if (notifyFn) currentNotify = notifyFn;
  bindPlannerEvents();

  const norm = normalizeFilters(filters);
  const selectedDate = norm.dateStr;
  const selectedShift = norm.shift;
  const selectedDivision = filters.division || 'All Divisions';

  setText('planner-active-date-badge', `Date: ${selectedDate} | ${selectedShift} | ${selectedDivision}`);

  const { stations, config, workingDays, monthMonthlyPlan, summary } = getFilteredPlannerData(filters);

  setText('planner-planned-engines', summary.plannedEngines);
  setText('planner-actual-engines', summary.actualEngines);
  setText('planner-planned-mhe', summary.plannedMhe);
  setText('planner-actual-mhe', summary.actualMhe);
  setText('planner-total-manpower', summary.totalManpower);
  setText('planner-line-efficiency', summary.efficiency);

  const formulaInput = document.getElementById('planner-formula-input');
  const targetMheInput = document.getElementById('planner-target-mhe-input');
  if (formulaInput && document.activeElement !== formulaInput) {
    formulaInput.value = config.mheFormula;
    updateFormulaValidationUi(config.mheFormula);
  }
  if (targetMheInput && document.activeElement !== targetMheInput) {
    targetMheInput.value = config.plannedMhe.toFixed(2);
  }

  // Render editable Shift Line Plan table
  const tbody = document.getElementById('planner-table-body');
  if (tbody) {
    if (stations.length === 0) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding: 16px;">No schedule entries match the active filters.</td></tr>`;
    } else {
      tbody.innerHTML = stations.map(s => {
        let statusClass = 'status-ontrack';
        if (s.status === 'Lagging') statusClass = 'status-lagging';
        if (s.status === 'Completed') statusClass = 'status-completed';

        const overTarget = s.actualMhe !== null && s.targetMhe !== null && s.actualMhe > s.targetMhe;

        return `
          <tr data-line="${s.line}" data-shift="${s.shift}">
            <td class="font-semibold">${s.line}</td>
            <td><span class="badge-shift">${s.shift}</span></td>
            <td><input type="number" class="planner-cell-input input-target-eng" value="${s.target}" min="0" step="1"></td>
            <td class="font-bold">${s.actual}</td>
            <td><input type="number" class="planner-cell-input input-plan-mp" value="${s.planMp}" min="0" step="1"></td>
            <td>${s.presentMp}</td>
            <td class="cell-planned-mh">${s.plannedManhours}</td>
            <td class="cell-target-mhe">${s.displayTargetMhe}</td>
            <td class="${overTarget ? 'text-warning font-semibold' : ''}">${s.displayActualMhe}</td>
            <td><span class="planner-status-pill ${statusClass}">${s.status}</span></td>
          </tr>
        `;
      }).join('');
    }
  }

  // Render Month-wise Daily Manpower Plan grid
  const monthLabel = norm.dateObj.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  setText('monthly-plan-context', `${monthLabel} (${selectedShift} • ${selectedDivision})`);

  const monthlyGrid = document.getElementById('planner-monthly-grid');
  if (monthlyGrid) {
    const defaultDayMp = stations.reduce((sum, s) => sum + s.planMp, 0) || 150;
    monthlyGrid.innerHTML = workingDays.map(wd => {
      const val = monthMonthlyPlan[wd.day] !== undefined ? monthMonthlyPlan[wd.day] : defaultDayMp;
      const cleanLabel = wd.label.replace('\n', ' ');
      return `
        <div class="monthly-day-card">
          <label class="monthly-day-label" for="mp-day-${wd.day}">${cleanLabel}</label>
          <input type="number" id="mp-day-${wd.day}" data-day="${wd.day}" class="monthly-day-input" value="${val}" min="0" step="1">
        </div>
      `;
    }).join('');
  }

  switchPlannerTab(activeTab);
}
