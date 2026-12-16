# Core 0.3 formalization matrix

This is a planning inventory. Consult CORE.md, GRAMMAR.ebnf and SEMANTICS.md for normative behavior.

| Feature | Planned phase | Initial treatment |
|---|---|---|
| Integer literals, addition, multiplication | L01–L02 | Exact mathematical integers in model; check runtime numeric bounds separately |
| Boolean literals | L01–L02 | Boolean values |
| JSON arrays and objects | L02 onward | Distinguish calls, data and declaration forms using Core rules |
| @quote | L03 | Preserve literal data |
| @function, @apply, @let | L03 | Lexical closures and bindings |
| @letrec | L04 | Fuel-bounded evaluation |
| @if, @and, @or, @try | L04 | Preserve evaluation order and error behavior |
| Namespaces and logic variables | Later extension | Explicitly unsupported until modeled |
| Host adapters and grants | L06–L07 | Model effects and independent policy |
| Floating point, J, tensors | Later extension | Unsupported in initial fragment |

## Trust and scope

The reference model, parser and translator must agree with the actual runtime. Python integers and JavaScript numbers have different arithmetic behavior. Exact integer proofs alone do not establish JavaScript equivalence.

The intended verifier checks a fixed statement about the exact program under a versioned semantics and policy. A proof of an unrelated statement is insufficient. Reject unapproved axioms, sorry dependencies and unsupported constructs. Isolate untrusted Lean elaboration. A zero exit status alone is insufficient.

The loader must bind certificates to program, policy, semantics, compiler and executable. Host adapters must enforce capabilities and resource limits. A reference-model proof does not establish safety of an unverified native backend. Timing and other side channels are outside the initial model.

## Information flow

Model explicit data flow and control dependencies, including errors and observable events. Define public observations and whether termination is observable before claiming noninterference. Fuel bounds the formal evaluator only.
