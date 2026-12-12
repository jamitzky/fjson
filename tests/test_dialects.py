import json
from pathlib import Path
import unittest
from fjson import Interpreter, ModuleLoader
from fjson.fjnice import translate
ROOT=Path(__file__).resolve().parents[1]
def read(p): return (ROOT/p).read_text(encoding="utf-8")
class Dialects(unittest.TestCase):
    def test_examples(self):
        profiles=json.loads(read("dialects/profiles.json"))["profiles"]
        for c in json.loads(read("dialects/examples.json")):
            with self.subTest(id=c["id"],profile=c["profile"]):
                p=profiles[c["profile"]]
                ast=translate(c["nice"],p["operators"])
                self.assertEqual(ast,c["ast"])
                for program in (ast,c["ast"]):
                    vm=Interpreter()
                    loader=ModuleLoader(vm,{n:read("modules/"+n+".fjsonl") for n in p["modules"]})
                    for n in p["modules"]: loader.load(json.dumps(["@import",n]))
                    self.assertEqual(vm(program),c["expected"])
