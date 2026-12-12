"""IPython bindings. The cell body always goes directly to the chosen parser."""
from functools import wraps
from time import perf_counter

from IPython.core.error import UsageError
from IPython.core.magic import (Magics, cell_magic, line_cell_magic, line_magic,
                                magics_class, no_var_expand)
from IPython.core.magic_arguments import argument, magic_arguments, parse_argstring

from fjson import FjsonError
from fjson.fjnice import ParseError, translate
from .session import FjsonSession, check_name, data_copy


def user_errors(func):
    @wraps(func)
    def wrapped(*args, **kwargs):
        try:
            return func(*args, **kwargs)
        except (FjsonError, ParseError, ValueError, ArithmeticError, RecursionError) as exc:
            raise UsageError(f"FJSON ({type(exc).__name__}): {exc}") from None
    return wrapped


@magic_arguments()
@argument("-i", "--input", action="append", default=[], metavar="NAME")
@argument("-o", "--output", metavar="NAME")
@argument("--time", action="store_true")
def options():
    """Import named Python data, export a result and optionally show timing."""


@magics_class
class FjsonMagics(Magics):
    def __init__(self, shell):
        super().__init__(shell)
        self.session = FjsonSession()

    def _import(self, names):
        values = {}
        for name in names:
            if check_name(name) not in self.shell.user_ns:
                raise UsageError(f"Unknown Python variable: {name}")
            values[name] = self.shell.user_ns[name]
        self.session.import_data(values)

    def _execute(self, execute, line, cell):
        if cell is None:
            return execute(line)
        args = parse_argstring(options, line)
        if args.output:
            check_name(args.output)
        self._import(args.input)
        start = perf_counter()
        result = execute(cell)
        if args.time:
            print(f"{(perf_counter()-start)*1000:.3f} ms, "
                  f"{self.session.interpreter.steps} steps")
        if args.output:
            self.shell.user_ns[args.output] = data_copy(result)
            return None
        return result

    @line_cell_magic
    @no_var_expand
    @user_errors
    def fjnice(self, line, cell=None):
        """Evaluate FJ@nice. Cell options: [-i NAME]... [-o NAME] [--time]."""
        return self._execute(self.session.execute_nice, line, cell)

    @line_cell_magic
    @no_var_expand
    @user_errors
    def fjson(self, line, cell=None):
        """Evaluate FJSON. Cell options: [-i NAME]... [-o NAME] [--time]."""
        return self._execute(self.session.execute_json, line, cell)

    @cell_magic
    @user_errors
    def fjcompile(self, line, cell):
        """Show the FJSON syntax tree without evaluating it."""
        if line.strip():
            raise UsageError("%%fjcompile takes no arguments")
        return translate(cell)

    @line_magic
    @no_var_expand
    def fjvars(self, line):
        """List user bindings and their runtime types."""
        return self.session.variables()

    @line_magic
    @no_var_expand
    def fjreset(self, line):
        """Clear FJSON bindings, leaving Python variables alone."""
        if line.strip():
            raise UsageError("%fjreset takes no arguments")
        self.session.reset()

    @line_magic
    @no_var_expand
    @user_errors
    def fjhelp(self, line):
        """Look up a function in the FJSON registry."""
        name = line.strip()
        return self.session.interpreter(["@doku", ["@quote", name]] if name else ["@doku"])

    @line_magic
    @no_var_expand
    @user_errors
    def fjimport(self, line):
        """Copy one or more Python variables into FJSON."""
        if not line.strip():
            raise UsageError("Usage: %fjimport NAME ...")
        self._import(line.split())

    @line_magic
    @no_var_expand
    @user_errors
    def fjexport(self, line):
        """Copy a named FJSON value into Python under the same name."""
        name = line.strip()
        self.shell.user_ns[name] = self.session.export_data(name)
