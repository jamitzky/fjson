import FJSON.Basic
import Lean

namespace FJSON.Bindings

inductive Ty where
  | int
  | bool
  | json
  | fn : Ty → Ty → Ty

def Ty.denote : Ty → Type
  | .int => Int
  | .bool => Bool
  | .json => Lean.Json
  | .fn a b => a.denote → b.denote

inductive Var : List Ty → Ty → Type where
  | here : Var (t :: Γ) t
  | there : Var Γ t → Var (u :: Γ) t

def Env (Γ : List Ty) := {t : Ty} → Var Γ t → t.denote

def empty : Env [] := fun v => nomatch v

def extend (env : Env Γ) (value : t.denote) : Env (t :: Γ) :=
  fun v => match v with
    | .here => value
    | .there i => env i

inductive Term : List Ty → Ty → Type where
  | int : Int → Term Γ .int
  | bool : Bool → Term Γ .bool
  | quote : Lean.Json → Term Γ .json
  | var : Var Γ t → Term Γ t
  | add : Term Γ .int → Term Γ .int → Term Γ .int
  | mul : Term Γ .int → Term Γ .int → Term Γ .int
  | bind : Term Γ a → Term (a :: Γ) b → Term Γ b
  | lam : Term (a :: Γ) b → Term Γ (.fn a b)
  | app : Term Γ (.fn a b) → Term Γ a → Term Γ b

def eval (env : Env Γ) : Term Γ t → t.denote
  | .int n => n
  | .bool b => b
  | .quote j => j
  | .var v => env v
  | .add x y => Int.add (eval env x) (eval env y)
  | .mul x y => Int.mul (eval env x) (eval env y)
  | .bind x body => eval (extend env (eval env x)) body
  | .lam body => fun x => eval (extend env x) body
  | .app f x => (eval env f) (eval env x)

theorem beta (env : Env Γ) (body : Term (a :: Γ) b) (x : Term Γ a) :
    eval env (.app (.lam body) x) = eval env (.bind x body) := rfl

-- let x = 7; let f = fun y => x+y; let x = 99; f 3
def capture : Term [] .int :=
  .bind (.int 7)
    (.bind (.lam (.add (.var (.there .here)) (.var .here)))
      (.bind (.int 99) (.app (.var (.there .here)) (.int 3))))

theorem capture_correct : eval empty capture = (10 : Int) := rfl

def sequential : Term [] .int :=
  .bind (.int 2) (.bind (.add (.var .here) (.int 3))
    (.mul (.var .here) (.var (.there .here))))

theorem sequential_correct : eval empty sequential = (10 : Int) := rfl

end FJSON.Bindings

namespace FJSON.Bindings

/-- A binary function in the pure typed fragment. -/
def binary : Term [] (.fn .int (.fn .int .int)) :=
  .lam (.lam (.add (.var (.there .here)) (.var .here)))

theorem binary_correct (x y : Int) :
    eval empty (.app (.app binary (.int x)) (.int y)) = x + y := rfl

/-- A unary function paired with its already evaluated default.
    This is a model of one optional parameter, not a general Core closure. -/
structure DefaultFn (a b : Ty) where
  call : a.denote → b.denote
  defaultValue : a.denote

def makeDefault (env : Env Γ) (body : Term (a :: Γ) b)
    (defaultExpr : Term Γ a) : DefaultFn a b :=
  ⟨fun x => eval (extend env x) body, eval env defaultExpr⟩

def invoke (f : DefaultFn a b) (arg : Option a.denote) : b.denote :=
  f.call (arg.getD f.defaultValue)

theorem default_correct (env : Env Γ) (body : Term (a :: Γ) b)
    (d : Term Γ a) :
    invoke (makeDefault env body d) none =
      eval (extend env (eval env d)) body := rfl

theorem override_correct (env : Env Γ) (body : Term (a :: Γ) b)
    (d : Term Γ a) (x : a.denote) :
    invoke (makeDefault env body d) (some x) =
      eval (extend env x) body := rfl

def capturedDefault : DefaultFn .int .int :=
  makeDefault (a := .int) (b := .int) (extend (t := .int) empty (7 : Int))
    (.add (.var .here) (.int 1)) (.var .here)

example : invoke capturedDefault none = (8 : Int) := rfl
example : invoke capturedDefault (some (20 : Int)) = (21 : Int) := rfl

end FJSON.Bindings

namespace FJSON.Bindings

/-- Quoted JSON is a value, including names and arrays that resemble calls. -/
theorem quote_correct (env : Env Γ) (j : Lean.Json) :
    eval env (.quote j) = j := rfl

theorem apply_quoted_value (env : Env Γ) (j : Lean.Json) :
    eval env (.app (.lam (.var .here)) (.quote j)) = j := rfl

def quotedCall : Lean.Json :=
  .arr #[.str "@plus", Lean.toJson (1 : Int), Lean.toJson (2 : Int)]

example : eval empty (.app (.lam (.var .here)) (.quote quotedCall)) =
    quotedCall := rfl

end FJSON.Bindings
