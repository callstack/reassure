import { z } from 'zod';

/** Measurement mode: `render-count` skips duration-focused measurement and reports only counts. */
export const MeasureModeScheme = z.enum(['default', 'render-count']);

/** Metadata information for performance results. */
export const MeasureMetadataScheme = z.object({
  branch: z.string().optional(),
  commitHash: z.string().optional(),
  creationDate: z.iso.datetime().optional(),
  /** Measurement mode, a missing value means `default`. */
  mode: MeasureModeScheme.optional(),
});

/** Header of performance results file. */
export const MeasureHeaderScheme = z.object({
  metadata: MeasureMetadataScheme,
});

export const RenderIssuesScheme = z.object({
  initialUpdateCount: z.number().optional(),
  redundantUpdates: z.array(z.number()).optional(),
});

/** Entry in the performance results file. */
export const MeasureEntryScheme = z.object({
  /** Name of the test scenario. */
  name: z.string(),

  /** Test file the scenario is in, relative to the working directory. */
  testPath: z.string().optional(),

  /** Type of the measured characteristic (render, function execution, async function execution). */
  type: z.enum(['render', 'function', 'async function']).default('render'),

  /** Number of times the measurement test was run. */
  runs: z.number(),

  /** Arithmetic average of measured render/execution durations for each run. */
  meanDuration: z.number(),

  /** Standard deviation of measured render/execution durations for each run. */
  stdevDuration: z.number(),

  /** Array of measured render/execution durations for each run. */
  durations: z.array(z.number()),

  /** Array of measured render/execution durations for each run. */
  warmupDurations: z.optional(z.array(z.number())),

  /** Array of statistical outlier durations. */
  outlierDurations: z.optional(z.array(z.number())),

  /** Arithmetic average of measured render/execution counts for each run. */
  meanCount: z.number(),

  /** Standard deviation of measured render/execution counts for each run. */
  stdevCount: z.number(),

  /** Array of measured render/execution counts for each run. */
  counts: z.array(z.number()),

  issues: z.optional(RenderIssuesScheme),
});
