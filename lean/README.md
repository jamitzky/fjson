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
