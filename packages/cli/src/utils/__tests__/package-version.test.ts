import { getCliVersion } from '../package-version';

const { version } = require('../../../package.json');

test('getCliVersion returns the version from the CLI package.json', () => {
  expect(getCliVersion()).toBe(version);
});

test('getCliVersion returns undefined when no CLI package.json is found', () => {
  expect(getCliVersion('/')).toBeUndefined();
});
