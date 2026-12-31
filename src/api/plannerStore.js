/**
 * Planner Data Store
 * Persists user-entered Planned Manpower, Monthly Daily Plans, MHE Formula, and Planned MHE.
 * Serves as local storage for Mock Mode and mirrors SQL DB plan data structure.
 */

import { DEFAULT_MHE_FORMULA, validateMheFormula } from './mheCalculator.js';

const STORAGE_KEY = 'MHE_PLANNER_STORE_V1';

const DEFAULT_STATE = {
  mheFormula: DEFAULT_MHE_FORMULA,
  plannedMhe: 4.20,
  stationOverrides: {},
  monthlyDailyPlans: {}
};

function loadStore() {
  try {
    if (typeof localStorage === 'undefined') {
      return { ...DEFAULT_STATE, stationOverrides: {}, monthlyDailyPlans: {} };
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE, stationOverrides: {}, monthlyDailyPlans: {} };
    const parsed = JSON.parse(raw);
    return {
      mheFormula: parsed.mheFormula || DEFAULT_MHE_FORMULA,
      plannedMhe: Number(parsed.plannedMhe) > 0 ? Number(parsed.plannedMhe) : 4.20,
      stationOverrides: parsed.stationOverrides || {},
      monthlyDailyPlans: parsed.monthlyDailyPlans || {}
    };
  } catch (e) {
    console.warn('[PlannerStore] Failed to parse stored planner data:', e);
    return { ...DEFAULT_STATE, stationOverrides: {}, monthlyDailyPlans: {} };
  }
}

function persistStore(store) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('planner-plan-updated', { detail: store }));
    }
  } catch (e) {
    console.warn('[PlannerStore] Failed to persist planner data:', e);
  }
}

export function getPlannerConfig() {
  const store = loadStore();
  return {
    mheFormula: store.mheFormula,
    plannedMhe: store.plannedMhe
  };
}

export function savePlannerConfig({ mheFormula, plannedMhe }) {
  const store = loadStore();
  if (mheFormula !== undefined) {
    const check = validateMheFormula(mheFormula);
    if (!check.valid) {
      return { success: false, error: check.error };
    }
    store.mheFormula = mheFormula.trim();
  }
  if (plannedMhe !== undefined) {
    const num = Number(plannedMhe);
    if (!Number.isFinite(num) || num <= 0 || num > 100) {
      return { success: false, error: 'Planned MHE must be between 0.01 and 100.' };
    }
    store.plannedMhe = Number(num.toFixed(2));
  }
  persistStore(store);
  return { success: true, config: { mheFormula: store.mheFormula, plannedMhe: store.plannedMhe } };
}

export function getStationPlanOverride(dateStr, shift, line) {
  const store = loadStore();
  const key = `${dateStr}|${shift}|${line}`;
  return store.stationOverrides[key] || null;
}

export function saveStationOverrides(dateStr, entries = []) {
  const store = loadStore();
  entries.forEach(entry => {
    const key = `${dateStr}|${entry.shift}|${entry.line}`;
    store.stationOverrides[key] = {
      target: Math.max(0, Math.round(Number(entry.target) || 0)),
      planMp: Math.max(0, Math.round(Number(entry.planMp) || 0))
    };
  });
  persistStore(store);
  return { success: true };
}

export function getMonthlyDailyPlan(year, month, division, shift) {
  const store = loadStore();
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}|${division}|${shift}`;
  return store.monthlyDailyPlans[monthKey] || {};
}

export function saveMonthlyDailyPlan(year, month, division, shift, dayMap = {}) {
  const store = loadStore();
  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}|${division}|${shift}`;
  const cleaned = {};
  Object.entries(dayMap).forEach(([day, val]) => {
    const num = Math.max(0, Math.round(Number(val) || 0));
    cleaned[day] = num;
  });
  store.monthlyDailyPlans[monthKey] = cleaned;
  persistStore(store);
  return { success: true };
}

export function resetPlannerStore() {
  if (typeof localStorage !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY);
  }
  const fresh = loadStore();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('planner-plan-updated', { detail: fresh }));
  }
  return fresh;
}
