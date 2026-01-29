// lab08/src/errors.ts
export type FunnyErrorKind = "SYNTAX" | "SEMANTIC";

export class FunnyError extends Error {
  public readonly kind: FunnyErrorKind;
  public readonly line?: number;
  public readonly col?: number;

  constructor(message: string, kind: FunnyErrorKind, line?: number, col?: number) {
    super(message);
    this.name = "Error";
    this.kind = kind;
    this.line = line;
    this.col = col;
  }
}
