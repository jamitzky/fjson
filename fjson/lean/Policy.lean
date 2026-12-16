import Lean

namespace FjLean

inductive Operation where
  | readFile | createFile | httpsGet | sqliteQuery
  deriving DecidableEq, Repr, Inhabited

structure Grant where
  operation : Operation
  resource : String
  deriving DecidableEq, Repr, Inhabited

structure Request where
  grant : Grant
  bytes : Nat
  deriving DecidableEq, Repr, Inhabited

structure Policy where
  grants : List Grant
  maxCalls : Nat
  maxBytes : Nat
  deriving Repr

def permits (p : Policy) (r : Request) : Prop :=
  r.grant ∈ p.grants ∧ r.bytes ≤ p.maxBytes

instance (p : Policy) (r : Request) : Decidable (permits p r) :=
  inferInstanceAs (Decidable (r.grant ∈ p.grants ∧ r.bytes ≤ p.maxBytes))

def safe (p : Policy) (requests : List Request) : Prop :=
  requests.length ≤ p.maxCalls ∧ ∀ r ∈ requests, permits p r

instance (p : Policy) (requests : List Request) : Decidable (safe p requests) :=
  inferInstanceAs (Decidable (requests.length ≤ p.maxCalls ∧ ∀ r ∈ requests, permits p r))

theorem safe_grant (p : Policy) (requests : List Request)
    (h : safe p requests) (r : Request) (hr : r ∈ requests) :
    r.grant ∈ p.grants :=
  (h.2 r hr).1

theorem safe_bytes (p : Policy) (requests : List Request)
    (h : safe p requests) (r : Request) (hr : r ∈ requests) :
    r.bytes ≤ p.maxBytes :=
  (h.2 r hr).2

theorem safe_calls (p : Policy) (requests : List Request)
    (h : safe p requests) : requests.length ≤ p.maxCalls :=
  h.1

end FjLean

namespace FjLean

open Lean

/-- Conditions in the supported FJSON subset. The host supplies one immutable flag. -/
inductive Condition where
  | literal (value : Bool)
  | flag
  deriving DecidableEq, Repr

def Condition.eval : Condition → Bool → Bool
  | .literal b, _ => b
  | .flag, b => b

inductive Program where
  | stop
  | invoke (request : Request) (next : Program)
  | branch (condition : Condition) (yes no : Program)
  deriving Repr

def Program.trace : Program → Bool → List Request
  | .stop, _ => []
  | .invoke r next, flag => r :: next.trace flag
  | .branch c yes no, flag => if c.eval flag then yes.trace flag else no.trace flag

/-- Big-step resource traces. Host results are discarded in this subset. -/
inductive Executes : Program → Bool → List Request → Prop where
  | stop (flag : Bool) : Executes .stop flag []
  | invoke (r : Request) (next : Program) (flag : Bool) (rs : List Request)
      (h : Executes next flag rs) : Executes (.invoke r next) flag (r :: rs)
  | yes (c : Condition) (a b : Program) (flag : Bool) (rs : List Request)
      (hc : c.eval flag = true) (h : Executes a flag rs) :
      Executes (.branch c a b) flag rs
  | no (c : Condition) (a b : Program) (flag : Bool) (rs : List Request)
      (hc : c.eval flag = false) (h : Executes b flag rs) :
      Executes (.branch c a b) flag rs

theorem executes_trace (p : Program) (flag : Bool) (rs : List Request)
    (h : Executes p flag rs) : rs = p.trace flag := by
  induction h with
  | stop => rfl
  | invoke r next flag rs h ih => simpa [Program.trace] using congrArg (List.cons r) ih
  | yes c a b flag rs hc h ih => simpa [Program.trace, hc] using ih
  | no c a b flag rs hc h ih => simpa [Program.trace, hc] using ih

theorem trace_executes (p : Program) (flag : Bool) : Executes p flag (p.trace flag) := by
  induction p with
  | stop => exact .stop flag
  | invoke r next ih => exact .invoke r next flag _ ih
  | branch c a b ia ib =>
    cases h : c.eval flag with
    | false => simpa [Program.trace, h] using Executes.no c a b flag _ h ib
    | true => simpa [Program.trace, h] using Executes.yes c a b flag _ h ia

/-- Check both possible inputs, including the cumulative call budget on each path. -/
def validProgram (policy : Policy) (p : Program) : Prop :=
  safe policy (p.trace false) ∧ safe policy (p.trace true)

instance (policy : Policy) (p : Program) : Decidable (validProgram policy p) :=
  inferInstanceAs (Decidable (safe policy (p.trace false) ∧ safe policy (p.trace true)))

theorem valid_sound (policy : Policy) (p : Program) (h : validProgram policy p)
    (flag : Bool) (rs : List Request) (execution : Executes p flag rs) :
    safe policy rs := by
  rw [executes_trace p flag rs execution]
  cases flag with
  | false => exact h.1
  | true => exact h.2

/-- An interrupted execution may expose a prefix of a checked trace. -/
theorem safe_prefix (policy : Policy) (part full : List Request)
    (h : safe policy full) (hp : part <+: full) : safe policy part := by
  constructor
  · exact Nat.le_trans hp.length_le h.1
  · intro r hr
    exact h.2 r (hp.subset hr)

private def fields (j : Json) (keys : List String) : Bool :=
  match j.getObj? with
  | .error _ => false
  | .ok obj => obj.size == keys.length && keys.all (fun k => (j.getObjVal? k).isOk)

private def strField (j : Json) (key : String) : Option String :=
  (j.getObjVal? key).toOption.bind (fun v => v.getStr?.toOption)

private def requestOfJson (j : Json) : Option Request := do
  let op ← strField j "operation"
  let (operation, key) ← match op with
    | "read_file" => some (Operation.readFile, "path")
    | "create_file" => some (Operation.createFile, "path")
    | "https_get" => some (Operation.httpsGet, "url")
    | "sqlite_query" => some (Operation.sqliteQuery, "query")
    | _ => none
  if !fields j ["operation", key, "bytes"] then none else
    let resource ← strField j key
    let size ← (j.getObjVal? "bytes").toOption
    let bytes ← size.getNat?.toOption
    return ⟨⟨operation, resource⟩, bytes⟩

private def conditionOfJson (j : Json) : Option Condition :=
  match j with
  | .bool b => some (.literal b)
  | .str "@flag" => some .flag
  | _ => none

/-- Decode only the documented FJSON forms. Fuel bounds recursive syntax traversal. -/
def decodeProgram : Nat → Json → Option Program
  | 0, _ => none
  | fuel + 1, j => do
    let items ← j.getArr?.toOption
    match items.toList with
    | [.str "@quote", .null] => return .stop
    | [.str "@if", cond, yes, no] =>
      let c ← conditionOfJson cond
      let a ← decodeProgram fuel yes
      let b ← decodeProgram fuel no
      return .branch c a b
    | [.str "@let", bindings, next] =>
      if !fields bindings ["@discard"] then none else
        let call ← (bindings.getObjVal? "@discard").toOption
        let args ← call.getArr?.toOption
        match args.toList with
        | [.str "@apply", .str "@resource", quoted] =>
          let q ← quoted.getArr?.toOption
          match q.toList with
          | [.str "@quote", payload] =>
            let a ← payload.getArr?.toOption
            match a.toList with
            | [r] =>
              let request ← requestOfJson r
              let rest ← decodeProgram fuel next
              return .invoke request rest
            | _ => none
          | _ => none
        | _ => none
    | _ => none

def verifyProgram (policy : Policy) (source : Json) : Prop :=
  match decodeProgram 128 source with
  | none => False
  | some p => validProgram policy p

instance (policy : Policy) (source : Json) : Decidable (verifyProgram policy source) := by
  unfold verifyProgram
  split <;> infer_instance

theorem verified_execution (policy : Policy) (source : Json) (p : Program)
    (decoded : decodeProgram 128 source = some p)
    (verified : verifyProgram policy source)
    (flag : Bool) (rs : List Request) (execution : Executes p flag rs) :
    safe policy rs := by
  apply valid_sound policy p _ flag rs execution
  simpa [verifyProgram, decoded] using verified

end FjLean
