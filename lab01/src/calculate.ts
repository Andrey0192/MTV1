import grammar, { AddMulActionDict, AddMulSemantics } from "./addmul.ohm-bundle.js";

export const addMulSemantics: AddMulSemantics = grammar.createSemantics();

const addMulCalc: AddMulActionDict<number> = {

    Add_plus(l, _op, r) { return l.calculate() + r.calculate(); },
    Add_term(t) { return t.calculate(); },

    Mul_times(l, _op, r) { return l.calculate() * r.calculate(); },
    Mul_term(t) { return t.calculate(); },


    Pri_paren(_o, e, _c) { return e.calculate(); },
    Pri_number(n) { return n.calculate(); },

    number(_ds) { return parseInt(this.sourceString, 10); }
};

addMulSemantics.addOperation<number>("calculate()", addMulCalc);
