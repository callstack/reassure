import { stripVTControlCharacters } from 'node:util';
import { fireEvent, screen } from '@testing-library/react-native';
import * as React from 'react';
import { View, Text, Pressable } from 'react-native';
import { configure } from '../config';
import { buildUiToRender, measureRenders } from '../measure-renders';
import { setHasShownFlagsOutput } from '../output';

const errorsToIgnore = ['❌ Measure code is running under incorrect Node.js configuration.'];
const realConsole = jest.requireActual<Console>('console');

beforeEach(() => {
  setHasShownFlagsOutput(true);
  jest.mocked(realConsole.error).mockRestore?.();
});

afterEach(() => {
  configure({ testingLibrary: 'react-native' });
});

test('measureRenders run test given number of times', async () => {
  const scenario = jest.fn(() => Promise.resolve(null));
  const results = await measureRenders(<View />, { runs: 20, scenario, writeFile: false });
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(20);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(20);
  expect(results.counts).toHaveLength(20);
  expect(results.meanCount).toBe(1);
  expect(results.stdevCount).toBe(0);

  // Test is actually run 21 times = 20 runs + 1 warmup runs
  expect(scenario).toHaveBeenCalledTimes(21);
});

test('measureRenders applies "warmupRuns" option', async () => {
  const scenario = jest.fn(() => Promise.resolve(null));
  const results = await measureRenders(<View />, { runs: 10, scenario, writeFile: false });

  expect(scenario).toHaveBeenCalledTimes(11);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(10);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(10);
  expect(results.counts).toHaveLength(10);
  expect(results.meanCount).toBe(1);
  expect(results.stdevCount).toBe(0);
});

test('measureRenders executes setup and cleanup functions for each run', async () => {
  const scenario = jest.fn(() => Promise.resolve(null));
  const beforeFn = jest.fn();
  const afterFn = jest.fn();
  const results = await measureRenders(<View />, {
    runs: 10,
    warmupRuns: 1,
    scenario,
    writeFile: false,
    beforeEach: beforeFn,
    afterEach: afterFn,
  });

  expect(beforeFn).toHaveBeenCalledTimes(11);
  expect(scenario).toHaveBeenCalledTimes(11);
  expect(afterFn).toHaveBeenCalledTimes(11);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(10);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(10);
  expect(results.counts).toHaveLength(10);
});

test('measureRenders supports async custom render and cleanup functions', async () => {
  const calls: string[] = [];
  const render = jest.fn(() => {
    calls.push('render');
    return Promise.resolve({ toJSON: () => null });
  });
  const cleanup = jest.fn(() => {
    calls.push('cleanup');
    return Promise.resolve();
  });
  const scenario = jest.fn(() => {
    calls.push('scenario');
    return Promise.resolve();
  });

  configure({ testingLibrary: { render, cleanup } });

  await measureRenders(<View />, {
    runs: 1,
    warmupRuns: 0,
    scenario,
    writeFile: false,
  });

  expect(render).toHaveBeenCalledTimes(1);
  expect(scenario).toHaveBeenCalledTimes(1);
  expect(cleanup).toHaveBeenCalledTimes(1);
  expect(calls).toEqual(['render', 'scenario', 'cleanup']);
});

test('measureRenders should log error when running under incorrect node flags', async () => {
  jest.spyOn(realConsole, 'error').mockImplementation((message: string) => {
    if (!errorsToIgnore.some((error) => message.includes(error))) {
      realConsole.error(message);
    }
  });

  setHasShownFlagsOutput(false);
  const results = await measureRenders(<View />, { runs: 1, writeFile: false });

  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(1);
  const consoleErrorCalls = jest.mocked(realConsole.error).mock.calls;
  expect(stripVTControlCharacters(consoleErrorCalls[0][0])).toMatchInlineSnapshot(`
    "❌ Measure code is running under incorrect Node.js configuration.
    Performance test code should be run in Jest with certain Node.js flags to increase measurements stability.
    Make sure you use the Reassure CLI and run it using "reassure" command."
  `);
});

function IgnoreChildren(_: React.PropsWithChildren) {
  return <View />;
}

test('measureRenders does not measure wrapper execution', async () => {
  const results = await measureRenders(<View />, { wrapper: IgnoreChildren, writeFile: false });
  expect(results.counts).toHaveLength(10);
  // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
  expect(results.runs).toBe(10);
  expect(results.durations.length + (results.outlierDurations?.length ?? 0)).toBe(10);
  expect(results.meanDuration).toBe(0);
  expect(results.meanCount).toBe(0);
  expect(results.stdevDuration).toBe(0);
  expect(results.stdevCount).toBe(0);
});

const Regular = () => {
  const [count, setCount] = React.useState(0);

  return (
    <View>
      <Pressable onPress={() => setCount((c) => c + 1)}>
        <Text>Increment</Text>
      </Pressable>

      <Text>Count: ${count}</Text>
    </View>
  );
};

test('measureRenders correctly measures regular renders', async () => {
  const scenario = async () => {
    await fireEvent.press(screen.getByText('Increment'));
  };

  const results = await measureRenders(<Regular />, { scenario, writeFile: false });
  expect(results.issues.initialUpdateCount).toBe(0);
  expect(results.issues.redundantUpdates).toEqual([]);
});

const InitialUpdates = ({ updateCount }: { updateCount: number }) => {
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    if (count < updateCount) {
      setCount((c) => c + 1);
    }
  }, [count, updateCount]);

  return (
    <View>
      <Text>Count: ${count}</Text>
    </View>
  );
};

test('measureRenders detects redundant initial renders', async () => {
  const results = await measureRenders(<InitialUpdates updateCount={1} />, { writeFile: false });
  expect(results.issues.initialUpdateCount).toBe(1);
  expect(results.issues.redundantUpdates).toEqual([]);
});

test('measureRenders detects multiple redundant initial renders', async () => {
  const results = await measureRenders(<InitialUpdates updateCount={5} />, { writeFile: false });
  expect(results.issues.initialUpdateCount).toBe(5);
  expect(results.issues.redundantUpdates).toEqual([]);
});

const RenderIssues = () => {
  const [count, setCount] = React.useState(0);
  const [, forceRender] = React.useState(0);

  return (
    <View>
      <Pressable onPress={() => forceRender((c) => c + 1)}>
        <Text>Redundant</Text>
      </Pressable>
      <Pressable onPress={() => setCount((c) => c + 1)}>
        <Text>Valid</Text>
      </Pressable>

      <Text>Visible: {count}</Text>
    </View>
  );
};

test('measureRenders detects redundant updates', async () => {
  const scenario = async () => {
    await fireEvent.press(screen.getByText('Redundant'));
  };

  const results = await measureRenders(<RenderIssues />, { scenario, writeFile: false });
  expect(results.issues.redundantUpdates).toEqual([1]);
  expect(results.issues.initialUpdateCount).toBe(0);
});

test('measureRenders detects multiple redundant updates', async () => {
  const scenario = async () => {
    await fireEvent.press(screen.getByText('Redundant'));
    await fireEvent.press(screen.getByText('Valid'));
    await fireEvent.press(screen.getByText('Redundant'));
  };

  const results = await measureRenders(<RenderIssues />, { scenario, writeFile: false });
  expect(results.issues.redundantUpdates).toEqual([1, 3]);
  expect(results.issues.initialUpdateCount).toBe(0);
});

function Wrapper({ children }: React.PropsWithChildren) {
  return <View testID="wrapper">{children}</View>;
}

test('buildUiToRender wraps ui with wrapper', () => {
  const ui = <View testID="ui" />;
  const onRender = jest.fn();
  const result = buildUiToRender(ui, onRender, Wrapper);
  expect(result).toMatchInlineSnapshot(`
    <Wrapper>
      <UNDEFINED
        id="REASSURE_ROOT"
        onRender={[MockFunction]}
      >
        <View
          testID="ui"
        />
      </UNDEFINED>
    </Wrapper>
  `);
});

test('buildUiToRender does not wrap when no wrapper is passed', () => {
  const ui = <View testID="ui" />;
  const onRender = jest.fn();
  const result = buildUiToRender(ui, onRender);
  expect(result).toMatchInlineSnapshot(`
    <UNDEFINED
      id="REASSURE_ROOT"
      onRender={[MockFunction]}
    >
      <View
        testID="ui"
      />
    </UNDEFINED>
  `);
});

describe('render count mode', () => {
  const originalGc = global.gc;

  beforeEach(() => {
    process.env.REASSURE_MODE = 'render-count';
  });

  afterEach(() => {
    delete process.env.REASSURE_MODE;
    global.gc = originalGc;
  });

  test('uses 3 runs and no warmup runs by default', async () => {
    const scenario = jest.fn(() => Promise.resolve(null));
    const results = await measureRenders(<View />, { scenario, writeFile: false });

    expect(scenario).toHaveBeenCalledTimes(3);
    // oxlint-disable-next-line typescript/no-deprecated -- `runs` stays public until it is removed
    expect(results.runs).toBe(3);
    expect(results.counts).toHaveLength(3);
    expect(results.warmupDurations).toHaveLength(0);
  });

  test('per-test options win over mode defaults', async () => {
    const scenario = jest.fn(() => Promise.resolve(null));
    const results = await measureRenders(<View />, { runs: 5, scenario, writeFile: false });

    expect(scenario).toHaveBeenCalledTimes(5);
    expect(results.counts).toHaveLength(5);
  });

  test('configure() values win over mode defaults', async () => {
    configure({ testingLibrary: 'react-native', runs: 4 });
    const scenario = jest.fn(() => Promise.resolve(null));
    const results = await measureRenders(<View />, { scenario, writeFile: false });

    expect(scenario).toHaveBeenCalledTimes(4);
    expect(results.counts).toHaveLength(4);
  });

  test('does not call global.gc', async () => {
    const gc = jest.fn();
    global.gc = gc;

    await measureRenders(<View />, { writeFile: false });

    expect(gc).not.toHaveBeenCalled();
  });

  test('does not log missing GC error', async () => {
    const errorSpy = jest.spyOn(realConsole, 'error').mockImplementation(() => {});
    global.gc = undefined;
    setHasShownFlagsOutput(false);

    await measureRenders(<View />, { writeFile: false });

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  test('detects render issues the same way as default mode', async () => {
    const scenario = async () => {
      await fireEvent.press(screen.getByText('Redundant'));
    };

    const renderCountResults = await measureRenders(<RenderIssues />, { scenario, writeFile: false });
    const initialResults = await measureRenders(<InitialUpdates updateCount={2} />, { writeFile: false });

    delete process.env.REASSURE_MODE;
    const defaultResults = await measureRenders(<RenderIssues />, { scenario, writeFile: false });
    const defaultInitialResults = await measureRenders(<InitialUpdates updateCount={2} />, { writeFile: false });

    expect(renderCountResults.issues).toEqual(defaultResults.issues);
    expect(initialResults.issues).toEqual(defaultInitialResults.issues);
    expect(renderCountResults.issues.redundantUpdates).toEqual([1]);
    expect(initialResults.issues.initialUpdateCount).toBe(2);
  });
});
