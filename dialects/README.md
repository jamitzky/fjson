# Mathematical Dialects

Explicit per-translation Unicode operator profiles for Core 0.3. No new special forms. The host chooses a profile, loads its listed modules and passes its operators to translateNice / translate. Profiles do not grant capabilities. Source symbols may not survive AST-to-nice roundtrip; qualified function names do.

## FJ@Tensor

Finite equal-length vectors and compatible nonempty rectangular matrices; no automatic shape validation in these reference closures.

- `⋅`: dot@dialecttensor (precedence 20)
- `×`: cross@dialecttensor (precedence 20)
- `⊙`: hadamard@dialecttensor (precedence 20)
- `⊗`: outer@dialecttensor (precedence 20)
- `⊕`: add@dialecttensor (precedence 10)
- `⋆`: matmul@dialecttensor (precedence 20)

```text
[1,2,3] ⋅ [4,5,6]
```
Expected: `32`.

```text
[1,0,0] × [0,1,0]
```
Expected: `[0,0,1]`.

```text
[1,2] ⊗ [3,4]
```
Expected: `[[3,4],[6,8]]`.

```text
[1,2] ⊙ [3,4] ⊕ [5,6]
```
Expected: `[8,14]`.

```text
[[1,2],[3,4]] ⋆ [[5,6],[7,8]]
```
Expected: `[[19,22],[43,50]]`.

## FJ@Geo

Euclidean two-dimensional vector products only; geometric returns [scalar,bivector coefficient], not a general multivector algebra.

- `∧`: wedge@dialectgeo (precedence 15)
- `⋅`: inner@dialectgeo (precedence 20)
- `⋆`: geometric@dialectgeo (precedence 20)

```text
[1,2] ∧ [3,4]
```
Expected: `-2`.

```text
[1,0] ⋆ [0,1]
```
Expected: `[0,1]`.

## FJ@Quantum

Real square matrix operators; complex Hilbert spaces, adjoints and SUSY representations are later extensions.

- `⋆`: product@dialectquantum (precedence 20)
- `⋄`: commutator@dialectquantum (precedence 10)
- `⊛`: anticommutator@dialectquantum (precedence 10)

```text
[[0,1],[1,0]] ⋄ [[1,0],[0,-1]]
```
Expected: `[[0,-2],[2,0]]`.

```text
[[0,1],[1,0]] ⊛ [[1,0],[0,-1]]
```
Expected: `[[0,0],[0,0]]`.

## FJ@Stat

Finite discrete normalized probability vectors with common support; total variation, not KL divergence.

- `⋅`: expectation@dialectstat (precedence 20)
- `⋄`: variation@dialectstat (precedence 10)

```text
[0.25,0.75] ⋅ [0,4]
```
Expected: `3`.

```text
[0.25,0.75] ⋄ [0.75,0.25]
```
Expected: `0.5`.

## FJ@Category

Unary functions and product pairs; no general categorical type checker.

- `∘`: compose@dialectcategory (precedence 20)
- `⨟`: then@dialectcategory (precedence 20)
- `⊗`: product@dialectcategory (precedence 20)
- `↦`: mapped@dialectcategory (precedence 10)

```text
let({f:=sqrt ∘ (x->x+7)},f(9))
```
Expected: `4`.

```text
[1,2,3] ↦ (x->x*x)
```
Expected: `[1,4,9]`.

## FJ@DSP

Finite nonempty sample arrays, full zero-padded linear convolution; not a realtime audio engine.

- `⊛`: convolution@dialectdsp (precedence 20)
- `⊕`: mix@dialectdsp (precedence 10)
- `⊙`: modulate@dialectdsp (precedence 20)
- `∘`: compose@dialectdsp (precedence 20)

```text
[1,2,3] ⊛ [1,1]
```
Expected: `[1,3,5,3]`.

```text
[1,2] ⊕ [3,4] ⊙ [2,0]
```
Expected: `[7,2]`.

## FJ@Flow

Constructs inert JSON workflow trees only. No scheduler, agent call, network or process execution.

- `≫`: sequence@dialectflow (precedence 5)
- `∥`: parallel@dialectflow (precedence 20)
- `⊕`: alternative@dialectflow (precedence 10)
- `⇢`: message@dialectflow (precedence 20)

```text
"prepare" ≫ ("sim1" ∥ "sim2")
```
Expected: `{"kind":"sequence","children":["prepare",{"kind":"parallel","children":["sim1","sim2"]}]}`.

```text
"worker" ⇢ {"task":"sum"}
```
Expected: `{"kind":"message","recipient":"worker","payload":{"task":"sum"}}`.

## FJ@Units

SI base exponent vector [kg,m,s,A,K,mol,cd], values in coherent SI units; mismatch returns an explicit error record.

- `×`: multiply@dialectunits (precedence 20)
- `÷`: divide@dialectunits (precedence 20)
- `⊕`: add@dialectunits (precedence 10)

```text
{"value":2,"dim":[1,0,0,0,0,0,0]} × {"value":9,"dim":[0,2,-2,0,0,0,0]}
```
Expected: `{"value":18,"dim":[1,2,-2,0,0,0,0]}`.

```text
{"value":2,"dim":[1,0,0,0,0,0,0]} ⊕ {"value":9,"dim":[0,1,0,0,0,0,0]}
```
Expected: `{"error":"dimension mismatch"}`.

## FJ@Logic

Uses the existing relational Unicode aliases and Query; ∧ and ∨ construct goals.



```text
Query(5,!X,!X ∈ [1,2,3] ∧ !X .Ge. 2)
```
Expected: `[2,3]`.

## FJ@Math

Standard FJ@nice arithmetic and relational aliases.



```text
2 + 3 × 4
```
Expected: `14`.

## FJ@Neural

Pure reference matrix/vector kernels and unary composition; GPU and WASM handles require separate Studio bindings.

- `⋆`: matmul@dialecttensor (precedence 20)
- `⊙`: hadamard@dialecttensor (precedence 20)
- `⊕`: add@dialecttensor (precedence 10)
- `∘`: compose@dialectcategory (precedence 20)

```text
[[1,2]] ⋆ [[3,4],[5,6]]
```
Expected: `[[13,16]]`.

Run node dialects/test.mjs and python -m unittest discover -s tests -p test_dialects.py. Studio code tabs now expose a collapsible Mathematical dialect panel, with profile selection, clickable operator symbols, notes, JSON editing and export. Profile choice is per tab; imports remain qualified in the shared interpreter. Custom profiles can only load bundled modules, never arbitrary URLs or code. Ordinary source file export does not embed profile metadata; export the profile separately.

## Algebra Registry

[algebra.json](algebra.json) documents operator signatures, ideal mathematical laws, and explicit domain limits. The registry is **documentation-only**: it never authorizes floating-point reassociation, rewriting through effects, closure substitution or automatic optimization. Studio symbol tooltips display these contracts for built-in profiles. Extend them only with stated assumptions and new tests.

## Algebra Inspector

The Studio panel offers **Inspect algebra**. This performs bounded, read-only inspection on the translated AST and returns a report without evaluating source, modifying bindings, or applying rewrites. Initial cases: formal commutator/anticommutator expansion (not executable equivalence); exact small integer two-dimensional Euclidean wedge/inner/geometric products; and literal SI quantity dimension checks. Quoted data is excluded. Its results require the explicitly stated assumptions. Use `node dialects/test-inspector.mjs` for regression tests.
