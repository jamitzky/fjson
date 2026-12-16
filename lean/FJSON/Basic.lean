namespace FJSON

/-- Types of closed L01 expressions. Integers are exact. -/
inductive Ty where
  | int
  | bool

def Ty.denote : Ty → Type
  | .int => Int
  | .bool => Bool

/-- Arithmetic constructors stand for fixed, binary @plus and @times bindings. -/
inductive Expr : Ty → Type where
  | int : Int → Expr .int
  | bool : Bool → Expr .bool
  | add : Expr .int → Expr .int → Expr .int
  | mul : Expr .int → Expr .int → Expr .int

def eval {t : Ty} : Expr t → t.denote
  | .int n => n
  | .bool b => b
  | .add x y => Int.add (eval x) (eval y)
  | .mul x y => Int.mul (eval x) (eval y)

theorem eval_add_zero (x : Expr .int) :
    eval (.add x (.int 0)) = eval x := by
  change (eval x : Int) + 0 = eval x
  exact Int.add_zero _

end FJSON
