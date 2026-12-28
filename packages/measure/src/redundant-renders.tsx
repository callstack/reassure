import { format as prettyFormat, plugins } from 'pretty-format';
import type { JsonElement } from 'test-renderer';

export type ElementJsonTree = JsonElement | JsonElement[] | null;

export function detectRedundantUpdates(elementTrees: ElementJsonTree[], initialRenderCount: number): number[] {
  // External fact: the element tree is available only after the initial render, so the first tree belongs to the last
  // initial render.
  const initialRendersBeforeFirstTree = initialRenderCount - 1;
  const result = [];

  for (let i = 1; i < elementTrees.length; i += 1) {
    if (isJsonTreeEqual(elementTrees[i], elementTrees[i - 1])) {
      result.push(initialRendersBeforeFirstTree + i);
    }
  }

  return result;
}

const formatOptionsZeroIndent = {
  plugins: [plugins.ReactTestComponent],
  indent: 0,
};

function isJsonTreeEqual(left: ElementJsonTree | null, right: ElementJsonTree | null): boolean {
  const formattedLeft = prettyFormat(left, formatOptionsZeroIndent);
  const formattedRight = prettyFormat(right, formatOptionsZeroIndent);
  return formattedLeft === formattedRight;
}
