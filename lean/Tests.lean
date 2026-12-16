import FJSON

namespace FJSON

-- Manual encoding of verification/fixtures/l00.json, case arithmetic.
def arithmetic : Expr .int :=
  .add (.int 3) (.mul (.int 4) (.int 5))

theorem arithmetic_correct : eval arithmetic = (23 : Int) := by rfl

example (b : Bool) : eval (.bool b) = b := by rfl
example : eval (.mul (.int (-7)) (.int 6)) = (-42 : Int) := by rfl
example : eval (.add (.int 9007199254740991) (.int 2)) =
    (9007199254740993 : Int) := by rfl

-- The same constructor must accept integers and reject a Boolean operand.
example : Expr .int := by
  fail_if_success exact Expr.add (.bool true) (.int 1)
  exact Expr.add (.int 0) (.int 1)

#print axioms arithmetic_correct
#print axioms eval_add_zero

end FJSON

#print axioms FJSON.Bindings.beta
#print axioms FJSON.Bindings.capture_correct
#print axioms FJSON.Bindings.sequential_correct

#print axioms FJSON.Bindings.binary_correct
#print axioms FJSON.Bindings.default_correct
#print axioms FJSON.Bindings.override_correct

#print axioms FJSON.Bindings.quote_correct
#print axioms FJSON.Bindings.apply_quoted_value
