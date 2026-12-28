import { z } from 'zod';

export const MeasureModeScheme = z.enum(['default', 'render-count', 'instruction-count']);

export const MeasureMetadataScheme = z.object({
  branch: z.string().optional(),
  commitHash: z.string().optional(),
  creationDate: z.iso.datetime().optional(),
  mode: MeasureModeScheme.optional(),
  instructionCounter: z.string().optional(),
  nodeVersion: z.string().optional(),
});

export const MeasureHeaderScheme = z.object({
  metadata: MeasureMetadataScheme,
});

export const RenderIssuesScheme = z.object({
  initialUpdateCount: z.number().optional(),
  redundantUpdates: z.array(z.number()).optional(),
});

export const MeasureEntryScheme = z.object({
  name: z.string(),
  testPath: z.string().optional(),
  type: z.enum(['render', 'function', 'async function']).default('render'),
  runs: z.number(),
  meanDuration: z.number(),
  stdevDuration: z.number(),
  durations: z.array(z.number()),
  warmupDurations: z.optional(z.array(z.number())),
  outlierDurations: z.optional(z.array(z.number())),
  meanCount: z.number(),
  stdevCount: z.number(),
  counts: z.array(z.number()),
  issues: z.optional(RenderIssuesScheme),
});
