import { defineConfig } from 'tsdown';
import { baseConfig } from '../../tsdown.base.mjs';

export default defineConfig({
  ...baseConfig,
  entry: ['src/index.ts', 'src/bin.ts'],
  copy: [{ from: 'src/templates', to: 'lib' }],
});
