import * as React from 'react';
import { measureAsyncFunction, measureFunction, measureRenders } from 'reassure';
import { SlowList } from './SlowList';

const BASE_SIZE = 200;

const slowdownPercent = Number(process.env.KNOWN_SLOWDOWN_PERCENT ?? 0);
const slowedDownSize = Math.round(BASE_SIZE * (1 + slowdownPercent / 100));

function doWork(size: number) {
  let value = 0;
  for (let index = 0; index < size * 1000; index += 1) {
    value = (value * 31 + index) % 1_000_003;
  }
  return value;
}

jest.setTimeout(600_000);

test('unchanged render', async () => {
  await measureRenders(<SlowList count={BASE_SIZE} />);
});

test('unchanged function', async () => {
  await measureFunction(() => doWork(BASE_SIZE));
});

test('slowed down render', async () => {
  await measureRenders(<SlowList count={slowedDownSize} />);
});

test('slowed down function', async () => {
  await measureFunction(() => doWork(slowedDownSize));
});

test('slowed down async function', async () => {
  await measureAsyncFunction(async () => Promise.resolve().then(() => doWork(slowedDownSize)));
});
