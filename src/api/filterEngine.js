/**
 * Dynamic Mock Filter Engine
 * Applies Date, Shift, and Division filters consistently across all Home, MHE, and Planner views.
 * Integrates user-entered Planner data (Manpower Plan, MHE Formula, Planned MHE) and safe MHE calculations.
 */

import { parseDate } from '../components/datePicker.js';
import { calculateMhe, DEFAULT_MHE_FORMULA } from './mheCalculator.js';
import {
  getPlannerConfig,
  getStationPlanOverride,
  getMonthlyDailyPlan
} from './plannerStore.js';

const SHIFT_WEIGHTS = [
  { name: '1st Shift', weight: 0.43 },
  { name: '2nd Shift', weight: 0.34 },
  { name: '3rd Shift', weight: 0.23 }
];

const DEPT_TREE = [
  {
    name: 'GD',
    color: '#d9652a',
    sections: [
      {
        name: 'GD Machining',
        color: '#9e2a87',
        leaves: [
          { name: 'GD Block', base: 38, color: '#b71c1c' },
          { name: 'GD Crank', base: 34, color: '#e65100' },
          { name: 'GD Head', base: 33, color: '#ad1457' }
        ]
      },
      {
        name: 'GD Assembly',
        color: '#00a8e8',
        leaves: [
          { name: 'GD Assembly 1', base: 45, color: '#0277bd' },
          { name: 'GD Assembly 2', base: 42, color: '#00838f' },
          { name: 'GD Assembly 3', base: 38, color: '#283593' }
        ]
      }
    ]
  },
  {
    name: 'TNGA',
    color: '#236f33',
    sections: [
      {
        name: 'TNGA Machining',
        color: '#8c3e18',
        leaves: [
          { name: 'TNGA Block', base: 38, color: '#2e7d32' },
          { name: 'TNGA Crank', base: 35, color: '#689f38' },
          { name: 'TNGA Head', base: 33, color: '#00695c' }
        ]
      },
      {
        name: 'TNGA Assembly',
        color: '#183f58',
        leaves: [
          { name: 'TNGA Assembly 1', base: 52, color: '#1565c0' },
          { name: 'TNGA Assembly 2', base: 48, color: '#00897b' },
          { name: 'TNGA Assembly 3', base: 45, color: '#37474f' }
        ]
      }
    ]
  },
  {
    name: 'Common',
    color: '#5c4b8a',
    sections: [
      {
        name: 'Common',
        color: '#5c4b8a',
        isDirect: true,
        leaves: [
          { name: 'Tool Room', base: 26, color: '#6a1b9a' },
          { name: 'MEG', base: 25, color: '#795548' },
          { name: 'SFD', base: 25, color: '#9e9d24' },
          { name: 'Manpower & Costing', base: 24, color: '#455a64' }
        ]
      }
    ]
  }
];

const GENDER_BY_DIVISION = {
  GD: { female: 28, male: 58 },
  TNGA: { female: 36, male: 56 },
  Common: { female: 16, male: 26 }
};

const EMP_TYPE_BY_DIVISION = {
  GD: [40, 10, 5, 3],
  TNGA: [44, 11, 5, 3],
  Common: [16, 4, 2, 2]
};

const SECTION_PA_BY_DIVISION = {
  GD: {
    categories: ['GD Block', 'GD Crank', 'GD Head', 'GD\nAssy 1', 'GD\nAssy 2', 'GD\nAssy 3'],
    planned: [42, 40, 38, 54, 50, 46],
    actual: [40, 38, 37, 51, 48, 43]
  },
  TNGA: {
    categories: ['TNGA\nAssy 1', 'TNGA\nAssy 2', 'TNGA\nAssy 3', 'TNGA\nBlock', 'TNGA\nCrank', 'TNGA\nHead'],
    planned: [64, 60, 56, 46, 44, 40],
    actual: [62, 59, 54, 44, 42, 39]
  },
  Common: {
    categories: ['Tool Room', 'MEG', 'SFD', 'MP &\nCosting'],
    planned: [28, 26, 26, 25],
    actual: [26, 25, 25, 24]
  }
};

// Base Planner schedule calibrated so Total Plan MP = 581 and Overall Plant MHE ~ 4.25 - 4.35 hrs
export const BASE_PLANNER_STATIONS = [
  // 1st Shift (Total Plan MP = 250)
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Block Machining', shift: '1st Shift', target: 39, actual: 38, planMp: 16, presentMp: 16 },
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Crank & Head Machining', shift: '1st Shift', target: 68, actual: 66, planMp: 29, presentMp: 28 },
  { division: 'GD', sectionKey: 'GD Assy', line: 'GD Assembly (Lines 1-3)', shift: '1st Shift', target: 126, actual: 122, planMp: 54, presentMp: 52 },
  { division: 'TNGA', sectionKey: 'TNGA M/C', line: 'TNGA Machining (Block/Crank/Head)', shift: '1st Shift', target: 104, actual: 101, planMp: 46, presentMp: 45 },
  { division: 'TNGA', sectionKey: 'TNGA Assy', line: 'TNGA Assembly (Lines 1-3)', shift: '1st Shift', target: 140, actual: 136, planMp: 62, presentMp: 60 },
  { division: 'Common', sectionKey: 'Common', line: 'Common (Tool Room / MEG / SFD / Costing)', shift: '1st Shift', target: 0, actual: 0, planMp: 43, presentMp: 42 },

  // 2nd Shift (Total Plan MP = 197)
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Block Machining', shift: '2nd Shift', target: 30, actual: 29, planMp: 13, presentMp: 12 },
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Crank & Head Machining', shift: '2nd Shift', target: 54, actual: 51, planMp: 23, presentMp: 22 },
  { division: 'GD', sectionKey: 'GD Assy', line: 'GD Assembly (Lines 1-3)', shift: '2nd Shift', target: 96, actual: 92, planMp: 42, presentMp: 40 },
  { division: 'TNGA', sectionKey: 'TNGA M/C', line: 'TNGA Machining (Block/Crank/Head)', shift: '2nd Shift', target: 82, actual: 79, planMp: 36, presentMp: 35 },
  { division: 'TNGA', sectionKey: 'TNGA Assy', line: 'TNGA Assembly (Lines 1-3)', shift: '2nd Shift', target: 108, actual: 104, planMp: 49, presentMp: 47 },
  { division: 'Common', sectionKey: 'Common', line: 'Common (Tool Room / MEG / SFD / Costing)', shift: '2nd Shift', target: 0, actual: 0, planMp: 34, presentMp: 33 },

  // 3rd Shift (Total Plan MP = 134)
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Block Machining', shift: '3rd Shift', target: 21, actual: 19, planMp: 9, presentMp: 8 },
  { division: 'GD', sectionKey: 'GD M/C', line: 'GD Crank & Head Machining', shift: '3rd Shift', target: 34, actual: 32, planMp: 15, presentMp: 14 },
  { division: 'GD', sectionKey: 'GD Assy', line: 'GD Assembly (Lines 1-3)', shift: '3rd Shift', target: 65, actual: 61, planMp: 29, presentMp: 27 },
  { division: 'TNGA', sectionKey: 'TNGA M/C', line: 'TNGA Machining (Block/Crank/Head)', shift: '3rd Shift', target: 54, actual: 51, planMp: 24, presentMp: 23 },
  { division: 'TNGA', sectionKey: 'TNGA Assy', line: 'TNGA Assembly (Lines 1-3)', shift: '3rd Shift', target: 75, actual: 71, planMp: 34, presentMp: 32 },
  { division: 'Common', sectionKey: 'Common', line: 'Common (Tool Room / MEG / SFD / Costing)', shift: '3rd Shift', target: 0, actual: 0, planMp: 23, presentMp: 22 }
];

export function normalizeFilters(filters = {}) {
  const dateStr = filters.date || '25/08/2026';
  const shift = filters.shift || 'All Shifts';
  let division = filters.division || 'All Divisions';
  if (division === 'Plant') division = 'All Divisions';

  const d = parseDate(dateStr);
  const year = d.getFullYear();
  const month = d.getMonth();
  const day = d.getDate();
  const dayOfWeek = d.getDay();
  const isBaseline = year === 2026 && month === 7 && day === 25;

  return {
    dateStr,
    dateObj: d,
    year,
    month,
    day,
    dayOfWeek,
    isBaseline,
    shift,
    division
  };
}

/**
 * Deterministic pseudo-random value in [-1, 1] for a given date and string key
 */
function seededUnit(key, norm) {
  let hash = norm.year * 10000 + (norm.month + 1) * 100 + norm.day;
  for (let i = 0; i < key.length; i++) {
    hash = ((hash * 31) + key.charCodeAt(i)) >>> 0;
  }
  const s = Math.sin(hash * 12.9898) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Multiplier reflecting date variation and weekend schedule adjustments
 */
export function getDateFactor(key, norm, amplitude = 0.08) {
  if (norm.isBaseline) return 1;
  const weekendFactor = norm.dayOfWeek === 0 ? 0.62 : norm.dayOfWeek === 6 ? 0.82 : 1;
  return weekendFactor * (1 + seededUnit(key, norm) * amplitude);
}

/**
 * Split an integer across 3 shifts using largest-remainder rounding so s1+s2+s3 === total
 */
export function splitAcrossShifts(total) {
  const exact = SHIFT_WEIGHTS.map(s => total * s.weight);
  const floors = exact.map(v => Math.floor(v));
  let remainder = total - floors.reduce((a, b) => a + b, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);

  for (let k = 0; k < remainder; k++) {
    floors[order[k % order.length].i] += 1;
  }

  return {
    'All Shifts': total,
    '1st Shift': floors[0],
    '2nd Shift': floors[1],
    '3rd Shift': floors[2]
  };
}

function getValueForShift(total, shift) {
  const split = splitAcrossShifts(total);
  return split[shift] !== undefined ? split[shift] : total;
}

/**
 * Build filtered Dept. Employee Details mosaic chart payload
 */
export function getFilteredDeptEmployees(filters = {}) {
  const norm = normalizeFilters(filters);

  const divs = DEPT_TREE
    .filter(div => norm.division === 'All Divisions' || div.name === norm.division)
    .map(div => {
      const sections = div.sections.map(sec => {
        const leaves = sec.leaves.map(leaf => {
          const dayTotal = norm.isBaseline
            ? leaf.base
            : Math.max(1, Math.round(leaf.base * getDateFactor(leaf.name, norm, 0.1)));
          const val = getValueForShift(dayTotal, norm.shift);
          return { ...leaf, value: val };
        });
        const secVal = leaves.reduce((sum, l) => sum + l.value, 0);
        return { ...sec, value: secVal, leaves };
      });
      const divVal = sections.reduce((sum, s) => sum + s.value, 0);
      return { ...div, value: divVal, sections };
    });

  const totalPlant = divs.reduce((sum, d) => sum + d.value, 0);
  const columns = [];
  const legend = [];
  const seenLegend = new Set();

  const addLegend = (name, color) => {
    if (!seenLegend.has(name)) {
      seenLegend.add(name);
      legend.push({ name, color });
    }
  };

  if (norm.division === 'All Divisions') {
    columns.push({
      id: 1,
      label: '1',
      total: totalPlant,
      items: [{ name: 'Overall', value: totalPlant, color: '#1b6187', textColor: '#ffffff' }]
    });
    addLegend('Overall', '#1b6187');

    columns.push({
      id: 2,
      label: '2',
      total: totalPlant,
      items: divs.map(d => {
        addLegend(d.name, d.color);
        return { name: d.name, value: d.value, color: d.color, textColor: '#ffffff' };
      })
    });

    const bar3Items = [];
    divs.forEach(d => {
      d.sections.forEach(s => {
        addLegend(s.name, s.color);
        bar3Items.push({ name: s.name, value: s.value, color: s.color, textColor: '#ffffff' });
      });
    });
    columns.push({ id: 3, label: '3', total: totalPlant, items: bar3Items });

    const bar4Items = [];
    divs.forEach(d => {
      d.sections.forEach(s => {
        s.leaves.forEach(l => {
          addLegend(l.name, l.color);
          bar4Items.push({ name: l.name, value: l.value, color: l.color, textColor: '#ffffff' });
        });
      });
    });
    columns.push({ id: 4, label: '4', total: totalPlant, items: bar4Items });
  } else {
    const div = divs[0];
    if (!div) return { totalPlant: 0, columns: [], legend: [] };

    columns.push({
      id: 1,
      label: '1',
      total: div.value,
      items: [{ name: div.name, value: div.value, color: div.color, textColor: '#ffffff' }]
    });
    addLegend(div.name, div.color);

    const hasIntermediateSections = div.sections.some(s => !s.isDirect);
    if (hasIntermediateSections) {
      columns.push({
        id: 2,
        label: '2',
        total: div.value,
        items: div.sections.map(s => {
          addLegend(s.name, s.color);
          return { name: s.name, value: s.value, color: s.color, textColor: '#ffffff' };
        })
      });
    }

    const leafColItems = [];
    div.sections.forEach(s => {
      s.leaves.forEach(l => {
        addLegend(l.name, l.color);
        leafColItems.push({ name: l.name, value: l.value, color: l.color, textColor: '#ffffff' });
      });
    });
    columns.push({
      id: hasIntermediateSections ? 3 : 2,
      label: hasIntermediateSections ? '3' : '2',
      total: div.value,
      items: leafColItems
    });
  }

  return { totalPlant, columns, legend };
}

/**
 * Build filtered Gender Split payload
 */
export function getFilteredGenderSplit(filters = {}) {
  const norm = normalizeFilters(filters);
  const divKeys = norm.division === 'All Divisions'
    ? ['GD', 'TNGA', 'Common']
    : [norm.division].filter(k => GENDER_BY_DIVISION[k]);

  let female = 0;
  let male = 0;

  divKeys.forEach(divKey => {
    const base = GENDER_BY_DIVISION[divKey];
    const dayFemale = norm.isBaseline
      ? base.female
      : Math.max(1, Math.round(base.female * getDateFactor(`gender-f-${divKey}`, norm, 0.09)));
    const dayMale = norm.isBaseline
      ? base.male
      : Math.max(1, Math.round(base.male * getDateFactor(`gender-m-${divKey}`, norm, 0.09)));

    female += getValueForShift(dayFemale, norm.shift);
    male += getValueForShift(dayMale, norm.shift);
  });

  const totalEmployees = female + male;
  const femalePercentage = totalEmployees > 0 ? Math.round((female / totalEmployees) * 100) : 0;
  const malePercentage = totalEmployees > 0 ? 100 - femalePercentage : 0;

  return { female, male, totalEmployees, femalePercentage, malePercentage };
}

/**
 * Compute any Planner Plan MP overrides per production section so Home P vs A reflects Planner edits
 */
function getPlannerSectionPlanTotals(norm) {
  const shifts = norm.shift === 'All Shifts' ? ['1st Shift', '2nd Shift', '3rd Shift'] : [norm.shift];
  const sums = { 'GD M/C': 0, 'GD Assy': 0, 'TNGA Assy': 0, 'TNGA M/C': 0 };
  const baseSums = { 'GD M/C': 0, 'GD Assy': 0, 'TNGA Assy': 0, 'TNGA M/C': 0 };
  let hasOverride = false;

  BASE_PLANNER_STATIONS.forEach(st => {
    if (!shifts.includes(st.shift)) return;
    if (!(st.sectionKey in sums)) return;

    baseSums[st.sectionKey] += st.planMp;
    const ov = getStationPlanOverride(norm.dateStr, st.shift, st.line);
    if (ov) {
      hasOverride = true;
      sums[st.sectionKey] += ov.planMp;
    } else {
      sums[st.sectionKey] += st.planMp;
    }
  });

  return { hasOverride, sums, baseSums };
}

/**
 * Build filtered Section-Wise P Vs A payload (reflects Planner Planned Manpower updates)
 */
export function getFilteredSectionWisePA(baselinePA, filters = {}) {
  const norm = normalizeFilters(filters);

  if (norm.division === 'All Divisions') {
    const categories = baselinePA?.categories || ['GD M/C', 'GD Assy', 'TNGA\nAssy', 'TNGA\nM/C'];
    const basePlanned = baselinePA?.planned || [120, 150, 180, 130];
    const baseActual = baselinePA?.actual || [115, 142, 175, 125];
    const plannerTotals = getPlannerSectionPlanTotals(norm);
    const sectionOrder = ['GD M/C', 'GD Assy', 'TNGA Assy', 'TNGA M/C'];

    const planned = basePlanned.map((p, idx) => {
      const dayP = norm.isBaseline ? p : Math.max(2, Math.round(p * getDateFactor(`pa-p-${idx}`, norm, 0.08)));
      const shiftVal = getValueForShift(dayP, norm.shift);
      if (plannerTotals.hasOverride) {
        const secKey = sectionOrder[idx];
        const delta = plannerTotals.sums[secKey] - plannerTotals.baseSums[secKey];
        return Math.max(0, shiftVal + delta);
      }
      return shiftVal;
    });

    const actual = baseActual.map((a, idx) => {
      const dayA = norm.isBaseline ? a : Math.max(1, Math.round(a * getDateFactor(`pa-a-${idx}`, norm, 0.1)));
      return getValueForShift(dayA, norm.shift);
    });

    return { categories, planned, actual };
  }

  const divCfg = SECTION_PA_BY_DIVISION[norm.division] || SECTION_PA_BY_DIVISION.GD;
  const planned = divCfg.planned.map((p, idx) => {
    const dayP = norm.isBaseline ? p : Math.max(2, Math.round(p * getDateFactor(`pa-${norm.division}-p-${idx}`, norm, 0.08)));
    return getValueForShift(dayP, norm.shift);
  });
  const actual = divCfg.actual.map((a, idx) => {
    const dayA = norm.isBaseline ? a : Math.max(1, Math.round(a * getDateFactor(`pa-${norm.division}-a-${idx}`, norm, 0.1)));
    return Math.min(planned[idx] + 2, getValueForShift(dayA, norm.shift));
  });

  return { categories: divCfg.categories, planned, actual };
}

/**
 * Build filtered Employee Type Distribution payload
 */
export function getFilteredEmployeeTypes(baselineEmp, filters = {}) {
  const norm = normalizeFilters(filters);
  const categories = baselineEmp?.categories || ['WT', 'TL', 'GL', 'AM'];
  const divKeys = norm.division === 'All Divisions'
    ? ['GD', 'TNGA', 'Common']
    : [norm.division].filter(k => EMP_TYPE_BY_DIVISION[k]);

  const counts = categories.map((_, idx) => {
    let totalForCat = 0;
    divKeys.forEach(divKey => {
      const baseVal = EMP_TYPE_BY_DIVISION[divKey][idx] || 0;
      const dayVal = norm.isBaseline
        ? baseVal
        : Math.max(1, Math.round(baseVal * getDateFactor(`emp-${divKey}-${idx}`, norm, 0.1)));
      totalForCat += getValueForShift(dayVal, norm.shift);
    });
    return totalForCat;
  });

  return {
    categories,
    counts,
    color: baselineEmp?.color || '#00a651',
    legendLabel: baselineEmp?.legendLabel || 'Attendance Count'
  };
}

/**
 * Build filtered Absenteeism / Attendance gauge payload
 */
export function getFilteredAbsenteeism(baselineAbs, filters = {}) {
  const norm = normalizeFilters(filters);

  if (norm.isBaseline && norm.shift === 'All Shifts' && norm.division === 'All Divisions') {
    return baselineAbs;
  }

  let pct = baselineAbs?.percentage ?? 87;
  if (norm.division === 'GD') pct += 2;
  else if (norm.division === 'TNGA') pct += 1;
  else if (norm.division === 'Common') pct -= 3;

  if (norm.shift === '1st Shift') pct += 2;
  else if (norm.shift === '3rd Shift') pct -= 3;

  if (!norm.isBaseline) {
    pct += Math.round(seededUnit('absenteeism', norm) * 6);
    if (norm.dayOfWeek === 0) pct -= 4;
  }

  pct = Math.max(68, Math.min(98, pct));

  return {
    ...baselineAbs,
    percentage: pct
  };
}

/**
 * Build filtered Attrition gauge payload
 */
export function getFilteredAttrition(baselineAtt, filters = {}) {
  const norm = normalizeFilters(filters);

  if (norm.isBaseline && norm.shift === 'All Shifts' && norm.division === 'All Divisions') {
    return baselineAtt;
  }

  let pct = baselineAtt?.percentage ?? 30;
  if (norm.division === 'GD') pct -= 4;
  else if (norm.division === 'TNGA') pct -= 2;
  else if (norm.division === 'Common') pct += 5;

  if (norm.shift === '1st Shift') pct -= 2;
  else if (norm.shift === '2nd Shift') pct += 1;
  else if (norm.shift === '3rd Shift') pct += 4;

  if (!norm.isBaseline) {
    pct += Math.round(seededUnit('attrition', norm) * 5);
  }

  pct = Math.max(12, Math.min(48, pct));

  return {
    ...baselineAtt,
    percentage: pct
  };
}

/**
 * Generate working day metadata for the selected month & year
 */
export function buildMonthWorkingDays(year, month) {
  const monthShort = new Date(year, month, 1).toLocaleString('en-US', { month: 'short' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month, d).getDay();
    if (dow !== 0 && dow !== 6) {
      days.push({ day: d, label: `${monthShort}\n${d}` });
    }
  }
  return days;
}

function getHourlyLabelsForShift(shift) {
  if (shift === '2nd Shift') {
    return ['14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00', '23:00', '00:00'];
  }
  if (shift === '3rd Shift') {
    return ['22:00', '23:00', '00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00', '07:00', '08:00'];
  }
  return ['07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
}

/**
 * Build filtered MHE Dashboard datasets using the active Planner MHE Formula & zero-division safety
 */
export function getFilteredMheData(baselineMhe, filters = {}) {
  const norm = normalizeFilters(filters);
  const plannerCfg = getPlannerConfig();
  const activeFormula = plannerCfg.mheFormula || DEFAULT_MHE_FORMULA;

  const divScale = norm.division === 'GD'
    ? 0.40
    : norm.division === 'TNGA'
      ? 0.44
      : norm.division === 'Common'
        ? 0.16
        : 1.0;

  const shiftScale = norm.shift === '1st Shift'
    ? 0.43
    : norm.shift === '2nd Shift'
      ? 0.34
      : norm.shift === '3rd Shift'
        ? 0.23
        : 1.0;

  const hourlyLabels = getHourlyLabelsForShift(norm.shift);
  const workingDays = buildMonthWorkingDays(norm.year, norm.month);
  const monthlyLabels = workingDays.map(d => d.label);

  // Also check if the user entered month-wise daily manpower overrides in Planner
  const monthlyPlanOverrides = getMonthlyDailyPlan(norm.year, norm.month, norm.division, norm.shift);

  const baseMpHourly = baselineMhe.mpHourly.values;
  const mpHourlyValues = hourlyLabels.map((_, idx) => {
    const base = baseMpHourly[idx % baseMpHourly.length];
    if (base === 0 || base === null) return base;
    const dayScale = norm.isBaseline ? 1 : getDateFactor(`mp-h-${idx}`, norm, 0.06);
    const val = Math.round(base * divScale * (norm.shift === 'All Shifts' ? 1 : shiftScale * 2.1) * dayScale);
    return Math.max(5, val);
  });

  const baseMpMonthly = baselineMhe.manpowerMonthly.values;
  const mpMonthlyValues = workingDays.map((wd, idx) => {
    if (monthlyPlanOverrides[wd.day] !== undefined) {
      return monthlyPlanOverrides[wd.day];
    }
    const base = baseMpMonthly[idx % baseMpMonthly.length];
    const pseudoNorm = { ...norm, day: wd.day, isBaseline: norm.isBaseline && idx < baseMpMonthly.length };
    const dayScale = (norm.year === 2026 && norm.month === 8 && idx < baseMpMonthly.length)
      ? 1
      : 1 + seededUnit(`mpm-${wd.label}`, pseudoNorm) * 0.08;
    return Math.max(10, Math.round(base * divScale * shiftScale * dayScale));
  });

  const prodDivScale = norm.division === 'Common' ? 0.25 : divScale;
  const baseProdHourly = baselineMhe.productionHourly.values;
  const prodHourlyValues = hourlyLabels.map((_, idx) => {
    const base = baseProdHourly[idx % baseProdHourly.length];
    if (base === 0 || base === null) return base;
    const dayScale = norm.isBaseline ? 1 : getDateFactor(`prod-h-${idx}`, norm, 0.07);
    return Math.max(5, Math.round(base * prodDivScale * shiftScale * dayScale));
  });

  const baseProdMonthly = baselineMhe.productionMonthly.values;
  const prodMonthlyValues = workingDays.map((wd, idx) => {
    const base = baseProdMonthly[idx % baseProdMonthly.length];
    const pseudoNorm = { ...norm, day: wd.day };
    const dayScale = (norm.year === 2026 && norm.month === 8 && idx < baseProdMonthly.length)
      ? 1
      : 1 + seededUnit(`prodm-${wd.label}`, pseudoNorm) * 0.09;
    return Math.max(10, Math.round(base * prodDivScale * shiftScale * dayScale));
  });

  const mheOffset = norm.division === 'GD' ? -0.1 : norm.division === 'TNGA' ? 0.1 : norm.division === 'Common' ? -0.4 : 0;
  const shiftMheOffset = norm.shift === '2nd Shift' ? 0.1 : norm.shift === '3rd Shift' ? 0.2 : 0;

  // Evaluate MHE dynamically using the Planner formula from MP & implied Engines (with 0-engine safety)
  const baseMheHourly = baselineMhe.mheHourly.values;
  const mheHourlyValues = hourlyLabels.map((_, idx) => {
    const baseMhe = baseMheHourly[idx % baseMheHourly.length];
    const mp = mpHourlyValues[idx];
    const prod = prodHourlyValues[idx];
    if (baseMhe === null || !prod || !mp) return null;

    const targetRate = Math.max(2.5, baseMhe + mheOffset + shiftMheOffset + (norm.isBaseline ? 0 : seededUnit(`mhe-h-${idx}`, norm) * 0.2));
    const impliedShiftEngines = Math.round((mp * 8) / targetRate);
    const calc = calculateMhe({
      manpower: mp,
      engines: impliedShiftEngines,
      shiftHours: 8,
      formula: activeFormula
    });
    return calc.zeroDivision || calc.mhe === null ? null : Number(calc.mhe.toFixed(1));
  });

  const baseMheMonthly = baselineMhe.mheMonthly.values;
  const mheMonthlyValues = workingDays.map((wd, idx) => {
    const baseMhe = baseMheMonthly[idx % baseMheMonthly.length];
    const mp = mpMonthlyValues[idx];
    const prod = prodMonthlyValues[idx];
    if (!prod || !mp) return null;

    const pseudoNorm = { ...norm, day: wd.day };
    const delta = (norm.year === 2026 && norm.month === 8 && idx < baseMheMonthly.length && norm.division === 'All Divisions' && norm.shift === 'All Shifts')
      ? 0
      : seededUnit(`mhem-${wd.label}`, pseudoNorm) * 0.2;
    const targetRate = Math.max(2.5, baseMhe + mheOffset + shiftMheOffset + delta);
    const impliedDayEngines = Math.round((mp * 8) / targetRate);
    const calc = calculateMhe({
      manpower: mp,
      engines: impliedDayEngines,
      shiftHours: 8,
      formula: activeFormula
    });
    return calc.zeroDivision || calc.mhe === null ? null : Number(calc.mhe.toFixed(1));
  });

  return {
    formula: activeFormula,
    plannedMhe: plannerCfg.plannedMhe,
    mpHourly: {
      ...baselineMhe.mpHourly,
      labels: hourlyLabels,
      values: mpHourlyValues
    },
    manpowerMonthly: {
      ...baselineMhe.manpowerMonthly,
      labels: monthlyLabels,
      values: mpMonthlyValues
    },
    mheHourly: {
      ...baselineMhe.mheHourly,
      labels: hourlyLabels,
      values: mheHourlyValues
    },
    mheMonthly: {
      ...baselineMhe.mheMonthly,
      labels: monthlyLabels,
      values: mheMonthlyValues
    },
    productionHourly: {
      ...baselineMhe.productionHourly,
      labels: hourlyLabels,
      values: prodHourlyValues
    },
    productionMonthly: {
      ...baselineMhe.productionMonthly,
      labels: monthlyLabels,
      values: prodMonthlyValues
    }
  };
}

/**
 * Build filtered Planner view rows, dynamic MHE calculations, and summary KPIs
 */
export function getFilteredPlannerData(filters = {}) {
  const norm = normalizeFilters(filters);
  const plannerCfg = getPlannerConfig();
  const activeFormula = plannerCfg.mheFormula || DEFAULT_MHE_FORMULA;

  const stations = BASE_PLANNER_STATIONS
    .filter(s => (norm.shift === 'All Shifts' || s.shift === norm.shift))
    .filter(s => (norm.division === 'All Divisions' || s.division === norm.division))
    .map((s, idx) => {
      const targetScale = norm.isBaseline ? 1 : getDateFactor(`pl-t-${idx}`, norm, 0.08);
      const actualScale = norm.isBaseline ? 1 : getDateFactor(`pl-a-${idx}`, norm, 0.1);
      const override = getStationPlanOverride(norm.dateStr, s.shift, s.line);

      const defaultTarget = s.target === 0 ? 0 : Math.max(1, Math.round(s.target * targetScale));
      const defaultPlanMp = Math.max(1, Math.round(s.planMp * targetScale));

      const target = override ? override.target : defaultTarget;
      const planMp = override ? override.planMp : defaultPlanMp;

      const baseRatio = s.target > 0 ? s.actual / s.target : 1;
      const actual = target === 0 ? 0 : Math.max(0, Math.round(target * baseRatio * (norm.isBaseline ? 1 : actualScale / targetScale)));
      const presentMp = Math.max(0, Math.round(s.presentMp * actualScale));

      const targetCalc = calculateMhe({
        manpower: planMp,
        engines: target,
        shiftHours: 8,
        formula: activeFormula
      });
      const actualCalc = calculateMhe({
        manpower: presentMp,
        engines: actual,
        shiftHours: 8,
        formula: activeFormula
      });

      let status = 'On Track';
      if (target > 0) {
        const ratio = actual / target;
        if (ratio >= 1) status = 'Completed';
        else if (ratio < 0.92) status = 'Lagging';
      } else {
        const mpRatio = planMp > 0 ? presentMp / planMp : 1;
        if (mpRatio >= 1) status = 'Completed';
        else if (mpRatio < 0.9) status = 'Lagging';
      }

      return {
        ...s,
        target,
        actual,
        planMp,
        presentMp,
        plannedManhours: planMp * 8,
        actualManhours: presentMp * 8,
        targetMhe: targetCalc.mhe,
        displayTargetMhe: targetCalc.displayMhe,
        actualMhe: actualCalc.mhe,
        displayActualMhe: actualCalc.displayMhe,
        zeroProduction: actualCalc.zeroDivision,
        status
      };
    });

  const plannedEngines = stations.reduce((sum, s) => sum + s.target, 0);
  const actualEngines = stations.reduce((sum, s) => sum + s.actual, 0);
  const totalManpower = stations.reduce((sum, s) => sum + s.presentMp, 0);
  const plannedMp = stations.reduce((sum, s) => sum + s.planMp, 0);

  // Aggregate actual MHE across stations (handles 0 total engines cleanly)
  const overallActualCalc = calculateMhe({
    manpower: totalManpower,
    engines: actualEngines,
    shiftHours: 8,
    formula: activeFormula
  });

  const efficiency = plannedEngines > 0
    ? ((actualEngines / plannedEngines) * 100).toFixed(1)
    : (plannedMp > 0 ? ((totalManpower / plannedMp) * 100).toFixed(1) : '0.0');

  return {
    stations,
    config: {
      mheFormula: activeFormula,
      plannedMhe: plannerCfg.plannedMhe
    },
    workingDays: buildMonthWorkingDays(norm.year, norm.month),
    monthMonthlyPlan: getMonthlyDailyPlan(norm.year, norm.month, norm.division, norm.shift),
    summary: {
      plannedEngines,
      actualEngines,
      plannedMhe: `${plannerCfg.plannedMhe.toFixed(2)} hrs`,
      actualMhe: overallActualCalc.zeroDivision ? 'N/A (0 Eng)' : `${overallActualCalc.displayMhe} hrs`,
      totalManpower,
      efficiency: `${efficiency}%`
    }
  };
}
