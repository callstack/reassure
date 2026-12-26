import { format as prettyFormat, plugins } from 'pretty-format';
import type { JsonElement } from 'test-renderer';

export type ElementJsonTree = JsonElement | JsonElement[] | null;

/**
 * Returns the indexes of renders that gave the same output as the render before them.
 *
 * The indexes count all renders, but the element trees start later: the tree is not available until the initial render
 * finishes. So the initial renders are added to the index of the tree. One is subtracted, because the last initial
 * render is counted twice: as an initial render, and as the first element tree.
 */
export function detectRedundantUpdates(elementTrees: ElementJsonTree[], initialRenderCount: number): number[] {
  const result = [];

  for (let i = 1; i < elementTrees.length; i += 1) {
    if (isJsonTreeEqual(elementTrees[i], elementTrees[i - 1])) {
      result.push(i + initialRenderCount - 1);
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
