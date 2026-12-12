"""Load in IPython with %load_ext fjson_jupyter."""
from .session import FjsonSession


def load_ipython_extension(ipython):
    from .magics import FjsonMagics
    ipython.register_magics(FjsonMagics(ipython))
