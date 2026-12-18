"""Run or validate an FJ@ JSON program or JSON data file."""
import argparse
import json
import sys
from pathlib import Path

from .interpreter import FjsonError, Interpreter
from .validation import parse_source, validate_data, validate_source


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate or validate an FJ@ JSON file")
    parser.add_argument("program", type=Path, help="UTF-8 JSON program or data")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="Check FJSON source without executing")
    mode.add_argument("--schema", type=Path, help="Validate input as data against a local schema file")
    parser.add_argument("--strict", action="store_true", help="Treat undetermined checks as failure")
    args = parser.parse_args()
    if args.strict and not (args.check or args.schema):
        parser.error("--strict requires --check or --schema")
    try:
        source = args.program.read_text(encoding="utf-8")
        if args.check or args.schema:
            result = (validate_source(source) if args.check else
                      validate_data(parse_source(source), parse_source(args.schema.read_text(encoding="utf-8"))))
            print(json.dumps(result, ensure_ascii=False))
            return 1 if result["status"] == "invalid" or (args.strict and result["status"] != "valid") else 0
        result = Interpreter().run(source)
        print(json.dumps(result, ensure_ascii=False, allow_nan=False))
    except (OSError, ValueError, TypeError, FjsonError) as exc:
        print(f"fjson: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
