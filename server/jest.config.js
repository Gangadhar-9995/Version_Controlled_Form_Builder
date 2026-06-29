export default {
  testEnvironment: 'node',
  setupFiles: ['<rootDir>/tests/setupEnv.js'],
  collectCoverageFrom: ['src/services/**/*.js', '!src/services/auditService.js'],
  coverageDirectory: 'coverage',
  testTimeout: 120000,
};
