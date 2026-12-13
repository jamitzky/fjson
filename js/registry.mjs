// Generated from fjson/function_registry.json; verified by shared conformance tests.
const functionRegistry = {
  "@quote": {
    "name": "@quote",
    "module": "core",
    "kind": "form",
    "arity": 1,
    "parameters": [
      "Json"
    ],
    "returns": "Json",
    "desc": "Wörtlicher JSON-Operand, ohne Auswertung.",
    "effects": [],
    "pure": true
  },
  "@function": {
    "name": "@function",
    "module": "core",
    "kind": "form",
    "arity": 2,
    "parameters": [
      "Parameters",
      "Expression"
    ],
    "returns": "Closure",
    "desc": "Lexikalische Funktion; Standardwerte werden bei Erzeugung ausgewertet.",
    "effects": null,
    "pure": null
  },
  "@let": {
    "name": "@let",
    "module": "core",
    "kind": "form",
    "arity": 2,
    "parameters": [
      "Bindings",
      "Expression"
    ],
    "returns": "Value",
    "desc": "Lokale sequenzielle Bindungen.",
    "effects": null,
    "pure": null
  },
  "@letrec": {
    "name": "@letrec",
    "module": "core",
    "kind": "form",
    "arity": 2,
    "parameters": [
      "Bindings",
      "Expression"
    ],
    "returns": "Value",
    "desc": "Lokale rekursive Bindungen.",
    "effects": null,
    "pure": null
  },
  "@if": {
    "name": "@if",
    "module": "core",
    "kind": "form",
    "arity": 3,
    "parameters": [
      "Value",
      "Expression",
      "Expression"
    ],
    "returns": "Value",
    "desc": "Wertet ausschließlich den ausgewählten Zweig aus.",
    "effects": null,
    "pure": null
  },
  "@and": {
    "name": "@and",
    "module": "core",
    "kind": "form",
    "arity": null,
    "parameters": [
      "Expression..."
    ],
    "returns": "Value",
    "desc": "Kurzschluss bei falschem Wert.",
    "effects": null,
    "pure": null
  },
  "@or": {
    "name": "@or",
    "module": "core",
    "kind": "form",
    "arity": null,
    "parameters": [
      "Expression..."
    ],
    "returns": "Value",
    "desc": "Kurzschluss bei wahrem Wert.",
    "effects": null,
    "pure": null
  },
  "@try": {
    "name": "@try",
    "module": "core",
    "kind": "form",
    "arity": [
      1,
      2
    ],
    "parameters": [
      "Expression",
      "Expression?"
    ],
    "returns": "Value",
    "desc": "Fängt nur EvaluationError ab.",
    "effects": null,
    "pure": null
  },
  "@apply": {
    "name": "@apply",
    "module": "core",
    "kind": "form",
    "arity": 2,
    "parameters": [
      "Callable",
      "Array"
    ],
    "returns": "Value",
    "desc": "Ruft einen berechneten Funktionswert auf.",
    "effects": null,
    "pure": null
  },
  "@plus": {
    "name": "@plus",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Summe zweier Zahlen.",
    "effects": [],
    "pure": true,
    "example": [
      "@plus",
      20,
      22
    ],
    "algebra": {
      "domain": "exact arithmetic",
      "commutative": true,
      "associative": true,
      "identity": 0
    },
    "optimization_note": "Not a floating-point reassociation guarantee"
  },
  "@minus": {
    "name": "@minus",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Differenz zweier Zahlen.",
    "effects": [],
    "pure": true
  },
  "@times": {
    "name": "@times",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Produkt zweier Zahlen.",
    "effects": [],
    "pure": true,
    "algebra": {
      "domain": "exact arithmetic",
      "commutative": true,
      "associative": true,
      "identity": 1
    },
    "optimization_note": "Not a floating-point reassociation guarantee"
  },
  "@divide": {
    "name": "@divide",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Division; Null ist nicht zulässig.",
    "effects": [],
    "pure": true
  },
  "@pow": {
    "name": "@pow",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Potenz.",
    "effects": [],
    "pure": true
  },
  "@min": {
    "name": "@min",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Minimum.",
    "effects": [],
    "pure": true
  },
  "@max": {
    "name": "@max",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Number",
    "desc": "Maximum.",
    "effects": [],
    "pure": true
  },
  "@lt": {
    "name": "@lt",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Boolean",
    "desc": "Kleiner.",
    "effects": [],
    "pure": true
  },
  "@le": {
    "name": "@le",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Boolean",
    "desc": "Kleiner oder gleich.",
    "effects": [],
    "pure": true
  },
  "@gt": {
    "name": "@gt",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Boolean",
    "desc": "Größer.",
    "effects": [],
    "pure": true
  },
  "@gte": {
    "name": "@gte",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Number",
      "Number"
    ],
    "returns": "Boolean",
    "desc": "Größer oder gleich.",
    "effects": [],
    "pure": true
  },
  "@mod": {
    "name": "@mod",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Integer",
      "Integer"
    ],
    "returns": "Integer",
    "desc": "Ganzzahliger Rest.",
    "effects": [],
    "pure": true
  },
  "@negate": {
    "name": "@negate",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Number",
    "desc": "Negation.",
    "effects": [],
    "pure": true
  },
  "@abs": {
    "name": "@abs",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Number",
    "desc": "Absolutbetrag.",
    "effects": [],
    "pure": true
  },
  "@floor": {
    "name": "@floor",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Integer",
    "desc": "Abrunden.",
    "effects": [],
    "pure": true
  },
  "@ceil": {
    "name": "@ceil",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Integer",
    "desc": "Aufrunden.",
    "effects": [],
    "pure": true
  },
  "@trunc": {
    "name": "@trunc",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Integer",
    "desc": "Abschneiden.",
    "effects": [],
    "pure": true
  },
  "@round": {
    "name": "@round",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Integer",
    "desc": "Rundung, bei halben Werten von null weg.",
    "effects": [],
    "pure": true
  },
  "@sqrt": {
    "name": "@sqrt",
    "module": "math",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Number"
    ],
    "returns": "Number",
    "desc": "Quadratwurzel.",
    "effects": [],
    "pure": true
  },
  "@not": {
    "name": "@not",
    "module": "logic",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Value"
    ],
    "returns": "Boolean",
    "desc": "Negiert Wahrheitswert.",
    "effects": [],
    "pure": true
  },
  "@eq": {
    "name": "@eq",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Boolean",
    "desc": "Strukturelle Gleichheit.",
    "effects": [],
    "pure": true
  },
  "@get": {
    "name": "@get",
    "module": "sequence",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Array|Object",
      "Integer|String"
    ],
    "returns": "Value",
    "desc": "Index ab 0 oder Objektschlüssel.",
    "effects": [],
    "pure": true
  },
  "@keys": {
    "name": "@keys",
    "module": "sequence",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Array|Object"
    ],
    "returns": "Array<String>",
    "desc": "Aufzählbare eigene Objektschlüssel oder Array-Indizes als Strings.",
    "effects": [],
    "pure": true
  },
  "@length": {
    "name": "@length",
    "module": "sequence",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Array|Object"
    ],
    "returns": "Integer",
    "desc": "Anzahl der Listenelemente oder Felder.",
    "effects": [],
    "pure": true
  },
  "@list": {
    "name": "@list",
    "module": "sequence",
    "kind": "function",
    "arity": null,
    "parameters": [
      "Value..."
    ],
    "returns": "Array",
    "desc": "Erzeugt eine Liste.",
    "effects": [],
    "pure": true
  },
  "@range": {
    "name": "@range",
    "module": "sequence",
    "kind": "function",
    "arity": [
      1,
      2,
      3
    ],
    "parameters": [
      "Integer",
      "Integer?",
      "Integer?"
    ],
    "returns": "Array",
    "desc": "Ganzzahlbereich mit optionaler Schrittweite.",
    "effects": [],
    "pure": true
  },
  "@map": {
    "name": "@map",
    "module": "sequence",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Callable",
      "Array"
    ],
    "returns": "Array",
    "desc": "Wendet Funktion auf jedes Element einer Liste an.",
    "effects": null,
    "pure": null,
    "example": [
      "@map",
      [
        "@function",
        [
          "@x"
        ],
        [
          "@times",
          "@x",
          "@x"
        ]
      ],
      [
        "@range",
        4
      ]
    ]
  },
  "@filter": {
    "name": "@filter",
    "module": "sequence",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Callable",
      "Array"
    ],
    "returns": "Array",
    "desc": "Filtert eine Liste.",
    "effects": null,
    "pure": null
  },
  "@reduce": {
    "name": "@reduce",
    "module": "sequence",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Callable",
      "Array",
      "Value"
    ],
    "returns": "Value",
    "desc": "Linksfaltung mit Startwert.",
    "effects": null,
    "pure": null
  },
  "@unify": {
    "name": "@unify",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Unifikation.",
    "effects": [],
    "pure": true
  },
  "@membero": {
    "name": "@membero",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Array",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Mitgliedschaft.",
    "effects": [],
    "pure": true
  },
  "@patho": {
    "name": "@patho",
    "module": "logic",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Value",
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Pfadabfrage.",
    "effects": [],
    "pure": true
  },
  "@graph": {
    "name": "@graph",
    "module": "graph",
    "kind": "function",
    "arity": [
      1,
      2
    ],
    "parameters": [
      "Value",
      "Object?"
    ],
    "returns": "Graph",
    "desc": "Graphsicht.",
    "effects": [],
    "pure": true
  },
  "@edgeo": {
    "name": "@edgeo",
    "module": "graph",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Value",
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Kantenabfrage.",
    "effects": [],
    "pure": true
  },
  "@matcho": {
    "name": "@matcho",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Partieller Mustervergleich.",
    "effects": [],
    "pure": true
  },
  "@nodeo": {
    "name": "@nodeo",
    "module": "graph",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Graph",
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Knotenabfrage.",
    "effects": [],
    "pure": true
  },
  "@record": {
    "name": "@record",
    "module": "logic",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Object"
    ],
    "returns": "Pattern",
    "desc": "Objektmuster; kein allgemeiner Objektkonstruktor.",
    "effects": [],
    "pure": true
  },
  "@some": {
    "name": "@some",
    "module": "logic",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Value"
    ],
    "returns": "Pattern",
    "desc": "Existenzmuster.",
    "effects": [],
    "pure": true
  },
  "@neqo": {
    "name": "@neqo",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Ungleichheitsziel.",
    "effects": [],
    "pure": true
  },
  "@ge": {
    "name": "@ge",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Verzögertes Größer-gleich-Ziel.",
    "effects": [],
    "pure": true
  },
  "@project": {
    "name": "@project",
    "module": "logic",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Callable",
      "Array",
      "Value"
    ],
    "returns": "Goal",
    "desc": "Verzögerte Berechnung.",
    "effects": null,
    "pure": null
  },
  "@choice": {
    "name": "@choice",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Goal",
      "Goal"
    ],
    "returns": "Goal",
    "desc": "Alternative Ziele.",
    "effects": [],
    "pure": true
  },
  "@conj": {
    "name": "@conj",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Goal",
      "Goal"
    ],
    "returns": "Goal",
    "desc": "Konjunktion von Zielen.",
    "effects": [],
    "pure": true
  },
  "@run": {
    "name": "@run",
    "module": "logic",
    "kind": "function",
    "arity": 3,
    "parameters": [
      "Integer",
      "Value",
      "Goal"
    ],
    "returns": "Array",
    "desc": "Begrenzte Suche.",
    "effects": null,
    "pure": null
  },
  "@doku": {
    "name": "@doku",
    "module": "meta",
    "kind": "function",
    "arity": null,
    "parameters": [
      "String..."
    ],
    "returns": "Array|Object",
    "desc": "Ohne Argument: Namen; mit Name: Metadaten; suche: Textsuche.",
    "effects": [],
    "pure": true,
    "example": [
      "@doku",
      "map"
    ]
  },
  "@sum": {
    "name": "@sum",
    "module": "sequence",
    "kind": "function",
    "arity": null,
    "parameters": [
      "Number..."
    ],
    "returns": "Number",
    "desc": "Variadische Summe; neutrales Element 0.",
    "effects": [],
    "pure": true,
    "algebra": {
      "domain": "exact arithmetic",
      "commutative": true,
      "associative": true,
      "identity": 0
    },
    "optimization_note": "Not a floating-point reassociation guarantee"
  },
  "@product": {
    "name": "@product",
    "module": "sequence",
    "kind": "function",
    "arity": null,
    "parameters": [
      "Number..."
    ],
    "returns": "Number",
    "desc": "Variadisches Produkt; neutrales Element 1.",
    "effects": [],
    "pure": true,
    "algebra": {
      "domain": "exact arithmetic",
      "commutative": true,
      "associative": true,
      "identity": 1
    },
    "optimization_note": "Not a floating-point reassociation guarantee"
  },
  "@at": {
    "name": "@at",
    "module": "sequence",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Array",
      "Integer"
    ],
    "returns": "Value",
    "desc": "Index ab 0 oder negativ vom Ende.",
    "effects": [],
    "pure": true
  },
  "@fold1": {
    "name": "@fold1",
    "module": "sequence",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Callable",
      "Array"
    ],
    "returns": "Value",
    "desc": "Linksfaltung mit erstem Element als Startwert.",
    "effects": null,
    "pure": null
  },
  "@textlength": {
    "name": "@textlength",
    "module": "sequence",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "String"
    ],
    "returns": "Integer",
    "desc": "Anzahl Unicode-Codepoints, keine Graphemcluster.",
    "effects": [],
    "pure": true
  },
  "@divexact": {
    "name": "@divexact",
    "module": "math",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Integer",
      "Integer"
    ],
    "returns": "Integer",
    "desc": "Exakte ganzzahlige Division im sicheren Integerbereich; Fehler bei Rest.",
    "effects": [],
    "pure": true
  },
  "@ne": {
    "name": "@ne",
    "module": "logic",
    "kind": "function",
    "arity": 2,
    "parameters": [
      "Value",
      "Value"
    ],
    "returns": "Boolean",
    "desc": "Ungleichheit gemäß struktureller JSON-Gleichheit.",
    "effects": [],
    "pure": true
  },
  "@type": {
    "name": "@type",
    "module": "functional",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Value"
    ],
    "returns": "String",
    "desc": "Laufzeittyp oder expliziter nicht reservierter String-Tag type eines Objekts.",
    "effects": [],
    "pure": true
  },
  "@dispatch": {
    "name": "@dispatch",
    "module": "functional",
    "kind": "function",
    "arity": 1,
    "parameters": [
      "Array<[String,String,Callable]>"
    ],
    "returns": "Callable",
    "desc": "Dyadischer Multiple Dispatch: exakte Typ-Paare vor einfachen Wildcards, dann doppelte Wildcard. Fehler bei Mehrdeutigkeit oder fehlender Signatur.",
    "effects": null,
    "pure": null
  }
};
function registryDistance(a,b) {
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=0;i<a.length;i++){
    const next=[i+1];
    for(let j=0;j<b.length;j++) next.push(Math.min(next[j]+1,row[j+1]+1,row[j]+Number(a[i]!==b[j])));
    row=next;
  }
  return row[b.length];
}
export function lookupDoku(...args) {
  const names=Object.keys(functionRegistry).sort();
  if(!args.length) return names;
  if(!args.every(a=>typeof a==="string")) throw new Error("doku expects strings");
  if(args[0]==="suche") return names.filter(n=>args.slice(1).some(t=>JSON.stringify(functionRegistry[n]).toLowerCase().includes(t.toLowerCase())));
  if(args.length!==1) throw new Error("doku expects a name or suche, terms");
  const name=args[0].startsWith("@")?args[0]:"@"+args[0];
  if(!Object.hasOwn(functionRegistry,name)) throw new Error("unknown documentation name: "+name+"; suggestions: "+names.map(n=>[n,registryDistance(n,name)]).sort((a,b)=>a[1]-b[1]).slice(0,3).map(x=>x[0]).join(", "));
  return JSON.parse(JSON.stringify(functionRegistry[name]));
}
