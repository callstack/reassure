export interface InstructionCounter {
  /** Name of the counter, e.g. `linux:perf_event_open`. Counts from different counters cannot be compared. */
  backend: string;
  /** User-space CPU instructions retired by the calling thread so far. Only differences between reads are meaningful. */
  readThreadInstructions(): number;
}

export interface CounterCheckResult {
  backend: string;
  /** What the check found, for the verbose log. */
  details: string;
}

export interface InstructionCounterBackend {
  check(): CounterCheckResult;
  getCounter(): InstructionCounter;
}
