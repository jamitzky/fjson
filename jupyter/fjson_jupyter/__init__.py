"""Load in IPython with %load_ext fjson_jupyter."""
from .session import FjsonSession


def load_ipython_extension(ipython):
    from .magics import FjsonMagics
    from .inspector import register_inspection
    magics = FjsonMagics(ipython)
    ipython.register_magics(magics)
    register_inspection(ipython, magics)
