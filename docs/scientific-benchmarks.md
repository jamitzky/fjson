# FJSON scientific benchmark ladder

Goal: validate **semantics, numerical correctness, memory movement, and automatic parallelization** before quoting acceleration figures.

## B1: Periodic 2D diffusion — implemented reference baseline

The first actual FJSON computation solves a 2D heat equation with a five-point stencil and periodic boundaries:

`u[t+1,x,y] = u[t,x,y] + alpha * (left+right+up+down - 4u[t,x,y])`

- `benchmarks/diffusion-2d.mjs`: **FJSON AST evaluated in the real interpreter**, independent JavaScript scalar reference, elapsed times.
- Initial field: `1 + 0.25(sin(2πx/n)+sin(2πy/n))`.
- Analytical amplification per timestep for that mode: `g = 1 - 4 alpha (1 - cos(2π/n))`.
- Verification: maximum field deviation from reference, mean conservation, RMS deviation from `g^steps`.
- Fixed parameters in regression tests: `n = 5,8,12`, four steps, `alpha=0.1`; stable explicit 2D diffusion requires `alpha <= 1/4`.
- Run: `node benchmarks/diffusion-2d.mjs 12 6`. Output JSON includes `interpreterMs`, `referenceMs`, `maxError`, `massDrift`, `rmsError`, `cellsPerSecond`.
- These are microbenchmarks, **not** optimized FJSON results or Fortran performance claims. The JS implementation is only a numerical cross-check, not an HPC gold-standard.
- Required future compiler IR: `stencil`, periodic boundary rule, double buffering, halo metadata; the performance goal is to avoid interpreting a long FJSON tree once per cell.

## B2: CFD solver (planned)

1. 2D lid-driven cavity, incompressible Navier–Stokes / projection method or D2Q9 Lattice Boltzmann as a simpler first target.
2. Precision: divergence norm, mass conservation, centerline velocity benchmark, error vs grid resolution.
3. Exercise: 2D/3D `stencil`, reductions, pressure Poisson solver, boundary conditions, GPU traffic, distributed halo exchange.
4. Compare with NASA NAS Parallel Benchmarks (MG, CG, BT/SP/LU) and, later, HPCG-like sparse solver workloads. **Not claim official NPB/HPCG compatibility.**

## B3: Molecular modelling (planned)

1. Lennard–Jones 3D pair forces with periodic minimum-image convention.
2. Validate Newton's third law, total force near zero, finite-difference force/energy, neighbor-list vs all-pairs, short NVE energy drift.
3. Exercise: distance/broadcast, neighbor-lists and gather/scatter, deterministic reductions, Verlet integration and cell lists.
4. Compare against a separately implemented trusted reference with identical cutoff and units.

## B4: Electronic-structure DFT (planned)

Here DFT means *density-functional theory*, not the discrete Fourier transform.

1. Begin with 1D Kohn–Sham toy model, then helium or H2 in a simple controlled basis before periodic materials.
2. Exercise: complex-valued arrays, FFTs, dense eigensolvers, sparse operators, BLAS/LAPACK, orthogonalization, reductions and self-consistent-field loops.
3. Verify eigenvalue/basis convergence, energies, density normalization, SCF residual, analytical limits.
4. Only later compare converged bulk equations of state against established DFT verification datasets, with functional/pseudopotential/basis specified.

## Reporting contract

Every benchmark should record backend, datatype, device, grid/atom/basis size, thread/workgroup count, compilation and warmup time separately from steady-state execution, memory footprint, numerical errors and any parallelization hints.

Never compare compilation-inclusive latency against steady-state performance without labeling it; never report speedups without comparable reference hardware and accuracy settings.
