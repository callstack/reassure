import { lineBreak } from 'ts-markdown-builder';

export function joinLines(lines: string[]) {
  return lines.filter(Boolean).join(lineBreak);
}
