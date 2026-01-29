import * as arith from "../../lab04/src/ast";

export type TypeName = "int";

export interface Module {
  type: "module";
  functions: FunctionDef[];
}

export interface ParameterDef {
  type: "param";
  name: string;
  paramType: TypeName;
}

export interface FunctionDef {
  type: "fun";
  name: string;
  parameters: ParameterDef[];
  returns: ParameterDef[];
  locals: ParameterDef[];
  body: BlockStmt;
}

export type Stmt = BlockStmt | VarDeclStmt | AssignStmt | IfStmt | WhileStmt | CallStmt;

export interface BlockStmt {
  type: "block";
  statements: Stmt[];
}

export interface VarDeclStmt {
  type: "var";
  names: string[];
}

export interface AssignStmt {
  type: "assign";
  targets: string[];
  values: Expr[];
}

export interface IfStmt {
  type: "if";
  cond: Expr;
  thenBranch: Stmt;
  elseBranch?: Stmt;
}

export interface WhileStmt {
  type: "while";
  cond: Expr;
  body: Stmt;
}

export interface CallStmt {
  type: "callstmt";
  call: CallExpr;
}

export interface CallExpr {
  type: "call";
  name: string;
  args: Expr[];
}

export type Expr = arith.Expr | CallExpr;
