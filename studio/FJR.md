# fjR — frontend design contract (R00)

Status: R00, R01 and R05a merged. R02a bindings/closures/recursive functions and custom infixes are in a PR. No R vectors, true R mutable environments, loops, runtime library or plotting shipped. Core 0.3 is frozen.
Baseline: `334182b99cf6cef0015b30f10a8b790aeabbfdf2`, Studio 0.5.1. See [fjR-plan.md](../fjR-plan.md) for the next card.

## Pipeline and API

R-like source → tokens with spans → small syntax AST → validation/binding resolution → canonical FJSON AST → existing interpreter. No R runtime, JS eval, new core forms, dynamic host lookup or new capabilities. Do not translate through FJScript. Start with `studio/fjr.mjs`, exporting `translateR(source)` and `FJRSyntaxError` (code, line, column, message; 1-based positions). The public output is one JSON-compatible expression, not a JSONL module. `parseJson(JSON.stringify(ast))` checks portable JSON, not full semantic correctness; compiler validation and interpreter fixtures remain necessary.

R01 limits: source ≤ 32768 UTF-16 code units, ≤ 8192 tokens, syntax nesting ≤ 128, output ≤ 32768 AST nodes. Check before recursion/expansion, reject with E_LIMIT; test boundary and oversized inputs. These are conservative frontend defaults, not new Core limits. R01 can export a parser-only entry for precedence tests; unsupported parsed constructs fail at lowering. No arbitrary source-to-native name mapping. All strings can be emitted as ["@quote", value], including "@x" and "!X". All generated identifiers are compiler-owned (e.g. @__fjr_b0, @__fjr_t0), never raw user-controlled names. Explicit maps for allowed builtin calls; lexical user bindings take precedence except reserved special operators. No source-level access to raw FJSON escape hatches, arbitrary modules, host adapters or dynamic operator names.

## S01: syntax and precedence

Subset of R, not full compatibility. ASCII identifiers including dot (not dot followed by digit at start); decimal/exponent numbers; single/double quoted strings with explicitly supported escapes; TRUE/FALSE/NULL; # comments. Newline terminates a complete top-level expression, but not inside parentheses or after an operator expecting an operand; semicolon explicit separator. Backtick operator names are supported in R02, other backtick identifiers deferred. No silent recovery from unsupported syntax.

High to low (R subset): call/index/member; ^ (right-associative); unary +/-; :; all %...% and |> (left-associative); */; binary +/-; comparisons; !; & and && (same level); | and || (same level); <- (statement only in R02). Comparisons non-associative in the MVP. Lexer recognizes %% as a special complete token and %...% through next %, never across newline; unclosed token is an error. R01 parses colon and special infixes, even when lowering is deferred. R01 accepts pure numeric scalar expressions, bool comparisons of supported homogeneous scalars, logical scalar !/&&/||, strings/null, parentheses and statically whitelisted scalar calls (abs, sqrt, floor, ceiling, trunc). No arbitrary identifier references, assignments, general calls or vector operations until their cards. R01 emits string literals as @quote and performs static scalar type checks; & and | reserved until vector semantics. Static types for R01 prevent Core truthiness or equality from silently changing R semantics. R01 %% only on provably safe integer operands; %/% deferred to R03 unless exact checked implementation. Do not map R round to Core round (different ties). Core registry has no @sin/@exp: add portable library implementations in R06a, not invented calls.

## S02/S03/S07: binding, calls, control

R blocks do not create scope. Function scope and lexical binding IDs are frontend concerns. A complete editor program is a local expression: sequential assignments become nested @let; recursion uses @letrec. Core closures capture an environment object, not a deep value copy. With unique binding IDs and local rebinding, earlier captures retain the old binding. This is a deliberate restricted snapshot-like fjR behavior; reject detectable dependence on later captured-variable reassignment in MVP, no mutable R environments or <<-. No forward binding except self recursion; no uncertain conditional first definitions. R02 supports local parameter reassignment, explicit return and implicit final expression. No R promises; eager positional calls first, exact named arguments only with known signature and preserved source evaluation order. No general defaults, ... or partial matching; Core defaults evaluate at closure creation, unlike R. Use @apply for computed function values with evaluated @list args, not a second source evaluation.

Control lowering contract: (state, control, value), with deterministic binding-ID order, normal/break/next/return tags. Use @let/@letrec/@if; loop consumes its own break/next, return propagates. R for evaluates iterable once, iterates values and preserves final iterator binding (empty loop initializes iterator to NULL); while reevaluates condition. if requires one logical scalar, no Core truthiness shortcut. Existing FJScript compileLoop/lowerLoopBody are nested functions with token heuristics and incomplete structured return; extract only proven common helpers, no R-to-JS compiler and no wholesale shared parser.

## S04/S05/S06: values and numeric boundary

R01 scalar finite numbers, booleans, strings, null. Use portable safe-integer/finite-double subset (JS rejects unsafe integral arithmetic; Python accepts larger ints). R03/R04: scalars are length-one values at the R API, homogeneous flat JSON arrays are vectors; NULL distinct from empty array. Lists use validated data records, e.g. {"type":"fjr.list.v1","items":[...],"names":null}; names either null or parallel string array, exact matching, not object keys. No authority follows from a type tag; validate entire shape and bounds. Named atomic vectors, typed empty vectors, factors and full coercion deferred; document untyped empty vector limitation. R03 logical→numeric explicitly, reject mixed character/numeric operations initially; no JS coercion. Exact recycling and scalar broadcast; incompatible non-multiple lengths error, empty operand gives empty vector. R04 positive 1-based indexing first; 0/negative/logical and replacement gated by tests; never directly use @get with R index. R07 defines tagged missing/nonfinite values and propagation; before then reject NA/NaN/Inf and nonfinite arithmetic, never serialize them to null. No implicit FJSON record declaration or @-key injection from R data.

## S08/S09/S10: modules, interop, acceleration

Use existing JSONL ModuleLoader with `modules/r.fjsonl` and namespace exports `@name@r`; @namespace/@import are loader directives, not core forms. Explicit host install/import once in R03; no arbitrary R library() or runtime network. Prefer portable FJSON closures over duplicated JS/Python natives; only add ordinary validated library operations when necessary, preserve existing registry semantics. Native additions require JS/Python parity, function_registry.json and sync-registry check where applicable. Module metadata is not a capability grant. Core @map(fn,array) and @reduce(fn,array,initial) invoke callbacks via interpreter; use them, not JS callback execution. Core @range is exclusive and integer-only, @get zero-based, @sum variadic; adapters needed. Existing J reshape/ravel is row-major; R matrices require explicit column-major metadata and layout adapter. Matrix product is not elementwise multiplication.

R05a registers fjr in studio/languages.mjs; compile/convert to FJSON/FJ@nice, no reverse translation or fjR formatter initially. Editor runs a complete local program; no promise of persistent assignments between runs. R05b shell initially same complete-program semantics; persistent REPL is a separately tested opt-in session adapter, no second interpreter or hidden environment. Existing global FJSON data interop only through explicit allowlisted binding contract. No automatic fjR .fjapp support. Primary .fjr; .R explicit import; fix existing .fjs classification in same focused file-codec work. Reuse tab model, command registry, source editor, Workspace, recovery; extend allowlists, maintain old snapshots. Standalone builder explicitly inlines modules, including worker dependencies. R05a interpreter-first; R10 needs stable execution facade, purity/shape analysis, visible fallback and precision comparisons. No automatic GPU equivalence claim.

## S11: percent infixes

`a %foo% b` resolves a lexically bound binary function declared as `` `%foo%` <- function(a,b) ... ``. Lower to normal prefix call on compiler-owned binding, operands evaluated once left-to-right. Unknown name, wrong arity, unclosed % token and reserved builtin override are errors. Builtins `%%`, `%/%`, `%in%`, `%*%` reserved; %o% and %x% reserved when implemented in R08. No implicit magrittr %>%; a user-defined eager binary function is allowed but not NSE. Native |> rewrites into first positional argument of known call in R06a; no placeholder or repeated evaluation.

## S12: Apply family

lapply(X,FUN) returns tagged list even if all results scalar or X empty; sapply uses same mapping once, simplifies only nonempty homogeneous compatible scalar results, otherwise list. simplify=FALSE returns list. Preserve supported names; USE.NAMES/character name derivation deferred. No ...; closure for extra args. Matrix simplification and apply/mapply/vapply R08. Reduce uses existing fold semantics with documented empty/initial cases. Callback arity, resource limits and capabilities remain checked; no inference that arbitrary callback is pure or parallelizable.

## S13: plot

R06b plot(y) uses 1..length(y); plot(x,y,type="p"|"l"|"b",main,xlab,ylab) produces portable record {"type":"fjr.plot.v1","x":[...],"y":[...],"mode":"p","main":"","xlab":"","ylab":""}. Validate finite equal-length numeric arrays (1–1000 points), finite axis span, bounded labels (≤ 256 characters each), exact allowed keys/mode; reject malformed records at host rendering boundary. Constant/single-point axes handled without divide by zero. No raw HTML, external resources or JS; use existing safe SVG/DOM patterns. Results controller is text-only; add a separate trusted plot-rendering path for validated final results, preserving text output for all other values. No implicit graphics device or side effect for discarded intermediate values; multiple plots/lines/points/hist/barplot/boxplot/curve later. PlotSpec creation portable in both runtimes; no DOM in module. Jupyter renderer later.

## Design fixtures and limitations

See tests/fjr_design.json: hand-written Core AST sketches for assignment, closure, recursive state, percent operator, map and quoted strings. These are not generated by a compiler, nor claims of R execution. JS/Python runners test the same expected values. Future R01 adds parser fixtures; R02 extends state/control tests. No production code in R00.

Out of MVP: CRAN, WebR, R promises, S3/S4/R6, formulas/NSE, arbitrary source/eval/get/assign, FFI, filesystem/process/network, full R coercion and graphics devices. No changes to Core 0.3 or existing language behavior.

### R02a implementation boundary

A complete source program compiles into nested local `@let` bindings. Source rebinding gets a fresh generated name (`@__fjr_bN`), so closures capture the earlier lexical binding by construction, unlike mutable R environments. Direct function definitions use `@letrec` for self-recursion. Function parameters are required and positional; arguments eagerly evaluated left-to-right. Custom backtick `%name%` functions lower to ordinary binary calls, never dynamic dispatch. `if (logical) scalar else scalar` requires a statically recognized logical condition and explicit `else`. `return(expression)` only works in terminal function-body position. Braces are supported as function-body sequencing and do not establish another R scope. No `for`/`while`, break/next, early returns, assign-in-condition, promises, or NSE in R02a. No mutable host environment is exposed; all code remains portable JSON Core 0.3. Generated AST and source text are limited by the R01 budgets. Deferral is explicit in the parser diagnostics, not silent semantic approximation.

### R02b1 restricted state-threaded while

For a `while (condition) { body }` statement, all currently visible lexical bindings are passed as function parameters to a generated recursive Core closure (`@letrec`). The boolean scalar condition is reevaluated per invocation. The braced body is translated with those parameters in its frontend symbol table; assignments create fresh generated IDs and a tail call with updated values. On termination, the recursive function returns `@list` of final binding values, and the surrounding program creates new bindings by `@get` indices. This preserves sequencing and local rebinding across iterations without mutable interpreter environments. It is not full R execution: new body bindings, nested loops, `break`/`next`, returns from loops and conditional mutation are rejected; only already-bound variables can be assigned. Functions and local parameters may be captured by value, not mutable R reference environments. Compiler output remains bounded and portable Core 0.3. Add limits/fuel benchmarks before general recursive workloads; interpreter maxSteps is the runtime guard, not a proof of bounded call stack.


### R02b2 control flow

Braced `for (i in a:b)` accepts provably integer scalar bounds, evaluated once,
including descending and singleton ranges. The iterator remains bound after the
loop. Braced `while`, `for`, and `if/else` thread existing lexical bindings
through tagged Core lists containing a control tag, state and value. A loop
consumes its own break/next and propagates function return. `return(expression)`
can exit early from a function, including inside a loop or conditional.
Assignments in control blocks must preserve known binding types. New bindings
in blocks, nested for iterators without an existing binding, and function
rebinding in blocks are deferred. General vectors, standalone colon expressions,
unbraced loop bodies and mutable R environments remain unsupported. Execution
uses existing recursion and step limits.
