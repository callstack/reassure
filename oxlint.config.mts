import react from '@callstack/oxlint-preset/react';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [react],
  env: react.env,
  options: react.options,
  jsPlugins: ['eslint-plugin-n'],
  ignorePatterns: ['website/**', 'packages/**/lib/**', 'dangerfile.ts'],
  settings: {
    n: {
      convertPath: { 'src/**': ['^src', 'lib'] },
    },
  },
  rules: {
    'no-excuses/no-comments': ['error', { jsdoc: 'public', entries: ['packages/*/src/index.ts'] }],
    'n/no-extraneous-import': 'error',
    'n/no-unpublished-import': ['error', { ignoreTypeImport: true }],
    'n/no-unpublished-require': 'error',
  },
  overrides: [
    {
      files: ['packages/measure/src/testing-library.ts'],
      rules: {
        'n/no-unpublished-require': [
          'error',
          { allowModules: ['@testing-library/react', '@testing-library/react-native'] },
        ],
      },
    },
    {
      files: ['packages/cli/src/utils/node.ts'],
      rules: {
        'n/no-unpublished-require': ['error', { allowModules: ['jest'] }],
      },
    },
    {
      files: ['packages/cli/src/utils/instruction-counter.ts', 'packages/measure/src/instruction-clock.ts'],
      rules: {
        'n/no-unpublished-require': ['error', { allowModules: ['@callstack/reassure-instruction-counter'] }],
      },
    },
    {
      files: ['packages/reassure/src/bin/reassure.js'],
      rules: {
        'typescript/no-require-imports': 'off',
      },
    },
    {
      files: ['packages/**/__tests__/**', 'packages/**/*.{test,spec}.{ts,tsx}'],
      rules: {
        'n/no-unpublished-import': 'off',
        'n/no-unpublished-require': 'off',
      },
    },
  ],
});
