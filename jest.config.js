module.exports = {
  testEnvironment: 'node',
  // Every controller/middleware imports the Prisma models via '../models'
  // (they all live one directory below src/) — redirect that single
  // specifier to the in-memory test double so no test ever touches the
  // real, remote, shared database.
  moduleNameMapper: {
    '^\\.\\./models$': '<rootDir>/tests/helpers/mockModels.js',
    '^uuid$': '<rootDir>/tests/helpers/uuidStub.js'
  },
  testMatch: ['**/tests/**/*.test.js'],
  clearMocks: true
};
