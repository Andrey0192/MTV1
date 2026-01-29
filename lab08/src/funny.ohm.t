// lab08/src/funny.ohm.t
Funny <: Arithmetic {

  Module
    = FunctionDef*                                         -- many

  FunctionDef
    = ident "(" ParamList ")" ReturnClause? UsesClause? Block  -- def

  ReturnClause
    = "returns" ParamList                                  -- clause

  UsesClause
    = "uses" ParamList                                     -- clause

  ParamList
    = NonemptyListOf<Param, ",">                           -- nonempty
    |                                                      -- empty

  Param
    = ident ":" Type                                       -- typed

  Type
    = "int"

  Block
    = "{" Stmt* "}"                                        -- block

  Stmt
    = VarDecl ";"                                          -- vardecl
    | Assign ";"                                           -- assign
    | CallExpr ";"                                         -- call
    | Block                                                -- block
    | IfStmt                                               -- if
    | WhileStmt                                            -- while

  VarDecl
    = "var" IdentList                                      -- decl

  Assign
    = IdentList "=" ExprList                               -- assign

  IdentList
    = NonemptyListOf<ident, ",">                           -- list

  ExprList
    = NonemptyListOf<Expr, ",">                            -- list

  IfStmt
    = "if" "(" Expr ")" Stmt ElsePart?                     -- if

  ElsePart
    = "else" Stmt                                          -- else

  WhileStmt
    = "while" "(" Expr ")" Stmt                            -- while

  CallExpr
    = ident "(" ArgList ")"                                -- call

  ArgList
    = NonemptyListOf<Expr, ",">                            -- nonempty
    |                                                      -- empty

  // Расширяем выражения: добавляем сравнения поверх SumExpr (из Arithmetic)
  Expr
    := CompareExpr

  CompareExpr
    = SumExpr CompareTail*                                 -- cmp

  CompareTail
    = compOp SumExpr                                       -- tail

  compOp
    = "==" | "!=" | "<=" | ">=" | "<" | ">"

  // Добавляем вызов функции как PrimaryExpr, но НЕ используем `super`
  // (чтобы не ловить ошибку "Rule super is not declared")
  PrimaryExpr
    := CallExpr                                            -- call
     | number                                              -- num
     | variable                                            -- var
     | "(" Expr ")"                                        -- paren

  // Комментарии вида // ... считаем пробелами
  space += comment

  comment
    = "//" (~"\n" any)* "\n"                               -- line
    | "//" (~"\n" any)*                                    -- eof
}
