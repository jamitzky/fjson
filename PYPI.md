# FJSON — Functional Programming in JSON

**FJSON is a functional programming language built on JSON, with a readable FJ@nice syntax and a browser-based development environment.**

FJSON turns JSON values into executable expressions while retaining familiar JSON data structures. Its small, documented language core supports first-class functions, lexical closures, local bindings, recursion, conditionals, and higher-order operations.

The project includes Python and JavaScript implementations of the language core, a browser IDE, and experimental numerical and compilation backends.

## Features

- **Executable JSON:** expressions and programs represented as JSON values.
- **FJ@nice:** a more readable syntax with lambdas, mathematical operators, and functional expressions.
- **Functional core:** lexical scoping, closures, recursion, and higher-order functions.
- **Libraries:** arithmetic, list operations, logic programming and unification, modules, and J-inspired functional combinators.
- **FJSON Studio:** a browser-based IDE with examples, documentation, and interactive output. A standalone HTML edition can be opened locally without a web server.
- **Scientific experimentation:** numerical examples and experimental WebAssembly and WebGPU execution paths.

The stable language specification is **Core 0.3**; the Python package is versioned independently.

## Installation

Requires Python 3.10 or later.

```bash
pip install fjson-lang
```

The distribution is called `fjson-lang`; the Python import package remains `fjson`.

Evaluate a FJ@nice expression (the `--run` flag executes the translated FJSON):

```bash
python -m fjson.fjnice --run '1 + 2'
```

Run a program from a file:

```bash
python -m fjson.fjnice --run --file program.fjn
```

## Example

FJ@nice combines JSON data with expressions:

```text
{
  "x": 1 + 1,
  "values": map(x -> x * x, range(5))
}
```

Result:

```json
{"x": 2, "values": [0, 1, 4, 9, 16]}
```

A function in executable JSON:

```json
["@function", ["@x"], ["@plus", "@x", 1]]
```

This defines a function that adds one to its argument.

## FJSON Studio

Explore FJSON and FJ@nice interactively in the [online Studio](https://jamitzky.github.io/fjson/web/). The [GitHub Releases](https://github.com/jamitzky/fjson/releases) page also provides the standalone offline HTML edition.

## Project status

FJSON is an evolving language and research project. WebAssembly, WebGPU, numerical backends, and LLM-related features are experimental and may have platform-specific limitations. The package does not imply that all Studio features are available in the Python runtime.

## Resources

- [Source code](https://github.com/jamitzky/fjson)
- [Online Studio](https://jamitzky.github.io/fjson/web/)
- [Documentation and handbook](https://jamitzky.github.io/fjson/)
- [Issues](https://github.com/jamitzky/fjson/issues)

**License:** GNU General Public License v3.0.
