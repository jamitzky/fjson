"""Restricted typed lowering for lexical FJSON bindings.

Only unary positional functions with Int parameters are supported.
Arithmetic names are fixed and cannot be shadowed.
"""
from fj2lean import InputError, MAX_DEPTH

def binding_name(name, path):
    if (type(name) is not str or not name.startswith("@") or len(name) < 2
            or name in {"@quote", "@function", "@let", "@letrec", "@if",
                        "@and", "@or", "@try", "@apply", "@plus", "@times"}):
        raise InputError(path + ": invalid or reserved binding")
    return name

def ty_code(ty):
    if ty in ("int", "bool", "json"):
        return "." + ty
    return "(.fn " + ty_code(ty[0]) + " " + ty_code(ty[1]) + ")"

def var_code(index):
    code = ".here"
    for _ in range(index):
        code = "(.there " + code + ")"
    return "(.var " + code + ")"

def json_code(value, depth=0):
    if depth > MAX_DEPTH:
        raise InputError("quoted JSON exceeds depth limit")
    if value is None:
        return ".null"
    if type(value) is bool:
        return "(.bool " + str(value).lower() + ")"
    if type(value) is int:
        return "(Lean.toJson (" + str(value) + " : Int))"
    if type(value) is str:
        # Encode scalar values as Unicode code points to avoid Lean string escapes.
        return "(.str (String.ofList [" + ", ".join(
            "(Char.ofNat " + str(ord(c)) + ")" for c in value) + "]))"
    if type(value) is list:
        return "(.arr #[" + ", ".join(json_code(x, depth+1) for x in value) + "])"
    raise InputError("quoted objects are unsupported in L03")

def lower(value, names=(), path="$", depth=0):
    if depth > MAX_DEPTH:
        raise InputError(path + ": nesting limit exceeded")
    def sub(v, suffix, scope=names):
        return lower(v, scope, path + suffix, depth + 1)
    if type(value) is bool:
        return "bool", "(.bool " + str(value).lower() + ")"
    if type(value) is int:
        return "int", "(.int (" + str(value) + " : Int))"
    if type(value) is str:
        for i, (name, ty) in enumerate(names):
            if value == name:
                return ty, var_code(i)
        raise InputError(path + ": unresolved or unsupported reference")
    if not isinstance(value, list) or not value:
        raise InputError(path + ": unsupported expression")
    op = value[0]
    if op == "@quote" and len(value) == 2:
        return "json", "(.quote " + json_code(value[1]) + ")"
    if op == "@let" and len(value) == 3 and type(value[1]) is dict:
        scope = names
        bindings = []
        for key, expr in value[1].items():
            binding_name(key, path + "[1]")
            ty, code = sub(expr, "[1]." + key, scope)
            bindings.append(code)
            scope = ((key, ty),) + scope
        ty, body = sub(value[2], "[2]", scope)
        for code in reversed(bindings):
            body = "(.bind " + code + " " + body + ")"
        return ty, body
    if op == "@function" and len(value) == 3 and type(value[1]) is list and len(value[1]) == 1:
        name = binding_name(value[1][0], path + "[1]")
        ty, body = sub(value[2], "[2]", ((name, "int"),) + names)
        return ("int", ty), "(.lam " + body + ")"
    if op in ("@plus", "@times") and len(value) == 3:
        a, x = sub(value[1], "[1]")
        b, y = sub(value[2], "[2]")
        if a != "int" or b != "int":
            raise InputError(path + ": integer operands required")
        return "int", "(." + ("add" if op == "@plus" else "mul") + " " + x + " " + y + ")"
    if (op == "@apply" and len(value) == 3 and type(value[2]) is list
            and len(value[2]) == 1 and not (type(value[2][0]) is str and value[2][0].startswith("@"))):
        ft, f = sub(value[1], "[1]")
        at, arg = sub(value[2][0], "[2][0]")
    elif type(op) is str and any(key == op for key, _ in names) and len(value) == 2:
        ft, f = sub(op, "[0]")
        at, arg = sub(value[1], "[1]")
    else:
        raise InputError(path + ": unsupported form or arity")
    if not isinstance(ft, tuple) or ft[0] != at:
        raise InputError(path + ": function argument type mismatch")
    return ft[1], "(.app " + f + " " + arg + ")"

def export_bound(value):
    ty, term = lower(value)
    return ("import FJSON\n\nopen FJSON.Bindings\n\n"
            "def program : Term [] " + ty_code(ty) + " :=\n  " + term +
            "\n\n#check program\n")
