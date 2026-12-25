/**
 * Build options shared by all packages. This file is JavaScript, because Node.js loads the configs directly.
 *
 * @type {import('tsdown').UserConfig}
 */
export const baseConfig = {
  entry: ['src/index.ts'],
  outDir: 'lib',
  format: ['cjs', 'esm'],
  platform: 'node',
  target: 'node22.12',
  // Emit `.js` for CommonJS and `.mjs` for ESM
  fixedExtension: false,
  // Keep one output file per source file, because `init` finds its templates relative to its own file
  unbundle: true,
  sourcemap: true,
  dts: true,
  tsconfig: 'tsconfig.build.json',
  // Never bundle imports. Testing libraries are optional, and users install them.
  deps: { neverBundle: true },
};
