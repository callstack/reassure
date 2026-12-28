import * as path from 'node:path';

const NATIVE_MODULE_PATH = path.resolve(
  __dirname,
  `../../prebuilds/${process.platform}-${process.arch}/instruction_counter.node`
);

type NativeMock = { threadInstructions: () => number; backend: () => string };

function loadWithNative(native: NativeMock | (() => never)) {
  jest.resetModules();
  jest.doMock(NATIVE_MODULE_PATH, typeof native === 'function' ? native : () => native, { virtual: true });
  return jest.requireActual<typeof import('../index')>('../index');
}

function countingNative(instructionsPerRead: number): NativeMock {
  let instructions = 0;
  return {
    threadInstructions: () => (instructions += instructionsPerRead),
    backend: () => 'test:mock',
  };
}

const originalPlatform = process.platform;

function setPlatform(platform: NodeJS.Platform) {
  Object.defineProperty(process, 'platform', { value: platform });
}

afterEach(() => {
  setPlatform(originalPlatform);
});

test('checkInstructionCounter passes when the counter counts the check loop', () => {
  const { checkInstructionCounter } = loadWithNative(countingNative(5_000_000));

  expect(checkInstructionCounter()).toEqual({
    backend: 'test:mock',
    details: 'check loop: 5000000, 5000000 instructions',
  });
});

test('checkInstructionCounter fails when the counter opens but always reads 0', () => {
  const { checkInstructionCounter } = loadWithNative(countingNative(0));

  expect(() => checkInstructionCounter()).toThrow(/does not count/);
});

test('checkInstructionCounter explains perf_event_paranoid when Linux refuses access', () => {
  setPlatform('linux');
  const { checkInstructionCounter } = loadWithNative({
    threadInstructions: () => {
      throw new Error('perf_event_open failed: Permission denied (errno 13)');
    },
    backend: () => 'linux:perf_event_open',
  });

  expect(() => checkInstructionCounter()).toThrow(/perf_event_paranoid/);
});

test('checkInstructionCounter says when the machine has no counter', () => {
  setPlatform('linux');
  const { checkInstructionCounter } = loadWithNative({
    threadInstructions: () => {
      throw new Error('perf_event_open failed: No such file or directory (errno 2)');
    },
    backend: () => 'linux:perf_event_open',
  });

  expect(() => checkInstructionCounter()).toThrow(/no hardware instruction counter/);
});

test('getInstructionCounter names the supported platforms when there is no binary', () => {
  const { getInstructionCounter, InstructionCounterError } = loadWithNative(() => {
    throw new Error('Cannot find module');
  });

  expect(() => getInstructionCounter()).toThrow(InstructionCounterError);
  expect(() => getInstructionCounter()).toThrow(/Prebuilt binaries exist for/);
});

// External fact: many virtual machines have no working hardware counters.
const describeOnHardware = process.env.REASSURE_TEST_HARDWARE_COUNTER ? describe : describe.skip;

describeOnHardware('real hardware counter', () => {
  test('counts about twice the instructions for twice the work', () => {
    jest.resetModules();
    jest.dontMock(NATIVE_MODULE_PATH);
    const { getInstructionCounter } = jest.requireActual<typeof import('../index')>('../index');
    const counter = getInstructionCounter();

    const countLoop = (iterations: number) => {
      const start = counter.readThreadInstructions();
      let value = 0;
      for (let index = 0; index < iterations; index += 1) {
        value = (value * 31 + index) % 1_000_003;
      }
      return { instructions: counter.readThreadInstructions() - start, value };
    };

    countLoop(1_000_000);
    const single = countLoop(1_000_000).instructions;
    const double = countLoop(2_000_000).instructions;

    expect(double / single).toBeGreaterThan(1.8);
    expect(double / single).toBeLessThan(2.2);
  });
});
