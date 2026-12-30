/** @type {import('jest').Config} */
const config = {
  testEnvironment: 'jsdom',
  setupFiles: ['<rootDir>/jest.setup.tsx'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
  },
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}', '**/*.test.{ts,tsx}'],
  transformIgnorePatterns: [
    '/node_modules/(?!(@testing-library|@wasm-fmt|react-markdown|remark-[^/]*|rehype-[^/]*|unified|unist-util-[^/]*|bail|is-plain-obj|trough|micromark[^/]*|decode-named-character-reference|character-entities|property-information|comma-separated-tokens|space-separated-tokens|devlop|ccount|markdown-table|escape-string-regexp|longest-streak|zwitch|estree-util-[^/]*|html-url-attributes|vfile[^/]*|trim-lines|hast-util-[^/]*|mdast-util-[^/]*)/)',
  ],
};

// next/jest puts a pattern of its own in front that leaves every package
// untransformed, so the list above has to be set again after it.
module.exports = async () => ({
  ...(await require('next/jest')({ dir: './' })(config)()),
  transformIgnorePatterns: config.transformIgnorePatterns,
});
