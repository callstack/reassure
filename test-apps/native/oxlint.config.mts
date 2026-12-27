import reactNative from '@callstack/oxlint-preset/react-native';
import { defineConfig } from 'oxlint';

export default defineConfig({
  extends: [reactNative],
  env: reactNative.env,
  ignorePatterns: ['android/**', 'ios/**'],
  rules: {
    'no-excuses/no-comments': ['error', { jsdoc: 'exported' }],
  },
  overrides: [
    {
      files: ['**/__perf__/**/*.{js,jsx,ts,tsx}', '**/*.{perf,perf-test}.{js,jsx,ts,tsx}'],
      env: { jest: true },
      rules: {
        'no-only-tests/no-only-tests': [
          'error',
          { focus: ['only', 'skip'], functions: ['fit', 'fdescribe', 'xit', 'xtest', 'xdescribe'] },
        ],
      },
    },
    {
      files: ['metro.config.js'],
      rules: {
        'typescript/no-require-imports': 'off',
      },
    },
    {
      files: ['src/RedundantRenders.perf.tsx', 'src/SlowList.tsx'],
      rules: {
        'react/set-state-in-effect': 'off',
        'react-doctor/no-adjust-state-on-prop-change': 'off',
        'react-doctor/no-chain-state-updates': 'off',
      },
    },
  ],
});
