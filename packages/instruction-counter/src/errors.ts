export class InstructionCounterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InstructionCounterError';
  }
}
