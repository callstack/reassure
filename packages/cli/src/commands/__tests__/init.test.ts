import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CI_SCRIPT_TEMPLATE, DANGERFILE_TEMPLATE, GITIGNORE_TEMPLATE } from '../../templates';
import { run } from '../init';

jest.mock('@callstack/reassure-logger', () => ({
  ...jest.requireActual('@callstack/reassure-logger'),
  log: jest.fn(),
  color: jest.fn(),
  progress: jest.fn(),
  clearLine: jest.fn(),
}));

const OWNER_EXECUTE_BIT = 0o100;
const EXPECTED_EXECUTE_BIT = process.platform === 'win32' ? 0 : OWNER_EXECUTE_BIT;

describe('init command', () => {
  const originalCwd = process.cwd();
  const options = { silent: true, verbose: false };
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'reassure-init-'));
    process.chdir(tempDir);
  });

  afterEach(() => {
    process.chdir(originalCwd);
    rmSync(tempDir, { recursive: true, force: true });
  });

  test('creates the CI script, dangerfile and .gitignore in an empty project', () => {
    run(options);

    expect(readFileSync('reassure-tests.sh', 'utf8')).toBe(CI_SCRIPT_TEMPLATE);
    expect(statSync('reassure-tests.sh').mode & OWNER_EXECUTE_BIT).toBe(EXPECTED_EXECUTE_BIT);
    expect(readFileSync('dangerfile.js', 'utf8')).toBe(DANGERFILE_TEMPLATE);
    expect(readFileSync('.gitignore', 'utf8')).toBe(GITIGNORE_TEMPLATE);
  });

  test('appends the .reassure entry to an existing .gitignore', () => {
    writeFileSync('.gitignore', 'node_modules\n');

    run(options);

    expect(readFileSync('.gitignore', 'utf8')).toBe(`node_modules\n${GITIGNORE_TEMPLATE}`);
  });

  test('starts a new line when the existing .gitignore does not end with a newline', () => {
    writeFileSync('.gitignore', 'node_modules');

    run(options);

    expect(readFileSync('.gitignore', 'utf8')).toBe(`node_modules\n${GITIGNORE_TEMPLATE}`);
  });

  test('appends the .reassure entry to an empty .gitignore without a leading blank line', () => {
    writeFileSync('.gitignore', '');

    run(options);

    expect(readFileSync('.gitignore', 'utf8')).toBe(GITIGNORE_TEMPLATE);
  });

  test('keeps existing files that already contain Reassure setup', () => {
    writeFileSync('reassure-tests.sh', 'custom script');
    writeFileSync('dangerfile.js', 'custom dangerReassure dangerfile');
    writeFileSync('.gitignore', '.reassure\n');

    run(options);

    expect(readFileSync('reassure-tests.sh', 'utf8')).toBe('custom script');
    expect(readFileSync('dangerfile.js', 'utf8')).toBe('custom dangerReassure dangerfile');
    expect(readFileSync('.gitignore', 'utf8')).toBe('.reassure\n');
  });

  test.each(['.reassure/', '/.reassure', ' .reassure ', 'node_modules\r\n.reassure\r\n'])(
    'keeps a .gitignore that already ignores .reassure as %j',
    (content) => {
      writeFileSync('.gitignore', content);

      run(options);

      expect(readFileSync('.gitignore', 'utf8')).toBe(content);
    }
  );

  test.each(['# TODO add .reassure later\n', '.reassure-old/\n', '.reassure/output.json\n'])(
    'appends the .reassure entry to a .gitignore that only mentions it as %j',
    (content) => {
      writeFileSync('.gitignore', content);

      run(options);

      expect(readFileSync('.gitignore', 'utf8')).toBe(`${content}${GITIGNORE_TEMPLATE}`);
    }
  );

  test('creates a fallback dangerfile when the existing one only mentions reassure', () => {
    writeFileSync('dangerfile.js', "message('see .reassure/output.md');");

    run(options);

    expect(readFileSync('dangerfile-reassure.js', 'utf8')).toBe(DANGERFILE_TEMPLATE);
  });

  test.each([
    ['dangerfile.js', 'dangerfile-reassure.js'],
    ['dangerfile.ts', 'dangerfile-reassure.ts'],
  ])('creates a fallback dangerfile next to an existing %s without Reassure code', (existingFile, fallbackFile) => {
    writeFileSync(existingFile, "message('hi');");

    run(options);

    expect(readFileSync(existingFile, 'utf8')).toBe("message('hi');");
    expect(readFileSync(fallbackFile, 'utf8')).toBe(DANGERFILE_TEMPLATE);
  });

  test('does not overwrite an existing fallback dangerfile', () => {
    writeFileSync('dangerfile.js', "message('hi');");
    writeFileSync('dangerfile-reassure.js', 'merge in progress');

    run(options);

    expect(readFileSync('dangerfile-reassure.js', 'utf8')).toBe('merge in progress');
  });
});
