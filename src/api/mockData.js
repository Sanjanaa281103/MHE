/**
 * Dummy Mock Dataset Source
 * Loaded directly from the JSON dataset file (`src/data/dummyData.json`).
 * This serves as the single source of truth for all dummy test data.
 */

import dummyData from '../data/dummyData.json';

export const mockDashboardData = {
  filters: dummyData.filters,
  deptEmployees: dummyData.home.deptEmployees,
  genderSplit: dummyData.home.genderSplit,
  sectionWisePA: dummyData.home.sectionWisePA,
  employeeTypeDistribution: dummyData.home.employeeTypeDistribution,
  absenteeism: dummyData.home.absenteeism,
  attrition: dummyData.home.attrition,
  mheView: dummyData.mhe,
  raw: dummyData
};

export default mockDashboardData;
