import Std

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
