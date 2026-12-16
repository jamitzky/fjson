# fj@lean • L01

From this directory with elan installed, run

```sh
elan toolchain install "$(cat lean-toolchain)"
lake build
lake env lean -DwarningAsError=true Tests.lean
```

The [library](FJSON/Basic.lean) defines a typed tree of closed expressions. The type index determines the result of evaluation. Only integer operands can enter the two binary arithmetic constructors. Evaluation recurses on smaller subtrees, so this fragment requires no fuel.

[Tests](Tests.lean) encode the arithmetic case from the [fixture inventory](../verification/fixtures/l00.json) by hand. The first theorem checks that tree by reduction. The second covers addition of zero for every integer expression. CI inspects both axiom reports. Other tests cover Boolean literals, mixed-type rejection, negative numbers and arithmetic beyond JavaScript's safe integer range.

The exact integer semantics assume fixed arithmetic bindings. Neither arbitrary source JSON nor any runtime has been verified here. See the [roadmap](../fjlean-plan.md) for L02 import constraints.

## L02 CLI

```sh
python3 fj2lean.py check examples/arithmetic.fjson
python3 fj2lean.py export examples/arithmetic.fjson > Generated.lean
lake env lean Generated.lean
python3 -m unittest -v
```

The importer accepts closed Boolean and exact integer literals and binary @plus and @times calls with fixed bindings. Input size, depth and result width are bounded. Duplicate keys, floats and unsupported expressions are rejected. The check command reports structural support only. Exported proofs still require Lean checking. The generated value theorem checks the model result. Backend equivalence and authorization remain outside L02.

## L03a: typed lexical binding model

`FJSON/Bindings.lean` adds a separate intrinsically typed model with de Bruijn indices, sequential local bindings, unary functions and application. The evaluator captures the lexical environment. Theorems cover beta reduction, shadowing/capture and sequential bindings. This is a pure denotational model, not yet a proof of operational evaluation order or Core correspondence. JSON import, quotation, defaults and general argument lists remain open in L03. Run `lake build` and `lake env lean Tests.lean`.

L03b adds a curried binary example and a separate single-default function model. Default values are represented as captured values; this pure model does not establish operational timing or general Core arity semantics.

## L03b–c model progress

The model includes a curried binary function, a single captured default and an explicit override. JSON quotation preserves raw values, including strings beginning with @. Applying the identity function to a quoted value returns that value. These are denotational examples. General Core argument binding, evaluation order and JSON importer support still need correspondence tests.

## Experimental L03 import

```sh
python3 fj2lean.py export examples/bindings.fjson --bindings > BindingsGenerated.lean
lake env lean BindingsGenerated.lean
```

This fragment supports sequential @let, unary positional functions with Int parameters, lexical references, binary arithmetic, @apply with a single literal argument-list shape, and @quote for scalar or array JSON. Objects inside quotes, defaults and general argument lists remain unsupported. The Python lowering is unverified. Export checks the typed Lean term when invoked with Lean and supplies no security certificate. Quoted values retain their JSON type in this model.
