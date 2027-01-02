"""FJ@nice compiler for the portable FJSON core; mirrors studio/fjnice.mjs."""
from __future__ import annotations

import json
import math
import re
import unicodedata
from typing import Any


class ParseError(Exception):
    """Syntaxfehler in fjnice-Quelltext."""


TOKEN_SPEC = [
    ("WS", r"\s+"),
    ("ALIAS", r"\.[+\-*/]\."),
    ("NUMBER", r"(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?"),
    ("STRING", r'"(?:[^"\\]|\\.)*"'),
    ("LOGIC", r"![A-Z][A-Za-z0-9_]*"),
    ("ASSIGN", r":="),
    ("ARROW", r"->"),
    ("CLASSARROW", r"=>"),
    ("WITH", r"~"),
    ("AT", r"@"),
    ("OP", r"===|!==|==|!=|<=|>=|[+*/^<>-]"),
    ("PUNCT", r"[{}:\[\](),|]"),
]
TOKEN_RE = re.compile("|".join(f"(?P<{name}>{pat})" for name, pat in TOKEN_SPEC))

ALIASES = {"+":"plus","-":"minus","*":"times","/":"divide","^":"pow","==":"eq","!=":"ne","<":"lt","<=":"le",">":"gt",">=":"gte"}
NAMED_BP = 6
PRECEDENCE = dict(or_=1, and_=2, eq=4, ne=4, lt=4, le=4, gt=4, gte=4, plus=10, minus=10, times=20, div=20, divide=20, pow=30)
PRECEDENCE.update({'or': 1, 'and': 2})
ADD_BP = 10
MUL_BP = 20


# One symbol is one token. Keep structural ASCII and !X in the old lexer.
def symbol(name):
    return len(name) == 1 and not name.isascii() and unicodedata.category(name) in ("Sm", "So")


def word_end(src, start):
    i = start
    while i < len(src) and (src[i] == "_" or src[i].isalpha()):
        i += 1
        while i < len(src) and (src[i] == "_" or (src[i].isalpha() or src[i].isdecimal()) or
                                unicodedata.category(src[i]).startswith("M")):
            i += 1
        if not src.startswith("@", i):
            break
        i += 1
        if i == len(src) or not (src[i] == "_" or src[i].isalpha()):
            return i - 1
    return i


def operator_table(extra):
    table = {
        "===": ("unify", 4), "≡": ("unify", 4),
        "!==": ("neqo", 4), "≠": ("neqo", 4),
        ".And.": ("conj", 2), "∧": ("conj", 2),
        ".Or.": ("choice", 1), "∨": ("choice", 1),
        ".In.": ("membero", 6), "∈": ("membero", 6),
        ".Match.": ("matcho", 6), ".Ge.": ("ge", 6),
        "×": ("times", 20), "÷": ("divide", 20),
    }
    if extra is None:
        return table
    if not isinstance(extra, dict):
        raise ParseError("Operatortabelle muss ein Objekt sein")
    for key, entry in extra.items():
        if not (isinstance(key, str) and symbol(key) and
                isinstance(entry, list) and len(entry) == 2 and
                isinstance(entry[0], str) and entry[0] and
                (symbol(entry[0]) or word_end(entry[0], 0) == len(entry[0])) and
                type(entry[1]) is int and 1 <= entry[1] <= 100):
            raise ParseError("Ungültiger Operator: " + str(key))
        table[key] = entry
    return table


def tokenize(src: str) -> list[tuple[str, str, int]]:
    tokens = []
    pos = 0
    while pos < len(src):
        dotted = src[pos] == "."
        start = pos + int(dotted)
        end = word_end(src, start)
        if end > start and (not dotted or src.startswith(".", end)):
            end += int(dotted)
            tokens.append(("NAMED" if dotted else "IDENT", src[pos:end], pos))
            pos = end
            continue
        if symbol(src[pos]):
            tokens.append(("IDENT", src[pos], pos))
            pos += 1
            continue
        m = TOKEN_RE.match(src, pos)
        if not m:
            raise ParseError(f"unerwartetes Zeichen {src[pos]!r} bei Position {pos}")
        if m.lastgroup != "WS":
            tokens.append((m.lastgroup, m.group(), pos))
        pos = m.end()
    tokens.append(("EOF", "", len(src)))
    return tokens


def wrap_list(items: list) -> list:
    """Beginnt das erste Element mit "@", wird daraus Daten (@list)."""
    if items and isinstance(items[0], str) and items[0].startswith("@"):
        return ["@list", *items]
    return items


class Parser:
    def __init__(self, src: str, operators=None) -> None:
        self.operators = operator_table(operators)
        self.bound = set()
        self.src = src
        self.toks = tokenize(src)
        self.i = 0

    # -- Hilfen -------------------------------------------------------------

    def peek(self, k: int = 0) -> tuple[str, str, int]:
        return self.toks[min(self.i + k, len(self.toks) - 1)]

    def at(self, kind: str, value: str | None = None) -> bool:
        t = self.peek()
        return t[0] == kind and (value is None or t[1] == value)

    def take(self, kind: str, value: str | None = None) -> tuple[str, str, int]:
        if not self.at(kind, value):
            t = self.peek()
            expected = value or kind
            found = t[1] or t[0]
            raise ParseError(f"erwartet {expected!r}, gefunden {found!r} bei Position {t[2]}")
        t = self.peek()
        self.i += 1
        return t

    # -- Grammatik ----------------------------------------------------------

    def program(self) -> Any:
        value = self.item()
        self.take("EOF")
        return value

    def item(self) -> Any:
        """Ein Listenelement oder ein Programm: Deklaration oder Ausdruck."""
        if self.at("IDENT") and self.peek(1)[0] == "ASSIGN":
            name = self.take("IDENT")[1]
            self.take("ASSIGN")
            value = self.expr(0)
            self.bound.add(name)
            return {"@" + name: value}
        return self.expr(0)

    def expr(self, min_bp: int) -> Any:
        start = self.i
        if self.at("OP", "-"):
            minus = self.take("OP", "-")
            next_token = self.peek()
            value = self.expr(25)
            left = -value if next_token[0] == "NUMBER" and next_token[2] == minus[2]+1 and type(value) in (int,float) else ["@negate", value]
        else:
            left = self.postfix(self.primary())
        while True:
            t = self.peek()
            # Low-precedence local bindings: body .with. {x := value}
            if (t[0] == "NAMED" and t[1] == ".with.") or t[0] == "WITH":
                if 1 <= min_bp:
                    break
                operator_index = self.i
                self.i += 1
                self.take("PUNCT", "{")
                outer = self.bound
                self.bound = outer.copy()
                bindings = self.bindings()
                self.bound = outer
                # Reparse when a local name changes operator or Query syntax.
                names = {key[1:] for key in bindings}
                body_tokens = self.toks[start:operator_index]
                if any((v == "Query" and v in names) or
                       (v in self.operators and
                        (v[1:-1] if kind == "NAMED" else v) in names)
                       for kind, v, _ in body_tokens):
                    tokens, end = self.toks, self.i
                    try:
                        self.toks = [*body_tokens, ("EOF", "", t[2])]
                        self.i = 0
                        self.bound = outer | names
                        left = self.expr(0)
                        self.take("EOF")
                    finally:
                        self.toks, self.i, self.bound = tokens, end, outer
                left = ["@let", bindings, left]
                continue
            reverse = False
            if t[1] in self.operators:
                name, bp = self.operators[t[1]]
                local = t[1].strip(".")
                if local in self.bound:
                    name = local
                elif local in ("In", "∈") and name == "membero":
                    reverse = True
            elif t[0] == "IDENT" and symbol(t[1]):
                name, bp = t[1], NAMED_BP
            elif t[0] == "ALIAS":
                op = t[1][1]
                name = ALIASES[op]
                bp = PRECEDENCE.get(name, NAMED_BP)
            elif t[0] == "OP":
                name = ALIASES[t[1]]
                bp = PRECEDENCE.get(name, NAMED_BP)
            elif t[0] == "NAMED":
                name = t[1][1:-1]
                bp = PRECEDENCE.get(name, NAMED_BP)
            else:
                break
            if bp <= min_bp:
                break
            self.i += 1
            right = self.expr(bp-1 if name == 'pow' else bp)
            if reverse:
                left, right = right, left
            left = ["@" + name, left, right]
        return left

    def pipe_call(self, name: str, value: Any) -> Any:
        """x|f ist f(x); x|f(a, _, b) setzt x an die Stelle von _; ohne _ wird x vorn eingesetzt."""
        if not self.at("PUNCT", "("):
            return ["@" + name, value]
        self.i += 1
        args: list = []
        if not self.at("PUNCT", ")"):
            args.append(self.expr(0))
            while self.at("PUNCT", ","):
                self.i += 1
                args.append(self.expr(0))
        self.take("PUNCT", ")")
        holes = args.count("@_")
        if holes > 1:
            used = set()
            def visit(x):
                if isinstance(x, str):
                    used.add(x)
                elif isinstance(x, list):
                    for y in x:
                        visit(y)
                elif isinstance(x, dict):
                    for k, v in x.items():
                        used.add(k)
                        visit(v)
            visit(["@" + name, value, *args])
            i = 0
            while f"@__pipe_{i}" in used:
                i += 1
            temp = f"@__pipe_{i}"
            return ["@let", {temp: value}, ["@" + name, *[temp if a == "@_" else a for a in args]]]
        if holes == 1:
            return ["@" + name, *[value if a == "@_" else a for a in args]]
        return ["@" + name, value, *args]

    def postfix(self, left: Any) -> Any:
        while True:
            if self.at("PUNCT", "|"):
                self.i += 1
                if self.at("PUNCT", "("):
                    self.i += 1
                    target = self.expr(0)
                    self.take("PUNCT", ")")
                    left = ["@apply", target, ["@list", left]]
                    continue
                name = self.take("IDENT")[1]
                if self.at("PUNCT", "["):
                    target = "@" + name
                    while self.at("PUNCT", "["):
                        self.i += 1
                        target = ["@get", target, self.expr(0)]
                        self.take("PUNCT", "]")
                    left = ["@apply", target, ["@list", left]]
                else:
                    left = self.pipe_call(name, left)
            elif self.at("PUNCT", "["):
                self.i += 1
                index = self.expr(0)
                self.take("PUNCT", "]")
                left = ["@get", left, index]
                # An adjacent argument list calls the indexed value.
                while (self.at("PUNCT", "(") and
                       self.peek()[2] == self.toks[self.i-1][2] + len(self.toks[self.i-1][1])):
                    self.i += 1
                    args = []
                    if not self.at("PUNCT", ")"):
                        args.append(self.expr(0))
                        while self.at("PUNCT", ","):
                            self.i += 1
                            args.append(self.expr(0))
                    self.take("PUNCT", ")")
                    left = ["@apply", left, ["@list", *args] if args else []]
            else:
                return left

    def lambda_body(self, params):
        outer = self.bound
        self.bound = outer.union(p[1:] for p in params)
        body = self.expr(0)
        self.bound = outer
        return ["@function", params, body]

    def class_body(self, params):
        if len(set(params)) != len(params):
            raise ParseError("Doppelter Klassenparameter")
        outer = self.bound
        self.bound = outer.union(p[1:] for p in params)
        self.take("CLASSARROW")
        self.take("PUNCT", "{")
        self.reserve_recursive_names()
        fields = self.bindings()
        self.bound = outer
        record = {key[1:]: key for key in fields}
        # Export an identically named parameter without shadowing it.
        recursive = {key: value for key, value in fields.items()
                     if not (key in params and value == key)}
        return ["@function", params, ["@letrec", recursive, record]]

    def reserve_recursive_names(self):
        # letrec makes every binding visible in every initializer.
        depth = 0
        for j in range(self.i, len(self.toks)):
            kind, val, _ = self.toks[j]
            if kind == "PUNCT" and val in "([{":
                depth += 1
            elif kind == "PUNCT" and val in ")]}":
                if depth == 0:
                    break
                depth -= 1
            elif kind == "IDENT" and val == "do":
                depth += 1
            elif kind == "IDENT" and val == "end":
                depth -= 1
            elif depth == 0 and kind == "IDENT" and self.toks[j+1][0] == "ASSIGN":
                self.bound.add(val)

    def bindings(self):
        """Read a declaration object, preserving source order."""
        bindings = {}
        if not self.at("PUNCT", "}"):
            while True:
                name = "@" + self.take("IDENT")[1]
                if name in bindings:
                    raise ParseError("Doppelte Bindung: " + name)
                self.take("ASSIGN")
                bindings[name] = self.expr(0)
                self.bound.add(name[1:])
                if not self.at("PUNCT", ","):
                    break
                self.i += 1
        self.take("PUNCT", "}")
        return bindings

    def primary(self) -> Any:
        kind, val, pos = self.peek()
        if kind == "AT":
            self.i += 1
            name = self.take("IDENT")
            if name[2] != pos + 1 or not self.at("PUNCT", "[") or self.peek()[2] != name[2] + len(name[1]):
                raise ParseError("Erwartet indizierter Methodenaufruf nach @")
            target = "@" + name[1]
            while self.at("PUNCT", "[") and self.peek()[2] == self.toks[self.i-1][2] + len(self.toks[self.i-1][1]):
                self.i += 1
                target = ["@get", target, self.expr(0)]
                self.take("PUNCT", "]")
            args = []
            while True:
                kind, val, p = self.peek()
                prev = self.toks[self.i-1]
                if p <= prev[2] + len(prev[1]) or val == "end":
                    break
                if kind not in ("IDENT", "NUMBER", "STRING", "LOGIC", "AT") and val not in ("(", "[", "{"):
                    break
                arg = self.primary()
                while self.at("PUNCT", "[") and self.peek()[2] == self.toks[self.i-1][2] + len(self.toks[self.i-1][1]):
                    self.i += 1
                    arg = ["@get", arg, self.expr(0)]
                    self.take("PUNCT", "]")
                args.append(arg)
            return ["@apply", target, ["@list", *args] if args else []]
        if kind == "NUMBER":
            self.i += 1
            n = float(val) if any(c in val for c in ".eE") else int(val)
            if isinstance(n, float) and not math.isfinite(n):
                raise ParseError("Zahl außerhalb des Bereichs")
            if abs(n) > 2**53-1 and (isinstance(n, int) or n.is_integer()):
                raise ParseError("Zahl außerhalb des sicheren Integerbereichs")
            return int(n) if isinstance(n, float) and n.is_integer() else n
        if kind == "STRING":
            self.i += 1
            s = json.loads(val)
            return ["@quote", s] if s.startswith("@") or re.fullmatch(r"![A-Z][A-Za-z0-9_]*", s) else s
        if kind == "LOGIC":
            self.i += 1
            return val
        if kind == "IDENT":
            if val in ("let", "letrec"):
                self.i += 1
                self.take("PUNCT", "(")
                self.take("PUNCT", "{")
                outer = self.bound
                self.bound = outer.copy()
                if val == "letrec":
                    self.reserve_recursive_names()
                bindings = self.bindings()
                self.take("PUNCT", ",")
                body = self.expr(0)
                self.take("PUNCT", ")")
                self.bound = outer
                return ["@" + val, bindings, body]
            if val == "do":
                outer = self.bound
                self.bound = outer.copy()
                self.i += 1
                items = []
                if not self.at("IDENT", "end"):
                    items.append(self.item())
                    while self.at("PUNCT", ","):
                        self.i += 1
                        items.append(self.item())
                self.take("IDENT", "end")
                self.bound = outer
                if not items:
                    return None
                return ["@apply", ["@function", [], ["@get", wrap_list(items), len(items)-1]], []]
            if val == "core" and self.peek(1)[1] == "(":
                self.i += 1
                self.take("PUNCT", "(")
                source = json.loads(self.take("STRING")[1])
                self.take("PUNCT", ")")
                return parse_json(source)
            if val in ("true", "false", "null"):
                self.i += 1
                return {"true": True, "false": False, "null": None}[val]
            self.i += 1
            if self.at("ARROW"):
                self.take("ARROW")
                return self.lambda_body(["@" + val])
            if self.at("PUNCT", "("):
                # Aufruf mit beliebig vielen Argumenten: name(a, b) -> ["@name", a, b]
                self.i += 1
                args = []
                if not self.at("PUNCT", ")"):
                    args.append(self.expr(0))
                    while self.at("PUNCT", ","):
                        self.i += 1
                        args.append(self.expr(0))
                self.take("PUNCT", ")")
                if val == "if" and len(args) == 2:
                    args.append(None)
                return ["@run" if val == "Query" and val not in self.bound else "@" + val, *args]
            return "@" + val
        if kind == "PUNCT" and val == "(":
            if self.is_lambda_params():
                params = self.params()
                if self.at("CLASSARROW"):
                    return self.class_body(params)
                self.take("ARROW")
                return self.lambda_body(params)
            self.i += 1
            value = self.expr(0)
            self.take("PUNCT", ")")
            return value
        if kind == "PUNCT" and val == "{":
            self.i += 1
            if self.at("IDENT") and self.peek(1)[0] == "ASSIGN":
                return self.bindings()
            obj = {}
            if not self.at("PUNCT", "}"):
                while True:
                    key = json.loads(self.take("STRING")[1])
                    if key in obj:
                        raise ParseError("Doppelter Objektschlüssel: " + repr(key))
                    self.take("PUNCT", ":")
                    obj[key] = self.expr(0)
                    if not self.at("PUNCT", ","):
                        break
                    self.i += 1
            close = self.take("PUNCT", "}")
            if any(k.startswith("@") for k in obj):
                try:
                    return ["@quote", parse_json(self.src[pos:close[2]+1])]
                except (ValueError, ParseError) as exc:
                    raise ParseError("Objekte mit @-Schlüsseln müssen reine JSON-Daten sein") from exc
            return obj
        if kind == "PUNCT" and val == "[":
            self.i += 1
            items = []
            if not self.at("PUNCT", "]"):
                items.append(self.item())
                while self.at("PUNCT", ","):
                    self.i += 1
                    items.append(self.item())
            self.take("PUNCT", "]")
            # Beginnt das erste Element mit "@", würde der Interpreter die Liste
            # als Aufruf lesen. @list macht daraus Daten.
            return wrap_list(items)
        shown = val or kind
        raise ParseError(f"unerwartet {shown!r} bei Position {pos}")

    def is_lambda_params(self) -> bool:
        """Prüft, ob ab der aktuellen Klammer "(a, b) ->" folgt."""
        j = self.i + 1
        if self.toks[j][:2] == ("PUNCT", ")"):
            return self.toks[j+1][0] in ("ARROW", "CLASSARROW")
        if self.toks[j][0] != "IDENT":
            return False
        while True:
            if self.toks[j][0] != "IDENT":
                return False
            j += 1
            if self.toks[j][0] == "PUNCT" and self.toks[j][1] == ",":
                j += 1
                continue
            break
        return (self.toks[j][0] == "PUNCT" and self.toks[j][1] == ")"
                and self.toks[j + 1][0] in ("ARROW", "CLASSARROW"))

    def params(self) -> list[str]:
        self.take("PUNCT", "(")
        if self.at("PUNCT", ")"):
            self.i += 1
            return []
        names = ["@" + self.take("IDENT")[1]]
        while self.at("PUNCT", ","):
            self.i += 1
            names.append("@" + self.take("IDENT")[1])
        self.take("PUNCT", ")")
        return names


def parse_json(source: str):
    def pairs(items):
        result = {}
        for k, v in items:
            if k in result:
                raise ParseError("Doppelter Objektschlüssel: " + repr(k))
            result[k] = v
        return result
    def number(s):
        n = float(s) if any(c in s for c in ".eE") else int(s)
        if isinstance(n,float) and not math.isfinite(n):
            raise ParseError("Nicht-endliche Zahl")
        if abs(n)>2**53-1 and (isinstance(n,int) or n.is_integer()):
            raise ParseError("Zahl außerhalb des sicheren Integerbereichs")
        return int(n) if isinstance(n,float) and n.is_integer() else n
    def reject(s):
        raise ParseError("Ungültige JSON-Zahl: "+s)
    return json.loads(source,object_pairs_hook=pairs,parse_int=number,parse_float=number,parse_constant=reject)


def translate(src: str, operators=None) -> Any:
    """Übersetzt fjnice-Text in einen JSON-Wert des fjson-Kerns."""
    if not isinstance(src, str) or len(src) > 200000:
        raise ParseError("Ungültiger oder zu großer Quelltext")
    try:
        return Parser(src, operators).program()
    except (ValueError, RecursionError) as exc:
        raise ParseError(str(exc)) from exc


def main(argv: list[str] | None = None) -> int:
    import argparse
    import sys
    from pathlib import Path
    from .interpreter import FjsonError, Interpreter
    parser = argparse.ArgumentParser(description="Compile fjnice to FJSON, or run it")
    parser.add_argument("source", nargs="?", help="fjnice expression, or - for stdin")
    parser.add_argument("--file", type=Path, help="read source from UTF-8 file")
    parser.add_argument("--run", action="store_true")
    args = parser.parse_args(argv)
    if (args.source is None) == (args.file is None):
        parser.error("provide exactly one expression or --file")
    try:
        source = args.file.read_text(encoding="utf-8") if args.file else sys.stdin.read() if args.source == "-" else args.source
        result = translate(source)
        if args.run:
            result = Interpreter().eval(result)
        print(json.dumps(result, ensure_ascii=True, allow_nan=False, indent=2))
    except (ParseError, FjsonError, OSError, TypeError, ValueError) as exc:
        print(f"fjnice: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

