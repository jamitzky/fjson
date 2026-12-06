"""Static, machine-readable standard function registry. Not a capability grant."""
from copy import deepcopy
from difflib import get_close_matches
from importlib.resources import files
import json

_REGISTRY = json.loads(files(__package__).joinpath("function_registry.json").read_text(encoding="utf-8"))

def lookup_doku(*args):
    names = sorted(_REGISTRY)
    if not args:
        return names
    if not all(isinstance(a, str) for a in args):
        raise ValueError("doku expects strings")
    if args[0] == "suche":
        terms = [a.lower() for a in args[1:]]
        return [n for n in names if any(t in json.dumps(_REGISTRY[n], ensure_ascii=False).lower() for t in terms)]
    if len(args) != 1:
        raise ValueError("doku expects a name or suche, terms")
    name = args[0] if args[0].startswith("@") else "@" + args[0]
    if name not in _REGISTRY:
        raise ValueError("unknown documentation name: " + name + "; suggestions: " + ", ".join(get_close_matches(name, names, n=3)))
    return deepcopy(_REGISTRY[name])
