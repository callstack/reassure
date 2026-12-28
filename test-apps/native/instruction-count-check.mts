import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

interface ComparedEntry {
  name: string;
  durationDiff: number;
  relativeDurationDiff: number;
  isDurationDiffSignificant: boolean;
}

interface ComparisonOutput {
  mode: string;
  significant: ComparedEntry[];
  meaningless: ComparedEntry[];
}

const KNOWN_SLOWDOWN_PERCENT = 8;
const SLOWED_DOWN_SCENARIOS = ['slowed down async function', 'slowed down function', 'slowed down render'];

function measure(args: string[], env: NodeJS.ProcessEnv = {}) {
  const { status } = spawnSync(
    'pnpm',
    ['exec', 'reassure', '--mode', 'instruction-count', '--testMatch', '**/*.perf.tsx', '**/*.check.tsx', ...args],
    { stdio: 'inherit', env: { ...process.env, ...env } },
  );
  if (status !== 0) {
    throw new Error(`Reassure failed with exit code ${String(status)}`);
  }
}

function compareWithBaseline(title: string, env?: NodeJS.ProcessEnv): ComparisonOutput {
  measure([], env);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `# ${title}\n\n${readFileSync('.reassure/output.md', 'utf8')}\n\n`);
  }
  // oxlint-disable-next-line typescript/no-unsafe-return -- the script reads what Reassure has just written
  return JSON.parse(readFileSync('.reassure/output.json', 'utf8'));
}

function printChanges(title: string, { significant, meaningless }: ComparisonOutput) {
  process.stdout.write(`\n${title}\n`);
  for (const { name, relativeDurationDiff, isDurationDiffSignificant } of [...significant, ...meaningless]) {
    process.stdout.write(
      `${isDurationDiffSignificant ? '!' : ' '} ${(relativeDurationDiff * 100).toFixed(3)}% ${name}\n`,
    );
  }
}

function assertSignificant(title: string, result: ComparisonOutput, expectedNames: string[]) {
  const slowerNames = result.significant.filter(entry => entry.durationDiff > 0).map(entry => entry.name);
  const isExpected =
    result.mode === 'instruction-count' &&
    result.significant.length === slowerNames.length &&
    JSON.stringify(slowerNames.sort()) === JSON.stringify(expectedNames);
  if (!isExpected) {
    process.stderr.write(
      `❌ ${title}: expected slower [${expectedNames.join(', ')}], got [${slowerNames.join(', ')}]\n`,
    );
    process.exitCode = 1;
  }
}

measure(['--baseline']);
const sameCode = compareWithBaseline('Same code');
const slowdown = compareWithBaseline(`Known slowdown: ${KNOWN_SLOWDOWN_PERCENT}%`, {
  KNOWN_SLOWDOWN_PERCENT: String(KNOWN_SLOWDOWN_PERCENT),
});

printChanges('Same code', sameCode);
printChanges(`Known slowdown: ${KNOWN_SLOWDOWN_PERCENT}%`, slowdown);
assertSignificant('Same code', sameCode, []);
assertSignificant('Known slowdown', slowdown, SLOWED_DOWN_SCENARIOS);
