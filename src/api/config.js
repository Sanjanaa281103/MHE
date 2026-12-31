/**
 * ============================================================================
 * API CONFIGURATION MODULE
 * ============================================================================
 * 
 * HOW TO SWITCH FROM DUMMY DATA TO YOUR REAL BACKEND API:
 * 
 * 1. Change `USE_MOCK_DATA: false` below.
 * 2. Set `API_BASE_URL` to your backend server URL (e.g., 'https://api.yourdomain.com/v1').
 * 3. Adjust endpoint paths in `ENDPOINTS` if your backend uses different routes.
 * 4. That's all! The dashboard charts will immediately fetch and display your live API data!
 * 
 * Note: You can also toggle this dynamically in the UI using the "API Settings" button!
 */

export const API_CONFIG = {
  // Set to FALSE when you are ready to connect your real API!
  USE_MOCK_DATA: true,

  // Replace this with your actual backend server base URL:
  API_BASE_URL: 'http://localhost:5000/api',

  // Timeout in milliseconds for API requests
  TIMEOUT_MS: 8000,

  // Default headers (add auth tokens, bearer tokens, or custom headers here)
  HEADERS: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
    // 'Authorization': 'Bearer YOUR_TOKEN_HERE',
  },

  // API Endpoints for each widget/chart
  ENDPOINTS: {
    // 1. Home Dashboard Endpoints
    DEPT_EMPLOYEES: '/dashboard/dept-employees',
    GENDER_SPLIT: '/dashboard/gender-split',
    SECTION_WISE_PA: '/dashboard/section-wise-pa',
    EMPLOYEE_TYPE_DISTRIBUTION: '/dashboard/employee-types',
    ABSENTEEISM: '/dashboard/absenteeism',
    ATTRITION: '/dashboard/attrition',

    // 2. MHE Dashboard Endpoints
    MP_HOURLY: '/mhe/mp-hourly',
    MANPOWER_MONTHLY: '/mhe/manpower-monthly',
    MHE_HOURLY: '/mhe/hourly',
    MHE_MONTHLY: '/mhe/monthly',
    PRODUCTION_HOURLY: '/mhe/production-hourly',
    PRODUCTION_MONTHLY: '/mhe/production-monthly',

    // 3. Planner Screen (SQL DB Plan Data)
    PLANNER_PLAN: '/planner/plan',

    // Combined single endpoint (if your backend returns all data in one call):
    FULL_DASHBOARD: '/dashboard/full'
  }
};

/**
 * Helper to get current active configuration (allows runtime override via UI)
 */
export function getApiConfig() {
  const localOverride = localStorage.getItem('MHE_API_CONFIG');
  if (localOverride) {
    try {
      const parsed = JSON.parse(localOverride);
      return { ...API_CONFIG, ...parsed };
    } catch (e) {
      console.warn('Failed to parse local API override:', e);
    }
  }
  return API_CONFIG;
}

/**
 * Helper to update runtime API configuration
 */
export function saveApiConfig(newConfig) {
  const current = getApiConfig();
  const merged = { ...current, ...newConfig };
  localStorage.setItem('MHE_API_CONFIG', JSON.stringify(merged));
  window.dispatchEvent(new CustomEvent('api-config-changed', { detail: merged }));
  return merged;
}
