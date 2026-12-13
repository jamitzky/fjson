# FJ@ WebAssembly compiler (experimental)

Compiles a deliberately small numeric subset of Core 0.3 directly to a WASM binary, without Binaryen, WABT, network, imports or memory. No language changes.

```js
import {compileWasm, instantiateWasm} from './compiler.mjs';
const code = compileWasm(['@function',['@x','@y'],['@plus',['@times','@x','@x'],['@times','@y','@y']]]);
console.log(code.wat);
console.log(instantiateWasm(code).run(3,4)); // 25
```

Supported: f64 literals and parameters, sequential numeric let bindings, arithmetic + - * /, min/max, negate/abs/sqrt/floor/ceil/trunc, numeric comparisons, boolean constants and lazy if with equal branch types. Numeric intermediate results are checked for finite and safe-integer bounds. WASM traps on invalid arithmetic; the hybrid Studio runner replays pure expressions in the reference interpreter to recover precise errors. A compiled function exported directly assumes the standard operator meanings, not a mutable FJSON environment.

A specialized map–reduce–range fusion emits a bounded WASM loop with no temporary arrays. General arrays, arbitrary maps, recursion, dynamic closures, pow, generic values, effects and SIMD are not yet supported. Studio hybrid execution guards operator identity and conservatively checks maximum reference step/depth cost before execution. Unsupported programs fall back unchanged. The step count shown for compiled programs is an upper bound (both branches are counted). A standalone WASM module does not enforce the FJSON interpreter's dynamic resource policy; the generated code is bounded and loop-free. No performance claim until measured.

Run tests: `node compiler/wasm/test.mjs`.

## Loop fusion

```text
reduce(plus, map(x -> x*x, range(100000)), 0)
```

The library signature is `reduce(fn, items, initial)`. Supported folds use plus, times, min, max, minus or divide over a numeric unary lambda and a literal safe-integer range (one, two or three arguments). Range direction and stride are preserved, as is left-to-right accumulation. Two arrays are eliminated. All intermediate arithmetic remains checked. Fusion requires original operator identities; traps replay the original expression so that errors retain the reference order. The compiler conservatively accounts for the reference work, including eliminated array construction; the default Studio step limit still applies. Use a host-created Interpreter with a larger explicit maxSteps to benchmark 100000 elements. The standalone compiler caps each fused range at 1000000 iterations and total estimated reference work at 100000000. No general array compiler or SIMD yet.

## Linear-memory numeric arrays

`map(x -> x*x, range(100000))` compiles directly to a bounded loop storing f64 values in fixed-size exported WASM memory. The host copies the result to ordinary JSON-compatible arrays using little-endian reads. No input range array is allocated. Top-level maps (including function bodies) accept literal safe-integer ranges and numeric unary closures; arbitrary arrays, nested arrays, dynamic range bounds and SIMD remain unsupported. Output memory is capped at 8 MB plus page rounding. The host must still allow the reference step cost. The output array and the WASM memory both require O(N) space; only the input range is eliminated.

## SIMD

Eligible map–range expressions are vectorized automatically using f64x2 instructions and v128.store. Supported vector operations: add, subtract, multiply, divide, min, max, abs, negation, sqrt. Every arithmetic intermediate is still checked per lane; no reassociation or approximate arithmetic. A scalar tail handles odd array lengths. Branches, local bindings inside callbacks and other unsupported vector forms retain the scalar WASM path. Set `compileWasm(ast,{simd:false})` to disable vectorization. Hybrid execution retries scalar WASM if SIMD module validation fails. Reduction order is unchanged and no SIMD reduction is attempted. No measured speedup is claimed.

## Fixed-length array inputs (host API)

Compile `xs -> map(x -> x*x+1,xs)` with `compileWasm(ast,{inputLength:3})` and invoke the compiled function with `[1,2,3]` or `Float64Array`. Input and output have disjoint fixed-size linear-memory regions. The host checks input length and finite values and copies results into independent arrays. This first input specialization is scalar, accepts only a single fixed-size array parameter, and is not yet automatically selected by Studio. No arbitrary array references or general tensor support.

## Matrix multiplication (host API)

`compileMatrixMultiply(m,k,n)` from `matrix.mjs` emits a fixed-shape checked f64 WASM kernel for A(m×k) times B(k×n). The instance accepts nested arrays and returns a fresh nested array. Dot products accumulate in index order, checking every multiply and add. It is not yet a registered FJSON function or Studio backend feature; no SIMD or BLAS tiling. Shapes are capped at 1024 per dimension and 10 million multiply-add iterations.

## Benchmark

`node compiler/wasm/benchmark.mjs 100000 15` compares the reference interpreter, scalar WASM and SIMD with warmup and median timings. It reports compile+instantiate, kernel-only and execution+array readback separately. The reference result is checked before timing. No speedup is assumed.

## Studio integration

Auto mode specializes map over finite numeric literal arrays and global numeric data arrays. Computed or mixed arrays fall back to the interpreter. `matmul@linalg(A,B)` is a Studio-only checked library binding, with a JavaScript reference and optional WASM backend; it charges the existing evaluation budget. See Help → Tutorial → WASM und wissenschaftliche Anwendungen. No portable core change. D3, Plotly and SQLite are still planned.

CI run 48603291682 (Linux x64, Node 24.22.3, 100000 elements, median of 9): interpreter 44.533 ms, scalar WASM 6.160 ms including readback (kernel 0.428 ms), SIMD 3.868 ms including readback (kernel 0.393 ms). These are one runner's measurements, not general speedup guarantees.

## Persistent Studio tensors

`tensor@wasm([[1,2],[3,4]])` allocates in a session-local bounded WebAssembly.Memory arena. `matmul@wasm(a,b)` imports the same memory into a generated kernel and passes offsets, without JSON readback or input copies. `reshape@wasm(h,[4])` aliases storage with reference counting; `transpose@wasm(h)` copies within the arena using JS DataView. `shape@wasm`, `json@wasm`, `free@wasm`, `stats@wasm` expose shape, explicit readback, release and usage. Handles are identity-based, not serializable capabilities. Reset releases the arena and invalidates handles. Default limits: 16 MiB, 256 handles, rank eight; existing step budget applies. No automatic GC, persistence across reloads, broadcasting or SIMD matrix kernels yet. Tensor APIs require WebAssembly even in interpreter mode.

`map@wasm(fn,t)` compiles a unary positional numeric closure without free variable captures, with original operator identity checks. `reduce@wasm(fn,t,initial)` supports the original six binary arithmetic operators and folds in row-major order. Both use the same arena memory; map allocates only its output, reduce returns a scalar. Unsupported closures fail explicitly (no effectful callback fallback). Scalar kernels for now; no tensor SIMD yet.

## Broadcasting and normalization

`add@wasm`, `sub@wasm`, `mul@wasm`, `div@wasm` accept tensor handles and use right-aligned NumPy-style singleton broadcasting. `softmax@wasm(t)` subtracts the maximum along the last axis before exponentiation. `layernorm@wasm(t,epsilon)` uses Welford population variance along the last axis; learned gamma and beta can be applied separately with mul/add. All six functions access the arena with JavaScript DataView, not compiled WASM kernels yet. No JSON readback is needed. Work is charged to the current session budget; output allocations are released on error. Rank and memory limits remain in force.

## Scaled dot-product attention

`attention@wasm(Q,K,V)` accepts rank-two f64 tensors shaped [queryLength,keyDim], [keyLength,keyDim], [keyLength,valueDim] and returns [queryLength,valueDim]. It computes softmax(Q K^T / sqrt(keyDim)) V with maximum-subtraction softmax. `causalattention@wasm(Q,K,V)` requires equal query and key lengths and excludes all future keys (j > i). It does not evaluate masked scores; no infinity sentinel is stored. Example:

```text
q := tensor@wasm([[1,0],[0,1]])
k := tensor@wasm([[1,0],[0,1]])
v := tensor@wasm([[10,20],[30,40]])
y := causalattention@wasm(q,k,v)
json@wasm(y)
```

The implementation uses JavaScript DataView directly over WASM memory, not compiled WASM or GPU kernels. It stores one temporary score row (8 * keyLength bytes, released even on error), avoiding the full queryLength by keyLength score matrix. Work remains quadratic for equal sequence lengths; no performance claim. The arena enforces memory, handle and conservative step budgets, and checked numeric arithmetic. No batched or multi-head attention, arbitrary mask, KV cache or unequal-length causal offset yet. Core 0.3 is unchanged.

## Batched matrix multiply and multi-head attention

`batchmatmul@wasm(A,B)` multiplies the last two axes; the leading axes use right-aligned singleton broadcasting. A single compiled shared-memory f64 matrix kernel is instantiated per call and reused across batches, passing offsets without input copies. The existing per-matrix shape limit and a total limit of ten million multiply-add iterations apply. No SIMD.

`splitheads@wasm(t,H)` transforms [T,H*D] to [H,T,D], or [B,T,H*D] to [B,H,T,D]. `mergeheads@wasm(t)` performs the inverse permutation and concatenation. Both allocate an arena tensor and copy directly within WASM memory.

`multiheadattention@wasm(Q,K,V)` consumes already projected head-major rank-three or rank-four tensors with identical leading batch/head axes, matching key dimensions and matching K/V sequence lengths. Output has the query sequence length and V feature dimension. `causalmultiheadattention@wasm` additionally requires equal Q/K sequence lengths. The shared attention routine processes one head and one query row at a time; scratch is reused across all heads. The routine and the head permutations use JS DataView, not compiled WASM kernels. Grouped query attention, arbitrary masks and KV caching are not implemented. Projection matrices are external; for example:

```text
x := tensor@wasm([[1,0,1,0],[0,1,0,1]])
w := tensor@wasm([[1,0,0,0],[0,1,0,0],[0,0,1,0],[0,0,0,1]])
p := batchmatmul@wasm(x,w)
q := splitheads@wasm(p,2)
a := causalmultiheadattention@wasm(q,q,q)
merged := mergeheads@wasm(a)
y := batchmatmul@wasm(merged,w)
json@wasm(y)
```

All intermediate handles are explicitly releasable with free@wasm. No Core 0.3 changes.

## RMSNorm, rotary embeddings and SwiGLU

`rmsnorm@wasm(t,epsilon)` normalizes along the last axis without mean subtraction, using a scaled sum of squares. Epsilon must be positive and finite. Apply learned gamma separately using broadcasting: `mul@wasm(rmsnorm@wasm(x,0.00001),gamma)`.

`rope@wasm(t,offset,theta)` accepts [T,D], [H,T,D] or [B,H,T,D], with an even D. Split-half pairing (j,j+D/2) matches the LLaMA-style rotate-half convention. Position is offset+t; offset is a nonnegative safe integer, theta a finite number at least one. Applies the full feature dimension, with no rope scaling or partial rotary dimension. Use separately on projected Q and K, not V. For example `rope@wasm(q,0,10000)`.

`silu@wasm(t)` computes x*sigmoid(x) stably for both signs. `swiglu@wasm(gate,up)` fuses SiLU(gate)*up into one output tensor, requiring identical shapes. Learned projection matrices are external:

```text
g := batchmatmul@wasm(x,wg)
u := batchmatmul@wasm(x,wu)
a := swiglu@wasm(g,u)
y := batchmatmul@wasm(a,wd)
free@wasm(g)
free@wasm(u)
free@wasm(a)
json@wasm(y)
```

All four functions use JS DataView over bounded shared WASM memory, charge work before allocating, and free output on arithmetic errors. No intermediate activation tensor is needed for fused SwiGLU. No compiled SIMD/GPU kernels, trained model import or automatic handle GC yet. Core 0.3 unchanged.

## Grouped query attention and persistent KV cache

`gqa@wasm(Q,K,V)` and `causalgqa@wasm(Q,K,V)` accept head-major [H,T,D] or [B,H,T,D] tensors. Query heads must be a positive multiple of KV heads; K and V share head count and sequence length. Query head h uses KV head floor(h/(Hq/Hkv)). No KV replication. Equal heads give MHA, one KV head gives MQA.

`kvcreate@wasm(keyShape,valueDim)` reserves two private arena tensors with key shape [Hkv,capacity,Dk] or [B,Hkv,capacity,Dk] and corresponding value shape. The cache is an opaque identity handle distinct from ordinary tensors; storage counts toward existing byte/handle limits (two internal tensor handles). `kvappend@wasm(cache,K,V)` copies only the new contiguous tokens per head into reserved slots and returns the new length. It validates dimensions, capacity and work budget before writing; no wraparound or implicit eviction. `kvinfo@wasm(cache)` returns length, capacity and the reserved shapes. `kvclear@wasm(cache)` logically empties it without reallocating; `kvfree@wasm(cache)` releases both backing allocations. Session reset invalidates all handles.

`kvattention@wasm(Q,cache)` computes causal GQA for the latest appended query suffix, with positions length-queryLength ... length-1. The caller must append matching already RoPE-rotated K and unrotated V first and rotate Q with the correct position offset. No arbitrary offsets, sliding windows, per-batch lengths or automatic rollback across separate append/attention calls.

```text
cache := kvcreate@wasm([1,16,2],2)
q := tensor@wasm([[[1,0]],[[0,1]]])
k := tensor@wasm([[[1,0]]])
v := tensor@wasm([[[10,20]]])
n := kvappend@wasm(cache,k,v)
y := kvattention@wasm(q,cache)
json@wasm(y)
```

All cache operations and GQA use JS over shared WASM memory; the attention row scratch is reused across heads. Tests compare full causal GQA against chunked prefill and one-token decoding with unequal query/KV head counts. Core 0.3 unchanged. This is not a full model loader or production inference runtime.

## TinyLLM: executable FJ@nice reference decoder

`embedding@wasm(table,ids)` gathers rows from a rank-two table for a nonempty array of zero-based integer token IDs. `lastargmax@wasm(logits)` returns the lowest ID among maximal logits in the last row of a rank-two tensor.

Open [tinyllm.fjnice](tinyllm.fjnice) and paste its complete single expression into the FJ@nice editor. The model uses two pre-norm decoder blocks, vocab 8, embedding width 4, two query heads, one KV head, head dimension 2, intermediate width 6, RoPE, residuals, SwiGLU, final RMSNorm and an untied LM head. Fixed deterministic synthetic weights, not trained. Input [0,1,2] is a sequence of token IDs, not natural language; greedy argmax produces two more IDs. There is no tokenizer or checkpoint loader.

The example computes full and incremental logits, including a generated token, then frees all owned tensor and cache handles. Readback is only for verification. The tests execute the actual FJ@nice source through the interpreter, check logits against an independent plain-array reference and cached decoding (absolute tolerance 1e-12), and require zero live arena allocations on successful completion. Explicit frees cover the success path; after an execution error use a fresh Studio session to clean up partial handles/caches. No transactional exception cleanup yet. Default interpreter work limits still apply. Core 0.3 unchanged.

## Local safetensors weight import

The restricted reader follows the little-endian safetensors file layout (see https://github.com/safetensors/safetensors). Studio File > Load model weights opens a user-selected local file, without network requests or executable deserialization. File > Close model weights drops the source archive; already imported tensor handles remain valid. Reset session drops both. One source file at a time; failed loads preserve the previous archive.

```text
weightinfo@wasm()
```

`loadweight@wasm("model.layers.0.self_attn.q_proj.weight")` imports a named weight directly to the f64 arena without constructing nested JSON arrays. `loadweighttranspose@wasm(name)` imports a rank-two weight in transposed order, useful for PyTorch [out,in] matrices and FJSON [in,out] multiplication. No extra transpose tensor. Supported source dtypes: F64, F32, F16, BF16, I8, U8. Integer inputs are raw integers, not dequantized model weights. All computations still use f64; nonfinite or unsafe numeric values are rejected.

The reader checks the strict duplicate-rejecting JSON header, bounded nesting, tensor rank/shape, sizes, contiguous nonoverlapping offsets and supported dtypes before import. Unsupported dtypes cause explicit rejection; empty and scalar tensors can be described but not loaded into the positive-rank arena. The browser file limit is 128 MiB, header limit 1 MiB. The whole source file is currently held in a separate ArrayBuffer. Selected tensor import is charged to the current step budget and bounded by arena space; no full checkpoint import, shard index, streaming, native mixed precision or quantized kernels yet.

Studio arena maximum is now 64 MiB (lazy page growth); host-created arenas may explicitly request up to 256 MiB, still bounded by existing handle and step limits. Host default remains 16 MiB. Matrix shape/work limits are unchanged. Core 0.3 unchanged.

## Experimental compact weights and mixed precision

`loadcompact@wasm(name)` and `loadcompacttranspose@wasm(name)` preserve F32, F16 and BF16 storage (16-bit floating-point source bit patterns are copied directly). `cast@wasm(t,"F32")` converts any supported tensor to F32; cast to "F64" restores compatibility with legacy kernels. `tensorinfo@wasm(t)` reports dtype, shape and allocated block bytes, including alignment and quantization scales. JSON readback dequantizes for inspection.

`quantize@wasm(w,4)` or `quantize@wasm(w,8)` requires rank-two weights in [in,out] orientation. Symmetric per-output-column scales are stored as F32; signed codes are in [-7,7] or [-127,127]. Q4 packs two two's-complement nibbles per byte. Zero columns use scale one; quantization scale underflow is rejected. This is a local format, not GGUF/GPTQ/AWQ compatibility. Q4/Q8 cannot be directly imported as existing quantized checkpoints.

```text
w := loadcompacttranspose@wasm("model.layers.0.self_attn.q_proj.weight")
wq := quantize@wasm(w,4)
x := cast@wasm(tensor@wasm([[1,2,3,4]]),"F32")
y := mixedmatmul@wasm(x,wq)
json@wasm(y)
```

The example requires a matching input dimension and explicit release of intermediate handles. `mixedmatmul@wasm(a,b)` accepts F32 activations and F32/F16/BF16/Q8/Q4 rank-two weights. A 16-column tiled JavaScript reference kernel operates directly on the arena, dequantizing individual values and rounding products and accumulations to F32, returning F32. No full-size dequantization buffer or SIMD/GPU acceleration. Work is capped at 20 million multiply-adds plus the session budget. Legacy tensor operations (other than JSON, shape, info, cast, quantize and free) reject compact tensors instead of accidentally reading them as F64. Alignment is eight bytes; Q scales are included in arena accounting. Full mixed-precision transformer, compact KV cache and larger checkpoint streaming remain future work.

## Compiled mixed-precision matrix kernels

Studio `mixedmatmul@wasm(a,b)` now selects a generated WASM kernel for F32 activations and F32/BF16/Q8/Q4 weights, using four output columns per SIMD f32x4 accumulator and scalar tails. Each lane retains the original K order and individually rounded products and sums; checked numeric semantics trap invalid or unsafe intermediates. BF16 is decoded by bit reinterpretation; Q4/Q8 unpack and apply per-column scales in the kernel without materializing a dequantized matrix. Quantized lanes are assembled from scalar unpack operations, not vectorized unpack yet. Matrix-vector (M=1) uses the same fixed-shape generator with one row.

`mixedmatmulscalar@wasm(a,b)` explicitly selects scalar WASM; `mixedmatmulref@wasm(a,b)` retains the JS reference. FP16 currently uses the JS reference in all three functions. If the browser lacks SIMD support, compiled operations fall back to scalar WASM. The arena caches at most 32 instantiated shape/dtype/backend kernels; reset invalidates the cache and memory. Work limit remains 20 million multiply-adds plus interpreter step budget. The host API `mixedMatmul` remains the reference; `compiledMixedMatmul` selects compiled kernels. No speedup claim without a benchmark. Core 0.3 unchanged.

## Mixed-precision TinyLLM

[tinyllm-mixed.fjnice](tinyllm-mixed.fjnice) executes the same two-layer 324-parameter reference architecture and synthetic weights as tinyllm.fjnice. Set the first `bits` binding to 0 (FP32), 8 (Q8) or 4 (Q4). Embeddings and RMSNorm scales remain F32; projection and LM-head matrices are F32 or quantized. `mixedmatmul@wasm` selects compiled WASM kernels. Outputs, residuals, Q/K/V and persistent caches are F32.

The existing binary broadcast, layernorm, rmsnorm, softmax, rope, silu, swiglu, splitheads, mergeheads, attention/GQA, embedding and lastargmax operations now accept F32 as well as F64 activations. Multi-input activation operations require matching dtypes. Nonlinear arithmetic and attention reductions use JS numbers internally, with F32 rounding on output; attention scratch remains F64. This is not a completely F32 arithmetic implementation or a compiled attention kernel. Existing F64-only matmul, batchmatmul, reshape, transpose and compiled map/reduce are unchanged. `kvcreate32@wasm(shape,valueDim)` allocates an F32 cache, with the same append/info/attention/free interface and strict matching dtype. The logical cache info schema is unchanged.

Tests run all three modes via the FJ@nice interpreter, compare logits to the FP64 reference, check full vs cached decoding and require zero live allocations. A cold end-to-end example duration is printed for each mode as diagnostic only, including allocation, quantization and interpreter overhead; it is not a steady-state token-throughput benchmark. Core 0.3 unchanged.

## Streaming local safetensors weights

The original File > Load model weights (eager) path and synchronous loadweight/loadcompact functions remain available for files up to 128 MiB. File > Open streamed weights instead reads only the 8-byte length and bounded JSON header from a user-selected Blob, validating the complete tensor index against file size. No network request, no whole-file ArrayBuffer. File limit 2 GiB, header 1 MiB, individual tensor slice 128 MiB. A single file is supported; no sharded checkpoint index yet.

In a JSON-data tab create a manifest (adapt names and orientations to the checkpoint):
```json
[
  {"name":"model.embed_tokens.weight","mode":"F32","transpose":false},
  {"name":"model.layers.0.self_attn.q_proj.weight","mode":"Q4","transpose":true}
]
```
Select that tab, then File > Prepare weights (JSON manifest). The host reads only each selected tensor range, sequentially. Supported modes: native (F32/F16/BF16), F32, F64, Q8, Q4. Quantized imports compute column scales and packed codes directly from the source slice; no temporary full F32 or F64 tensor. Source slice is eligible for garbage collection after that import. This is tensor-level streaming, not chunked streaming within a tensor.

```text
preparedweights@wasm()
```
```text
wq := takeweight@wasm("model.layers.0.self_attn.q_proj.weight")
```
takeweight transfers ownership exactly once; free@wasm releases it. Untaken handles are released on discard, close, successful replacement or reset. A failed or cancelled preparation releases newly staged handles and does not replace the previous prepared set. Previously taken tensors are not affected by file closure. Preparation uses a user-triggered bounded host budget (1.5 billion charged units total, at most 512 manifest items), separate from the synchronous FJSON interpreter budget; no FJSON code can initiate filesystem reads. Studio arena grows lazily up to 256 MiB with 1024 handles. No model-specific loader, tokenizer, larger matrix work limits or real model inference yet. Core 0.3 unchanged.

## Local ByteLevel BPE and SmolLM2-135M load plan

File > Load tokenizer opens a local tokenizer.json (max 4 MiB). The restricted BPE implementation accepts the GPT-2-style ByteLevel pretokenizer with no prefix space and SmolLM2's individual-digit pretokenizer, byte alphabet, ranked merges, literal special tokens and UTF-8 decode. Unsupported normalization, postprocessing, dropout, prefix-space options or other tokenizer architectures fail explicitly. No executable chat templates or downloads. File > Close tokenizer and Reset session release it. Tokenizer calls are charged and length-bounded.

```text
encode@wasm("Hello world! 123")
```
```text
decode@wasm([0],false)
```
`tokenizerinfo@wasm()` reports vocabulary and merge counts. The second decode argument skips special tokens when true. This is a restricted implementation; compare real token IDs with Hugging Face tokenizers before production use.

For the official HuggingFaceTB/SmolLM2-135M checkpoint, open the safetensors file in streaming mode, load config.json into a JSON-data tab (e.g. data), then run:
```text
smolplan@wasm(data,4)
```
The returned 272-entry manifest checks architecture and exact checkpoint tensor names/shapes. It prepares the 210 projection matrices as Q4 (or Q8 with argument 8), transposed into [in,out] orientation, and embedding and normalization weights as F32. Tied LM head is deliberately not duplicated. Copy the manifest into a JSON-data tab and choose File > Prepare weights (JSON manifest). The official configuration uses 30 layers, hidden 576, FFN 1536, 9 Q heads and 3 KV heads, 49152 vocabulary, theta 100000. This is a validated load plan, not a complete SmolLM2 inference program: tied output projection, per-token work budget, larger matrix work limits, and real checkpoint end-to-end testing remain necessary. Q8 with F32 embeddings may exceed the current arena when activation/cache storage is included. Core 0.3 unchanged.

## Generic FJ@nice Llama decoder and SmolLM2 initialization

[llama-decoder.fjnice](llama-decoder.fjnice) defines the reusable makeDecoder(weights,cfg,capacity) closure. Its ordered weight vector is the smolplan manifest order: embedding, nine weights per layer, final norm. The layer loop is an FJSON reduce; all projection, RoPE, GQA, residual and FFN logic is FJ@nice. Each call consumes one token, appends the layer KV caches and returns last-token logits (step) or a greedy token ID (next). No hidden native Transformer. Tied logits uses the shared [vocab,hidden] F32 embedding matrix directly; generated WASM supports transposed reads without duplicating weights, capped at 32 million multiply-adds (enough for 49152 x 576). Normal mixed matmul limits unchanged.

After preparing the complete Q4 smolplan manifest, execute llama-decoder.fjnice once. Keep config.json bound as data and execute [smol-init.fjnice](smol-init.fjnice) once; it transfers all prepared weights atomically by name, creates 30 FP32 caches of capacity 512. Use one token per invocation:
```text
apply(decoder["next"],[0])
```
For a text prompt run encode@wasm first, feed its token IDs in order (discard early predictions), then feed the last predicted ID repeatedly until EOS (0 for base model) or your context limit. Decode the generated IDs with decode@wasm(ids,true). No automated multi-token loop or chat template yet.

Select File > Run LLM step (large budget) for a real model step; it grants at most 1.5 billion charged tensor operations for that one user-triggered run, retaining the normal interpreter step/depth limit. Ordinary Run remains bounded at the original budget. Synchronous execution may block the UI; no background worker yet. clear accepts an ignored argument and resets all cache lengths; close releases caches and owned weights. If any step or initialization fails, reset the session and reload weights: exception rollback across a layer/model is not implemented. Cache-position preflight rejects inconsistent or full caches. Tests run the actual generic decoder on tiny tied synthetic weights against the independent array reference and check cleanup; the official trained checkpoint has not been run end to end. Core 0.3 unchanged.

## Real checkpoint validation (Node + independent PyTorch)

Run the separate SmolLM2 real checkpoint verification workflow or execute locally with a downloaded HuggingFaceTB/SmolLM2-135M checkpoint pinned to the same revision. The Python script uses transformers/PyTorch on CPU, FP32 arithmetic and original checkpoint weights, with no remote model code. The Node runner uses the actual FJ@nice decoder, compares tokenizer IDs and decode text, then compares every final prompt logit, top-5 IDs and greedy continuation. Native mode preserves checkpoint projection precision, Q8 and Q4 quantize directly. Full logits and timing diagnostics are saved as JSON; no quantized quality threshold or speedup claim. Native numerical thresholds are provisional: max absolute error <0.05, cosine >0.99999, first greedy token equal. For native weights only, the trusted Node host explicitly opts into a 512 MiB arena; browser Studio remains capped at 256 MiB. The runner releases all handles or resets in finally. It does not import network resources itself.

```sh
python compiler/wasm/smol-reference.py checkpoint reference.json --revision YOUR_PINNED_REVISION
node compiler/wasm/smol-verify.mjs checkpoint reference.json native native.json
node compiler/wasm/smol-verify.mjs checkpoint reference.json Q8 q8.json
node compiler/wasm/smol-verify.mjs checkpoint reference.json Q4 q4.json
```

The standalone Studio does not include Node or PyTorch dependencies. The ordinary regression CI stays offline; the separate workflow runs on changes to verification files on the development branch and can be dispatched after merging. No claim of real model success until the verification logs confirm it.

## Automatic text generation in Studio

After loading the tokenizer and initializing the FJ@nice decoder as above, make a JSON-data tab containing:
```json
{"prompt":"Once upon a time","maxNewTokens":16,"eosTokenId":0}
```
Select that tab and File > Generate text (JSON request). The host clears the existing decoder cache, encodes the prompt, consumes its tokens, then greedily feeds back predictions until EOS, the requested limit, or File > Stop generation. Prompt limit 128 IDs, output limit 32 IDs, explicit 1.5 billion charged tensor operations per step. Results shows continuation text, IDs, stop reason and elapsed time. The host only calls the existing FJSON decoder closures; the model architecture remains in FJ@nice. Normal Run and weight preparation are blocked during generation. Reset session invalidates pending generation. The host yields to the browser between token steps, but a single synchronous WASM/JS step may still block the UI. This is cooperative execution, not a Web Worker; a dedicated worker and real-model benchmark remain separate tasks. On a decoder exception reset the session and reload. Core 0.3 unchanged.

## Compact tied BF16 embeddings

The official BF16 SmolLM2 checkpoint now retains its original BF16 embedding table by default, rather than widening it to F32. Embedding lookup writes F32 activations; the tied output kernel decodes BF16 directly in WASM. A source with a different dtype retains the previous F32 import path. The table remains shared, with no second LM head. For SmolLM2-135M this saves exactly 54 MiB of arena storage in all three modes without introducing weight quantization error. Q8 and Q4 still quantize the same projection matrices; results should be compared to the same pinned PyTorch reference. The Node runner reports the actual embedding dtype, and allows optional F32 embedding storage via an environment variable for controlled comparisons. The browser arena limit is unchanged.

## Vectorized weight decode

The generated SIMD kernel now loads four contiguous Q8 codes, sign-extends them to i32x4, converts them to f32x4 and multiplies by a vector of column scales. For byte-aligned Q4 groups (even output width), two packed bytes are shuffled into four signed nibble lanes and expanded without materializing a weight matrix. Odd-width Q4 and transposed tied weights retain the existing safe scalar lane assembly. Non-transposed BF16 weights use a widening SIMD load and bit shift. The previous FP32 rounding order and numerical checks are preserved; tests compare the packed path to the scalar WASM and JS reference exactly across even and odd dimensions. Real checkpoint verification reruns automatically. Speedup is not assumed until measured.

## WebGPU capability and compute diagnostic

Misc > WebGPU compute test requests the browser's high-performance adapter, reports adapter info, shader-f16 and timestamp-query support and relevant storage/workgroup limits. It executes a fixed FP32 matrix-vector WGSL compute shader, reads the four outputs back and verifies [14,-4,8,0]. All temporary buffers and the diagnostic device are destroyed. No model weights, user text or network request are involved. Use HTTPS or localhost and hardware acceleration. This is a device capability check, not a GPU LLM backend or performance benchmark; FJSON model inference still uses CPU WASM. The actual Radeon device must be tested in a browser on the target machine.

### FJSON/J WebGPU heat stencil

`compileGpuHeatStencil2d(width,height,{boundary})` specializes a WGSL FP32 kernel for periodic or Dirichlet boundaries. `runGpuHeatStencil2d(device,input,width,height,alpha,{steps,boundary,value})` uploads one `Float32Array`, dispatches all time steps with two GPU buffers alternating as source and destination, then reads back only the final grid. The current safety cap is one million cells. Settings > Execution backend > WebGPU stencil → WASM fallback enables GPU execution for eligible literal `heatStep2d@j` calls. If WebGPU is unavailable or fails, Studio runs the WASM or interpreter path. Auto mode still chooses the WASM SIMD or interpreter backend. Misc > WebGPU FJSON/J stencil test verifies several shapes and boundaries against an FP32 reference. Run from HTTPS or localhost. GPU results use FP32 and can differ slightly from the FP64 WASM path.

## Experimental persistent WebGPU tensors

Misc > Initialize WebGPU arena requests a GPU device (HTTPS or localhost). No arbitrary shader text or filesystem access is exposed. With the normal Studio interpreter:
```text
a := cast@wasm(tensor@wasm([[1,2,3]]),"F32")
b := cast@wasm(tensor@wasm([[1,2],[3,4],[5,6]]),"F32")
x := gpuupload@wasm(a)
w := gpuupload@wasm(b)
result := gpumatmul@wasm(x,w)
gpuinfo@wasm(result)
```
For compact weights, use an existing BF16, Q8 or Q4 rank-two tensor as b. Upload is explicit and copies packed data and scales once; weights stay in GPU buffers across calls. gpumatmul dispatches generated WGSL with F32 activations and F32/BF16/Q8/Q4 weights, producing F32. Results can be chained without CPU readback. To inspect, select a JSON-data tab containing {"binding":"result"} and Misc > Read GPU tensor (JSON request). Expected example output [[22,28]]. gpufree releases handles; gpustats reports allocated/retired bytes, queue and pipeline cache; Misc > Close WebGPU arena or session reset destroys the device. Release CPU intermediates separately or reset the session.

Limits: 128 MiB default GPU arena (separate from CPU arena), device-specific buffer/binding limits, 32 pending submissions, 32 cached pipelines, 32M multiply-adds per dispatch and normal interpreter budget. Readback limited to 65536 F32 elements. GPU results may differ from CPU due to FMA and backend rounding; the shader does not implement CPU's per-intermediate checked arithmetic. This first GPU kernel is a simple per-output dot product, not optimized workgroup tiling. The existing Llama decoder is not switched to this backend yet; GPU attention, normalization, tied logits, cache and end-to-end verification remain open. Offline tests validate WGSL generation and mock resource protocol; actual shader compilation and GPU execution need a real WebGPU browser. Core 0.3 unchanged.

## Dedicated LLM tab

New > LLM opens a single dedicated local SmolLM2-135M workspace. Select the three files config.json, tokenizer.json and model.safetensors together, choose Q8 (default) or Q4, and Load model. The link opens the pinned Hugging Face model page; no automatic download or server is used. The tab validates the configuration, prepares weights, and initializes the canonical FJ@nice decoder in an isolated Interpreter and 256 MiB arena. Enter a prompt, select 1–32 new tokens and Generate. The text continuation and total generation time appear in the tab, with live progress. Stop cancels between tokens. Unload / cancel load, closing the tab, or Reset session frees the isolated arena. Existing ordinary FJSON tabs and manual decoder bindings are not altered by the LLM tab. Only the base model and CPU/WASM inference are supported; no GPU decoder, chat template, or background worker yet. One tab avoids accumulating model arenas. The canonical decoder source embedded in app.mjs is checked against llama-decoder.fjnice by regression tests. Core 0.3 unchanged.

### Model catalog and sampling

The LLM tab offers Base (pinned revision) and experimental Instruct (main revision) with the same validated 135M architecture. Instruct expects EOS ID 2 and verifies ChatML marker IDs 1/2. It formats one user turn with the official default system message and assistant prefix; arbitrary tokenizer templates are never executed. No multi-turn history yet. Select the corresponding local files; the architecture/EOS checks do not authenticate model provenance. Temperature 0 is greedy; positive temperature enables stable softmax, optional top-k (0 = all), and nucleus top-p over the top-k candidates. Sampling is host-side, the forward pass remains FJ@nice. Greedy remains the default. CPU/WASM is the only selectable execution backend until a GPU decoder is verified. Instruct weights and full browser model runs are not yet independently verified.

### LLM Inspector

The inspector is enabled by default and can be disabled before generation to retain the fast greedy path. It reads the real final-token logits from the existing FJ@nice forward pass, without another model evaluation. It shows the top ten raw logits plus the chosen token (if outside the top ten), full-model probability at T=1, actual sampling probability after temperature/top-k/top-p, model and temperature entropy, filtered entropy, effective vocabulary 2^H, retained support and chosen-token surprisal. Temperature zero keeps the raw model statistics meaningful while actual sampling has zero entropy. Only emitted tokens enter the step history; discarded prefill predictions do not. Each entry is selectable, with an entropy history and JSON export of the bounded history (max 32 tokens) plus the complete most recent logit vector. Individual token labels may display replacement characters for partial UTF-8 bytes; the actual text continuation decodes the complete token sequence. No telemetry or network access. Statistics are computed locally; sorting and readback add overhead. Real checkpoint verification records inspector statistics for its final prompt logits. No layer-wise attention analysis yet.

### Transformer microscope and sparse Logit Lens

Enable the layer microscope in the LLM Inspector before generation. The canonical FJ@nice decoder exposes an optional read-only probe after each block; the original makeDecoder API is preserved, with an additional stepProbe(id,probe) method. Normal step uses a no-op probe. Per emitted token, the microscope measures residual input/output RMS, residual update RMS, cosine similarity, maximum activation magnitude and the actual attention probabilities and entropy per query head. The existing stable softmax rows are observed without recomputing attention. Position indices refer to the current KV context, not generated-token indices. Traces are restricted to single-token rank-three queries, at most 32 heads and 512 keys. The UI shows all 30 layer summaries and allows a layer/head view of the attention weights.

The optional Logit Lens projects the residual after layers 1, 15 and 30 through the model's actual final RMSNorm, learned scale and tied embedding head. It reports five top predictions and entropy at each measured layer. This is a diagnostic projection, not a separately trained intermediate classifier; it adds three vocabulary projections per emitted token and uses a bounded 2.1 billion tensor work budget for traced steps. Normal inference is unchanged. Earlier prefill steps are not traced. Full layer/head records are included in the existing local JSON export. The history is capped by the 32 generated-token limit, and closing or unloading clears it. The model verifier replays the prompt with probes enabled and checks identical logits and final lens argmax, separately from baseline timings. No claim of layer-wise causality or model reasoning.

## WebGPU transformer activations (experimental)

Persistent rank-two FP32 GPU tensors now support `gpurmsnorm@wasm(h,eps)`, `gpuswiglu@wasm(g,u)`, `gpuadd@wasm(a,b)`, `gpumul@wasm(a,b)` and `gpurope@wasm(h,heads,offset,theta)`. RMSNorm uses max-rescaled sums and a 64-lane workgroup reduction; apply learned gamma with gpumul and a [1,hidden] FP32 row. Residual add and multiplication permit row broadcast; SwiGLU requires equal shapes. RoPE operates on token-major [tokens,heads*headDim] projected tensors using the split-half convention; no CPU head split or readback. All operations return separate GPU handles and use the bounded shared dispatch/cache path. No Attention/KV-cache or complete GPU decoder yet. Mock tests check validation and dispatch, not physical GPU arithmetic. Core 0.3 unchanged.

### GPU KV caches and grouped-query attention

`gpukvcreate@wasm(kvHeads,capacity,headDim)` allocates persistent token-major key/value buffers (capacity <=512). `gpukvappend@wasm(cache,k,v)` copies projected rank-two FP32 tensors directly GPU-to-GPU. `gpukvattention@wasm(q,cache,qHeads)` accepts one query token after append and returns token-major output. One WGSL workgroup per query head computes scores, stable softmax and weighted values with shared workgroup storage. Grouping maps query head to KV head. `gpukvinfo`, `gpukvclear`, `gpukvfree` manage lifetime; arena close releases everything. These are single-token causal inference primitives, not arbitrary prefill attention. The 32 pending submission limit still applies, so a complete decoder will need bounded batching/queue flushing. Mock tests do not establish numerical GPU parity.

### Numerical self-test on the user's actual WebGPU adapter

Misc > WebGPU transformer self-test requests a separate high-performance device, runs RMSNorm, SwiGLU, add, row scaling, RoPE, FP32/Q8/Q4 matmul and three successive GQA/KV-cache lengths, compares each output with the independent CPU tensor reference, and reports maximum absolute and scaled error (tolerance 3e-5), adapter information and elapsed total time. All buffers are destroyed on completion. This is a correctness diagnostic, not a model throughput benchmark. Offline Chromium tests verify the menu entry; execute the diagnostic on a real WebGPU browser to establish numerical parity. No hardware performance is assumed from mock tests.

RoPE now precomputes the small positional sine/cosine coefficient table in host FP64, rounds it to FP32 and embeds it in the generated WGSL. The activation tensors remain on the device. This avoids inaccurate adapter-specific transcendental approximations observed in SwiftShader, while retaining the original numerical self-test tolerance. The generated coefficient table is bounded to 8192 entries per trigonometric function. Position-specialized pipeline generation is a correctness-first implementation, not a performance optimization.

### Shared embedding and output projection

`gpuembedding@wasm(table,id)` performs a single GPU token lookup; `gputiedlogits@wasm(x,table)` performs the transposed shared-head projection with a 64-lane reduction per vocabulary entry. Both support native BF16 or FP32 tables, without duplicating weights. The GPU numerical self-test also exercises both FP32 paths. The current kernel specializes on token ID and uses one workgroup per vocabulary entry; batching and persistent parameter buffers are future optimizations.

The self-test now includes FP32 and BF16 shared embedding lookup and tied logits, for 15 total cases. F32 rank-one norm weights are uploaded as [1,hidden] rows for GPU broadcasting.

### Experimental complete GPU forward path

`makeGpuDecoder(gpu,weights,cfg,capacity)` now orchestrates all decoder operations on GPU buffers and reads back only the final logits. It validates all shapes, allocates persistent per-layer caches and flushes once per layer to respect the bounded queue. `step` is asynchronous, `clear` resets cache positions, and `close` frees the caches; uploaded weights remain caller-owned. A failed or cancelled step requires clear before reuse. This host-orchestrated correctness-first decoder is not yet wired into the LLM tab or expressed in FJ@nice; actual SmolLM2 GPU validation and performance optimization remain open. The browser self-test now compares two complete tokens of a deterministic one-layer decoder against independent CPU operations (17 total cases).

### Conversation console

The LLM tab now separates collapsible Config (automatically closes after model load), collapsible Parameters, Generate console, and LLM Inspector. The conversation console retains up to 32 question/answer pairs in the tab; Instruct passes recent complete turns using ChatML into the actual model input. The Base model remains independent text completion, with previous results displayed but not fed back. The prompt budget is 480 tokens plus up to 32 generated tokens, within the 512-token KV capacity. Oldest complete turns are omitted when needed; the console reports context token count and included/omitted turns. Each query currently replays the retained context (no cross-turn KV reuse yet). A stopped partial response is retained and included if nonempty. New conversation clears the visible history and inspector but keeps weights loaded. Unload, reset or tab close clears local session history. No server, persistent storage, or automatic history export. The inspector continues to display the latest query. Core 0.3 unchanged.

### LLM console compute backends

Config offers CPU / WASM (default), experimental WebGPU, and Auto. GPU weights and KV caches are kept in a dedicated per-tab device arena; CPU staging tensors are released when GPU is chosen. Explicit GPU mode reports adapter/load failures instead of silently switching backends. Auto excludes recognized software adapters, compares a short warmed sequence of single-token forward passes, and selects GPU only if at least 10% faster; otherwise it falls back to CPU. This is a startup heuristic, not a long-context benchmark or persistent tuning database. The regular token-probability inspector works with either backend; transformer microscope and Logit Lens currently require CPU. Stopping waits for the current asynchronous forward pass; unloading invalidates the session and destroys its device. No remote inference. Core 0.3 unchanged.

### Local LLM benchmark

The collapsible Benchmark panel measures the currently loaded backend independently of chat history and inspector. It accepts a raw prompt of 1–128 tokens (no ChatML), 2–32 output tokens, and 1–5 repetitions. A short warm-up is excluded; caches are cleared before each repetition and after the benchmark. Greedy generation continues to the fixed length even after EOS for comparable work. Prefill throughput counts all input tokens and sums their measured forward-pass times; TTFT is wall time from the first prompt forward pass to its final prediction, including intervening event-loop yields but excluding tokenization and warm-up. Decode throughput counts only the subsequent output tokens, excluding UI yields. This is sequential token prefill, not a batched prefill kernel. Reports contain individual runs, mean rates, generated IDs, model/precision, adapter metadata, load/quantization/upload timings and active tensor-arena bytes (not total process or peak GPU memory). Up to 16 reports remain in the tab across unload/reload and can be exported as JSON; no persistent storage or network transfer. The same files, prompt and settings can be used to compare CPU and WebGPU sequentially. Software GPU timings are explicitly identified. Physical hardware measurements must be performed on the target device.

### Experimental parallel GEMV

The LLM Config offers Reference (default) or Parallel GEMV with 4, 8, 16 or 32 reduction lanes (32–256 workgroup invocations). Eight adjacent output columns share a workgroup, with independent reductions over K using shared memory and uniform barriers. FP32, BF16, Q8 and Q4 weights use the existing packed layout. The single-row projection kernels are selectable independently of the tied vocabulary head; multi-row GEMM is unchanged. Benchmark reports identify the selected kernel. Parallel reduction changes floating-point summation order. Numerical shader tests cover odd K and N, and the trained GPU console smoke test selects the 8-lane variant. No physical GPU speedup is claimed before measurement.
