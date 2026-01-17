module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  collectCoverageFrom: [
    'src/**/*.js',
    'chatbot-widget/**/*.js',
    '!src/server.js',
    '!**/node_modules/**'
  ],
  verbose: true,
  testTimeout: 30000,
  // Handle ES modules in dependencies
  transformIgnorePatterns: [
    'node_modules/(?!(@exodus/bytes|html-encoding-sniffer|jsdom)/)'
  ],
  // Set up test environment for DOM testing
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js']
};