/**
 * Data Service Layer
 * Seamlessly abstracts dummy data and live backend API requests.
 */

import { getApiConfig } from './config.js';
import { mockDashboardData } from './mockData.js';
import {
  getFilteredDeptEmployees,
  getFilteredGenderSplit,
  getFilteredSectionWisePA,
  getFilteredEmployeeTypes,
  getFilteredAbsenteeism,
  getFilteredAttrition,
  getFilteredMheData,
  getFilteredPlannerData
} from './filterEngine.js';
import {
  savePlannerConfig,
  saveStationOverrides,
  saveMonthlyDailyPlan
} from './plannerStore.js';

/**
 * Generic request handler with timeout and error handling
 */
async function requestApi(endpoint, params = {}) {
  const config = getApiConfig();
  const url = new URL(`${config.API_BASE_URL}${endpoint}`);
  
  // Append filter query params
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null) {
      url.searchParams.append(key, val);
    }
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.TIMEOUT_MS || 8000);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: config.HEADERS,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();
    return { success: true, data, source: 'LIVE_API' };
  } catch (error) {
    clearTimeout(timeoutId);
    console.error(`[DataService] Failed to fetch from ${endpoint}:`, error);
    return {
      success: false,
      error: error.message,
      source: 'ERROR'
    };
  }
}

/**
 * Service API methods
 */
export const dataService = {
  /**
   * 0. Get Filters Configuration (date, shifts, divisions)
   */
  async getFilters() {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: mockDashboardData.filters, source: 'MOCK_DATA' };
    }
    const res = await requestApi('/dashboard/filters');
    if (res.success) return res;
    return { success: true, data: mockDashboardData.filters, source: 'FALLBACK_MOCK' };
  },

  /**
   * 1. Get Dept. Employee Details (Stacked Breakdown)
   */
  async getDeptEmployees(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredDeptEmployees(filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.DEPT_EMPLOYEES, filters);
    if (res.success) return res;

    // Fallback to mock data with warning if backend isn't reached
    console.warn('[DataService] API call failed, falling back to mock data for Dept Employees');
    return { success: true, data: getFilteredDeptEmployees(filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * 2. Get Gender Split
   */
  async getGenderSplit(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredGenderSplit(filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.GENDER_SPLIT, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredGenderSplit(filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * 3. Get Section-Wise Planned vs Actual Manpower
   */
  async getSectionWisePA(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredSectionWisePA(mockDashboardData.sectionWisePA, filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.SECTION_WISE_PA, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredSectionWisePA(mockDashboardData.sectionWisePA, filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * 4. Get Employee Type Distribution
   */
  async getEmployeeTypeDistribution(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredEmployeeTypes(mockDashboardData.employeeTypeDistribution, filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.EMPLOYEE_TYPE_DISTRIBUTION, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredEmployeeTypes(mockDashboardData.employeeTypeDistribution, filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * 5. Get Absenteeism Gauge Data
   */
  async getAbsenteeism(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredAbsenteeism(mockDashboardData.absenteeism, filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.ABSENTEEISM, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredAbsenteeism(mockDashboardData.absenteeism, filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * 6. Get Attrition Gauge Data
   */
  async getAttrition(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredAttrition(mockDashboardData.attrition, filters), source: 'MOCK_DATA' };
    }

    const res = await requestApi(config.ENDPOINTS.ATTRITION, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredAttrition(mockDashboardData.attrition, filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * Fetch all Home dashboard data in parallel
   */
  async getHomeDashboardData(filters = {}) {
    const [
      deptEmployees,
      genderSplit,
      sectionWisePA,
      employeeTypeDistribution,
      absenteeism,
      attrition
    ] = await Promise.all([
      this.getDeptEmployees(filters),
      this.getGenderSplit(filters),
      this.getSectionWisePA(filters),
      this.getEmployeeTypeDistribution(filters),
      this.getAbsenteeism(filters),
      this.getAttrition(filters)
    ]);

    return {
      deptEmployees: deptEmployees.data,
      genderSplit: genderSplit.data,
      sectionWisePA: sectionWisePA.data,
      employeeTypeDistribution: employeeTypeDistribution.data,
      absenteeism: absenteeism.data,
      attrition: attrition.data,
      source: getApiConfig().USE_MOCK_DATA ? 'MOCK_DATA' : 'LIVE_API'
    };
  },

  /**
   * Fetch all MHE Dashboard charts data
   */
  async getMheDashboardData(filters = {}) {
    const config = getApiConfig();
    const filteredMockMhe = getFilteredMheData(mockDashboardData.mheView, filters);

    if (config.USE_MOCK_DATA) {
      return {
        ...filteredMockMhe,
        source: 'MOCK_DATA'
      };
    }

    // When live API is enabled, fetch MHE endpoints
    try {
      const [mpH, mpM, mheH, mheM, prodH, prodM] = await Promise.all([
        requestApi(config.ENDPOINTS.MP_HOURLY, filters),
        requestApi(config.ENDPOINTS.MANPOWER_MONTHLY, filters),
        requestApi(config.ENDPOINTS.MHE_HOURLY, filters),
        requestApi(config.ENDPOINTS.MHE_MONTHLY, filters),
        requestApi(config.ENDPOINTS.PRODUCTION_HOURLY, filters),
        requestApi(config.ENDPOINTS.PRODUCTION_MONTHLY, filters),
      ]);

      return {
        mpHourly: mpH.success ? mpH.data : filteredMockMhe.mpHourly,
        manpowerMonthly: mpM.success ? mpM.data : filteredMockMhe.manpowerMonthly,
        mheHourly: mheH.success ? mheH.data : filteredMockMhe.mheHourly,
        mheMonthly: mheM.success ? mheM.data : filteredMockMhe.mheMonthly,
        productionHourly: prodH.success ? prodH.data : filteredMockMhe.productionHourly,
        productionMonthly: prodM.success ? prodM.data : filteredMockMhe.productionMonthly,
        source: 'LIVE_API'
      };
    } catch (e) {
      console.warn('[DataService] Failed to load MHE data from API, using mock data:', e);
      return {
        ...filteredMockMhe,
        source: 'FALLBACK_MOCK',
        error: e.message
      };
    }
  },

  /**
   * Fetch Planner Plan & Station Data (SQL DB / Local Store)
   */
  async getPlannerPlan(filters = {}) {
    const config = getApiConfig();
    if (config.USE_MOCK_DATA) {
      return { success: true, data: getFilteredPlannerData(filters), source: 'MOCK_DATA' };
    }
    const res = await requestApi(config.ENDPOINTS.PLANNER_PLAN, filters);
    if (res.success) return res;
    return { success: true, data: getFilteredPlannerData(filters), source: 'FALLBACK_MOCK', error: res.error };
  },

  /**
   * Save Planner Config, Station Plans, or Month-wise Daily Manpower Plan
   */
  async savePlannerPlan(payload = {}) {
    const config = getApiConfig();

    if (payload.mheFormula !== undefined || payload.plannedMhe !== undefined) {
      const res = savePlannerConfig({
        mheFormula: payload.mheFormula,
        plannedMhe: payload.plannedMhe
      });
      if (!res.success) return res;
    }

    if (Array.isArray(payload.stationEntries) && payload.date) {
      saveStationOverrides(payload.date, payload.stationEntries);
    }

    if (payload.monthlyDailyPlan) {
      const { year, month, division, shift, dayMap } = payload.monthlyDailyPlan;
      saveMonthlyDailyPlan(year, month, division, shift, dayMap);
    }

    if (!config.USE_MOCK_DATA) {
      try {
        const resp = await fetch(`${config.API_BASE_URL}${config.ENDPOINTS.PLANNER_PLAN}`, {
          method: 'POST',
          headers: config.HEADERS,
          body: JSON.stringify(payload)
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        return { success: true, source: 'LIVE_API' };
      } catch (err) {
        console.warn('[DataService] Failed to save plan to Live API, saved locally:', err);
        return { success: true, source: 'LOCAL_FALLBACK', warning: err.message };
      }
    }

    return { success: true, source: 'MOCK_DATA' };
  }
};
