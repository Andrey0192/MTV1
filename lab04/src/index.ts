import { parseExpr } from './parser';
import { printExpr } from './printExpr';

export * from './ast';
export * from './parser';
export * from './printExpr';

export const parseAndPrint = (source: string): string =>
  printExpr(parseExpr(source));
