import reactNative from '@callstack/oxlint-preset/react-native';
import { defineConfig } from 'oxlint';

const testFunctions = ['test', 'it', 'describe'];
const FOCUSED = 'Unexpected focused test.';
const DISABLED = 'Disabled test.';

type RestrictedGlobal = string | { name: string; message?: string };

const presetRestrictedGlobals = getPresetRestrictedGlobals();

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
        'no-restricted-properties': [
          'error',
          ...testFunctions.map(object => ({ object, property: 'only', message: FOCUSED })),
          ...testFunctions.map(object => ({ object, property: 'skip', message: DISABLED })),
        ],
        'no-restricted-globals': [
          'error',
          {
            ...presetRestrictedGlobals,
            globals: [
              ...presetRestrictedGlobals.globals,
              ...['fit', 'fdescribe'].map(name => ({ name, message: FOCUSED })),
              ...['xit', 'xtest', 'xdescribe'].map(name => ({ name, message: DISABLED })),
            ],
          },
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

function getPresetRestrictedGlobals() {
  const rule = reactNative.rules?.['no-restricted-globals'];
  const options: unknown = Array.isArray(rule) ? rule[1] : undefined;
  if (!hasGlobals(options)) {
    throw new Error('The `no-restricted-globals` options of the preset have an unknown format.');
  }

  return options;
}

function hasGlobals(options: unknown): options is { globals: RestrictedGlobal[] } {
  return typeof options === 'object' && options !== null && 'globals' in options && Array.isArray(options.globals);
}
