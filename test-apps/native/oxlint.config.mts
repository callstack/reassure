import reactNative from '@callstack/oxlint-preset/react-native';
import { defineConfig } from 'oxlint';

const testFunctions = ['test', 'it', 'describe'];
const FOCUSED = 'Unexpected focused test.';
const DISABLED = 'Disabled test.';

export default defineConfig({
  extends: [reactNative],
  env: reactNative.env,
  ignorePatterns: ['android/**', 'ios/**'],
  rules: {
    'no-excuses/no-comments': ['error', { jsdoc: 'exported' }],
  },
  overrides: [
    {
      files: ['**/*.perf.{js,ts,tsx}'],
      rules: {
        'no-restricted-properties': [
          'error',
          ...testFunctions.map(object => ({ object, property: 'only', message: FOCUSED })),
          ...testFunctions.map(object => ({ object, property: 'skip', message: DISABLED })),
        ],
        'no-restricted-globals': [
          'error',
          ...['fit', 'fdescribe'].map(name => ({ name, message: FOCUSED })),
          ...['xit', 'xtest', 'xdescribe'].map(name => ({ name, message: DISABLED })),
        ],
      },
    },
    {
      files: ['*.config.js'],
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
