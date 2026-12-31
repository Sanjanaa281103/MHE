/**
 * Main Application Orchestrator
 * Connects API/DataService with all visual chart components and user interactions.
 */

import { getApiConfig, saveApiConfig } from './api/config.js';
import { dataService } from './api/dataService.js';

import { renderDeptChart } from './components/deptChart.js';
import { renderGenderChart } from './components/genderChart.js';
import { renderSectionWisePAChart } from './components/sectionPaChart.js';
import { renderEmpTypeChart } from './components/empTypeChart.js';
import { renderGaugeChart } from './components/gaugeChart.js';
import { renderMheLineChart } from './components/mheCharts.js';
import { initDatePicker, parseDate, formatDate } from './components/datePicker.js';
import { renderPlannerView } from './components/plannerView.js';

// Application State
const state = {
  currentView: 'home', // 'home' | 'mhe' | 'planner'
  filters: {
    date: '25/08/2026',
    shift: 'All Shifts',
    division: 'All Divisions'
  }
};

let datePickerInstance = null;
let autoRefreshTimer = null;

/**
 * Toast Notification Utility
 */
function showToast(message, duration = 3000) {
  const toast = document.getElementById('toast-notification');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, duration);
}

/**
 * Update UI API Status Badges
 */
function updateApiStatusIndicators() {
  const config = getApiConfig();
  const isMock = config.USE_MOCK_DATA;

  const headerDot = document.getElementById('header-api-dot');
  const sidebarDot = document.getElementById('sidebar-api-dot');
  const headerLabel = document.getElementById('header-api-label');

  if (isMock) {
    if (headerDot) headerDot.className = 'api-status-dot';
    if (sidebarDot) sidebarDot.className = 'api-status-dot';
    if (headerLabel) headerLabel.textContent = 'Mock Data Mode';
  } else {
    if (headerDot) headerDot.className = 'api-status-dot live';
    if (sidebarDot) sidebarDot.className = 'api-status-dot live';
    if (headerLabel) headerLabel.textContent = 'Live API Mode';
  }
}

/**
 * Load and Render the Home Dashboard View (Image 1)
 */
async function loadHomeDashboard() {
  try {
    const data = await dataService.getHomeDashboardData(state.filters);

    // 1. Dept. Employee Details
    renderDeptChart('chart-dept-employees', data.deptEmployees);

    // 2. Gender Split
    renderGenderChart('chart-gender-split', data.genderSplit);

    // 3. Section -Wise P Vs A
    renderSectionWisePAChart('chart-section-pa', data.sectionWisePA);

    // 4. Employee Type Distribution
    renderEmpTypeChart('chart-employee-types', data.employeeTypeDistribution);

    // 5. Absenteeism Gauge
    renderGaugeChart('chart-absenteeism', {
      percentage: data.absenteeism.percentage,
      statusLabel: data.absenteeism.statusLabel || 'ATTENDANCE',
      subHeader: data.absenteeism.metricTitle || 'OVERALL ATTENDANCE',
      thresholds: data.absenteeism.thresholds,
      colorType: data.absenteeism.colorType || 'green'
    });

    // 6. Attrition Gauge
    renderGaugeChart('chart-attrition', {
      percentage: data.attrition.percentage,
      statusLabel: data.attrition.statusLabel || 'ATTRITION',
      subHeader: data.attrition.metricTitle || 'OVERALL ATTENDANCE',
      thresholds: data.attrition.thresholds,
      colorType: data.attrition.colorType || 'red'
    });

  } catch (error) {
    console.error('Error rendering Home Dashboard:', error);
    showToast('Failed to load dashboard data. Check console.');
  }
}

/**
 * Load and Render the MHE Dashboard View (Image 2)
 */
async function loadMheDashboard() {
  try {
    const data = await dataService.getMheDashboardData(state.filters);

    // Update active MHE formula & Planned MHE badges
    const formulaBadge = document.getElementById('mhe-active-formula-badge');
    const targetBadge = document.getElementById('mhe-planned-target-badge');
    if (formulaBadge && data.formula) formulaBadge.textContent = data.formula;
    if (targetBadge && data.plannedMhe !== undefined) targetBadge.textContent = `${Number(data.plannedMhe).toFixed(2)} hrs`;

    // Format dynamic month title based on chosen filter date
    const curDate = parseDate(state.filters.date);
    const monthShort = curDate.toLocaleString('en-US', { month: 'short' });
    const yearShort = String(curDate.getFullYear()).slice(-2);
    const monthSuffix = `${monthShort}'${yearShort}`;
    const shiftLabel = state.filters.shift || 'All Shifts';
    const divSuffix = state.filters.division && state.filters.division !== 'All Divisions'
      ? ` (${state.filters.division})`
      : '';

    // 1. MP – Shift (Hourly)
    renderMheLineChart('chart-mhe-mp-hourly', {
      title: `MP – ${shiftLabel}${divSuffix}`,
      labels: data.mpHourly.labels,
      values: data.mpHourly.values,
      isMonthly: false,
      legendLabel: data.mpHourly.legendLabel || 'Manpower Present',
      strokeColor: data.mpHourly.strokeColor || '#166589',
      pointColor: data.mpHourly.pointColor || '#166589'
    });

    // 2. Manpower-Month (Monthly)
    renderMheLineChart('chart-mhe-manpower-monthly', {
      title: `Manpower-${monthSuffix}${divSuffix}`,
      labels: data.manpowerMonthly.labels,
      values: data.manpowerMonthly.values,
      isMonthly: true,
      legendLabel: data.manpowerMonthly.legendLabel,
      strokeColor: data.manpowerMonthly.strokeColor || '#166589',
      pointColor: data.manpowerMonthly.pointColor || '#166589'
    });

    // 3. MHE (Hourly)
    renderMheLineChart('chart-mhe-hourly', {
      title: `${data.mheHourly.title}${divSuffix}`,
      labels: data.mheHourly.labels,
      values: data.mheHourly.values,
      isMonthly: false,
      format: data.mheHourly.format || 'decimal',
      strokeColor: data.mheHourly.strokeColor || '#166589',
      pointColor: data.mheHourly.pointColor || '#166589'
    });

    // 4. MHE-Month (Monthly)
    renderMheLineChart('chart-mhe-monthly', {
      title: `MHE-${monthSuffix}${divSuffix}`,
      labels: data.mheMonthly.labels,
      values: data.mheMonthly.values,
      isMonthly: true,
      format: data.mheMonthly.format || 'decimal',
      strokeColor: data.mheMonthly.strokeColor || '#166589',
      pointColor: data.mheMonthly.pointColor || '#166589'
    });

    // 5. Production (Hourly)
    renderMheLineChart('chart-mhe-production-hourly', {
      title: `${data.productionHourly.title}${divSuffix}`,
      labels: data.productionHourly.labels,
      values: data.productionHourly.values,
      isMonthly: false,
      legendLabel: data.productionHourly.legendLabel || 'Production',
      strokeColor: data.productionHourly.strokeColor || '#166589',
      pointColor: data.productionHourly.pointColor || '#166589'
    });

    // 6. Production-Month (Monthly)
    renderMheLineChart('chart-mhe-production-monthly', {
      title: `Production-${monthSuffix}${divSuffix}`,
      labels: data.productionMonthly.labels,
      values: data.productionMonthly.values,
      isMonthly: true,
      legendLabel: data.productionMonthly.legendLabel,
      strokeColor: data.productionMonthly.strokeColor || '#166589',
      pointColor: data.productionMonthly.pointColor || '#166589'
    });

  } catch (error) {
    console.error('Error rendering MHE Dashboard:', error);
    showToast('Failed to load MHE data.');
  }
}

/**
 * Load and Render Planner View
 */
function loadPlannerDashboard() {
  renderPlannerView(state.filters, showToast);
}

/**
 * Update header active filter summary chip
 */
function updateActiveFilterChip() {
  const chip = document.getElementById('active-filter-chip');
  if (chip) {
    chip.textContent = `${state.filters.date} • ${state.filters.shift} • ${state.filters.division}`;
  }
}

/**
 * Refresh whatever view is currently active with current filters
 */
function refreshActiveView() {
  updateActiveFilterChip();
  if (state.currentView === 'home') {
    loadHomeDashboard();
  } else if (state.currentView === 'mhe') {
    loadMheDashboard();
  } else if (state.currentView === 'planner') {
    loadPlannerDashboard();
  }
}

/**
 * Switch Active View
 */
function switchView(viewName) {
  state.currentView = viewName;

  const btnHome = document.getElementById('nav-btn-home');
  const btnMhe = document.getElementById('nav-btn-mhe');
  const btnPlanner = document.getElementById('nav-btn-planner');

  const panelHome = document.getElementById('view-home');
  const panelMhe = document.getElementById('view-mhe');
  const panelPlanner = document.getElementById('view-planner');

  [btnHome, btnMhe, btnPlanner].forEach(b => b?.classList.remove('active'));
  [panelHome, panelMhe, panelPlanner].forEach(p => p?.classList.remove('active'));

  if (viewName === 'home') {
    btnHome?.classList.add('active');
    panelHome?.classList.add('active');
    loadHomeDashboard();
  } else if (viewName === 'mhe') {
    btnMhe?.classList.add('active');
    panelMhe?.classList.add('active');
    loadMheDashboard();
  } else if (viewName === 'planner') {
    btnPlanner?.classList.add('active');
    panelPlanner?.classList.add('active');
    loadPlannerDashboard();
    showToast('Switched to Planner Screen');
  }
}

/**
 * Sync state.filters from the current DOM filter inputs
 */
function syncFiltersFromDom() {
  const dateInput = document.getElementById('filter-date');
  const shiftSelect = document.getElementById('filter-shift');
  const divSelect = document.getElementById('filter-division');

  if (dateInput?.value) {
    const parsed = parseDate(dateInput.value);
    const formatted = formatDate(parsed);
    if (formatted) {
      dateInput.value = formatted;
      state.filters.date = formatted;
      if (datePickerInstance) {
        datePickerInstance.setDate(formatted, true);
      }
    }
  }
  if (shiftSelect) state.filters.shift = shiftSelect.value;
  if (divSelect) state.filters.division = divSelect.value;
}

/**
 * Attach Event Listeners
 */
function setupEventListeners() {
  // Navigation Buttons
  document.getElementById('nav-btn-home')?.addEventListener('click', () => switchView('home'));
  document.getElementById('nav-btn-mhe')?.addEventListener('click', () => switchView('mhe'));
  document.getElementById('nav-btn-planner')?.addEventListener('click', () => switchView('planner'));

  // Initialize interactive calendar date picker
  datePickerInstance = initDatePicker({
    inputId: 'filter-date',
    buttonId: 'btn-calendar',
    initialDate: state.filters.date,
    onChange: (formattedDate) => {
      syncFiltersFromDom();
      state.filters.date = formattedDate;
      showToast(`Filters Applied: ${state.filters.date} | ${state.filters.shift} | ${state.filters.division}`);
      refreshActiveView();
    }
  });

  // Auto-apply when Shift or Division dropdown changes
  const handleSelectChange = () => {
    syncFiltersFromDom();
    showToast(`Filters Applied: ${state.filters.date} | ${state.filters.shift} | ${state.filters.division}`);
    refreshActiveView();
  };
  document.getElementById('filter-shift')?.addEventListener('change', handleSelectChange);
  document.getElementById('filter-division')?.addEventListener('change', handleSelectChange);

  // Filter Apply Button
  document.getElementById('btn-apply-filters')?.addEventListener('click', () => {
    syncFiltersFromDom();
    showToast(`Filters Applied: ${state.filters.date} | ${state.filters.shift} | ${state.filters.division}`);
    refreshActiveView();
  });

  // Filter Reset Button
  document.getElementById('btn-reset-filters')?.addEventListener('click', () => {
    const defaultDate = '25/08/2026';
    const defaultShift = 'All Shifts';
    const defaultDivision = 'All Divisions';

    const dateInput = document.getElementById('filter-date');
    const shiftSelect = document.getElementById('filter-shift');
    const divSelect = document.getElementById('filter-division');

    if (dateInput) dateInput.value = defaultDate;
    if (shiftSelect) shiftSelect.value = defaultShift;
    if (divSelect) divSelect.value = defaultDivision;
    if (datePickerInstance) datePickerInstance.setDate(defaultDate, true);

    state.filters = { date: defaultDate, shift: defaultShift, division: defaultDivision };
    showToast('Filters reset to default');
    refreshActiveView();
  });

  // Modal Controls
  const modalOverlay = document.getElementById('api-modal-overlay');
  const openModalBtn = document.getElementById('btn-open-api-settings');
  const badgeApiMode = document.getElementById('badge-api-mode');
  const closeModalBtn = document.getElementById('modal-close-btn');
  const cancelModalBtn = document.getElementById('modal-cancel-btn');
  const saveModalBtn = document.getElementById('modal-save-btn');
  const testApiBtn = document.getElementById('btn-test-api');

  const toggleMock = document.getElementById('toggle-use-mock');
  const inputBaseUrl = document.getElementById('cfg-api-base-url');

  const openModal = () => {
    const config = getApiConfig();
    toggleMock.checked = config.USE_MOCK_DATA;
    inputBaseUrl.value = config.API_BASE_URL;
    modalOverlay.classList.add('open');
  };

  const closeModal = () => {
    modalOverlay.classList.remove('open');
  };

  openModalBtn?.addEventListener('click', openModal);
  badgeApiMode?.addEventListener('click', openModal);
  closeModalBtn?.addEventListener('click', closeModal);
  cancelModalBtn?.addEventListener('click', closeModal);

  modalOverlay?.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal();
  });

  // Save Settings
  saveModalBtn?.addEventListener('click', () => {
    const newConfig = {
      USE_MOCK_DATA: toggleMock.checked,
      API_BASE_URL: inputBaseUrl.value.trim()
    };
    saveApiConfig(newConfig);
    updateApiStatusIndicators();
    closeModal();
    showToast(newConfig.USE_MOCK_DATA ? 'Switched to Dummy Mock Data' : 'Switched to Live API Mode');

    // Reload current view with updated source
    refreshActiveView();
  });

  // Test API Connection
  testApiBtn?.addEventListener('click', async () => {
    const testUrl = inputBaseUrl.value.trim();
    if (!testUrl) {
      alert('Please enter a Backend Base URL to test.');
      return;
    }
    testApiBtn.textContent = 'Testing...';
    try {
      const res = await fetch(`${testUrl}/dashboard/dept-employees`, { method: 'GET', mode: 'cors' });
      if (res.ok) {
        alert(`API Connection Successful! Status: ${res.status}`);
      } else {
        alert(`API responded with status: ${res.status} (${res.statusText})`);
      }
    } catch (err) {
      alert(`Could not connect to ${testUrl}. Error: ${err.message}\nMake sure CORS is enabled and server is running.`);
    } finally {
      testApiBtn.textContent = 'Test Connection';
    }
  });

  // Listen for config changes
  window.addEventListener('api-config-changed', () => {
    updateApiStatusIndicators();
  });

  // Auto-refresh interval selector on MHE screen
  document.getElementById('auto-refresh-select')?.addEventListener('change', (e) => {
    const ms = parseInt(e.target.value, 10) || 0;
    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }
    if (ms > 0) {
      autoRefreshTimer = setInterval(() => {
        refreshActiveView();
      }, ms);
      showToast(`Auto-refresh enabled (${ms / 1000}s)`);
    } else {
      showToast('Auto-refresh turned off');
    }
  });

  // Refresh active view when Planner data updates
  window.addEventListener('planner-plan-updated', () => {
    if (state.currentView !== 'planner') {
      refreshActiveView();
    }
  });
}

/**
 * Initialize Filters dynamically from data service
 */
async function initializeFilters() {
  try {
    const res = await dataService.getFilters();
    if (res.success && res.data) {
      const f = res.data;
      const dateInput = document.getElementById('filter-date');
      if (dateInput && f.displayDate) {
        dateInput.value = f.displayDate;
        state.filters.date = f.displayDate;
        if (datePickerInstance) {
          datePickerInstance.setDate(f.displayDate, true);
        }
      }

      const shiftSelect = document.getElementById('filter-shift');
      if (shiftSelect && Array.isArray(f.availableShifts)) {
        const cur = shiftSelect.value;
        shiftSelect.innerHTML = f.availableShifts.map(s => 
          `<option value="${s}" ${s === (cur || f.selectedShift) ? 'selected' : ''}>${s}</option>`
        ).join('');
        state.filters.shift = shiftSelect.value;
      }

      const divSelect = document.getElementById('filter-division');
      if (divSelect && Array.isArray(f.availableDivisions)) {
        const cur = divSelect.value;
        divSelect.innerHTML = f.availableDivisions.map(d => 
          `<option value="${d}" ${d === (cur || f.selectedDivision) ? 'selected' : ''}>${d}</option>`
        ).join('');
        state.filters.division = divSelect.value;
      }
    }
  } catch (err) {
    console.warn('Failed to initialize dynamic filters:', err);
  }
}

/**
 * Initialize Application
 */
async function initApp() {
  updateApiStatusIndicators();
  setupEventListeners();
  await initializeFilters();
  updateActiveFilterChip();
  loadHomeDashboard();
}

// Kick off when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}

