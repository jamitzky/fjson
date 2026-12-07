// SPDX-License-Identifier: GPL-3.0-only
// From the supplied Claude Studio, adapted to the reference runtime.
import { lookupDoku } from '../js/registry.mjs';
export const niceExamples = [
  {"title":"Operatoren, let und Multiple Dispatch","items":[{"name":"Potenz und Präzedenz","code":"[2^3^2, -2^2, (-2)^2]"},{"name":"Lokale Bindungen","code":"let({x := 2,\n  y := x + 3}, x * y)"},{"name":"Rekursive Bindung","code":"letrec({fac := n -> if(n <= 1, 1, n*fac(n-1))}, fac(5))"},{"name":"Benannte Dyade","code":"let({mean := (a,b) -> (a+b)/2}, 10 .mean. 20)"},{"name":"Lexikalisches Overloading","code":"let({add := plus, plus := (a,b) -> add(a,b)*10}, 2+3)"},{"name":"Tropische Algebra","code":"let({add := plus, plus := min, times := add}, (2+3)*4)"},{"name":"Multiple Dispatch: Zahlen und Arrays","code":"let({add := plus, plus := dispatch([[\"number\",\"number\",add],[\"array\",\"array\",(a,b)->map(i->add(a[i],b[i]),range(length(a)))]])}, [2+3,[1,2]+[3,4]])"},{"name":"Komplexe Zahlen","code":"let({f := dispatch([[\"complex\",\"complex\",(a,b)->{\"type\":\"complex\",\"re\":a[\"re\"]+b[\"re\"],\"im\":a[\"im\"]+b[\"im\"]}]])}, f({\"type\":\"complex\",\"re\":2,\"im\":3},{\"type\":\"complex\",\"re\":4,\"im\":5}))"},{"name":"Wildcard-Dispatch","code":"let({f := dispatch([[\"*\",\"*\", (a,b)->0],[\"number\",\"*\", (a,b)->1],[\"number\",\"number\",plus]])}, [f(2,3),f(2,\"x\"),f(\"x\",2)])"},{"name":"let mit do-Block","code":"let({x := 2, y := 3}, do\n  z := x + y,\n  z^2\nend)"},{"name":"Closure aus let","code":"do\n  f := let({x := 2}, y -> x+y),\n  f(3)\nend"},{"name":"Deklarationsobjekt","code":"do\n  {x := 2, y := x + 3},\n  x * y\nend"},{"name":"Deklaration als Daten","code":"quote({x := 1, y := 2})"}]},
  {"title":"Selbstbeschreibung und erweiterte Bibliothek","items":[{"name":"Funktionssignatur","code":"doku(\"map\")[\"parameters\"]"},{"name":"Variadische Summe","code":"sum(1,2,3,4)"},{"name":"Variadisches Produkt","code":"product(2,3,4)"},{"name":"Negativer Index","code":"at([10,20,30],-1)"},{"name":"Faltung ohne Startwert","code":"fold1(plus,[1,2,3])"},{"name":"Unicode-Codepoints","code":"textlength(\"😀\")"},{"name":"Exakte Division","code":"divexact(6,3)"},{"name":"if ohne else","code":"if(false,42)"},{"name":"Hygienische Pipeline","code":"do fresh := x -> !X, fresh(0)|eq(_,_) end"}]},
  {"title":"JSON mit Ausdrücken","items":[{"name":"JSON-Literal","code":"{\"name\": \"Ada\", \"active\": true, \"values\": [1, 2, null]}"},{"name":"Berechnete Felder","code":"{\"x\": 1 + 1, \"y\": sqrt(144), \"z\": map(x -> x * x, range(5))}"},{"name":"Verschachteltes JSON","code":"{\"nested\": {\"sum\": 2 + 3}, \"items\": [1, {\"square\": 4 * 4}]}"},{"name":"Lokale Funktion und Bericht","code":"do\n  sq := x -> x * x,\n  {\"domain\": range(5), \"values\": map(sq, range(5)), \"sum\": reduce(plus, map(sq, range(5)), 0)}\nend"},{"name":"Reservierte Zeichen als Daten","code":"{\"@id\": \"@x\", \"pattern\": \"!X\", \"ast\": [\"@plus\", 1, 2]}"},{"name":"JSON-Muster und Logik","code":"run(1, !Name, matcho({\"name\": \"Ada\", \"age\": 36}, {\"name\": !Name}))"},{"name":"Objektzugriff","code":"{\"answer\": 40 + 2}[\"answer\"]"}]},
  { title: "Grundlagen", items: [
    { name: "Zahl", code: "42" },
    { name: "Addieren", code: "1 + 2" },
    { name: "Verschachteln", code: "(1 + 2) * (10 - 4)" },
    { name: "Division", code: "7 / 2" },
    { name: "Vorrang", code: "2 + 3 * 4" },
    { name: "Liste als Daten", code: "[1, 1 + 1, 3]" },
    { name: "Benannter Infix", code: "3 .plus. 4" },
  ] },
  { title: "Bindungen", items: [
    { name: "Deklaration", code: "do\n  x := 41,\n  answer := x + 1,\n  answer\nend" },
    { name: "do ... end (Block)", code: "do\n  a := 2,\n  b := a * 5,\n  a + b\nend" },
    { name: "Fakultät", code: "do\n  fak := n -> if(n <= 1, 1, n * fak(n - 1)),\n  fak(5)\nend" },
    { name: "Gegenseitige Funktionen", code: "do\n  gerade := n -> if(n == 0, true, ungerade(n - 1)),\n  ungerade := n -> if(n == 0, false, gerade(n - 1)),\n  gerade(10)\nend" },
    { name: "Logische Variable", code: "!X" },
  ] },
  { title: "Funktionen", items: [
    { name: "Funktion", code: "do\n  inc := x -> x + 1,\n  inc(41)\nend" },
    { name: "Mehrere Parameter", code: "do\n  add := (a, b) -> a + b,\n  add(20, 22)\nend" },
    { name: "Closure", code: "do\n  n := 1,\n  add_n := x -> x + n,\n  add_n(41)\nend" },
    { name: "Höhere Ordnung", code: "do\n  twice := (f, x) -> f(f(x)),\n  twice(y -> y * 3, 2)\nend" },
    { name: "apply", code: "apply(plus, [20, 22])" },
  ] },
  { title: "Listen", items: [
    { name: "map: Quadrate", code: "map(x -> x * x, range(5))" },
    { name: "filter", code: "filter(x -> x > 5, range(10))" },
    { name: "reduce: Summe 1..10", code: "reduce(plus, range(1, 11), 0)" },
    { name: "reduce mit Startwert", code: "reduce((acc, x) -> acc + x * x, range(4), 0)" },
    { name: "Länge und Index", code: "[length(range(7)), [\"a\", \"b\", \"c\"][1]]" },
    { name: "Letztes Element", code: "[10, 20, 30][2]" },
    { name: "Pipe", code: "range(5)|length" },
  ] },
  { title: "Daten (data)", items: [
    { name: "Einzelwert lesen", code: "data[\"answer\"]", data: "{\"answer\":42}" },
    { name: "Namen aus Liste", code: "map(p -> p[\"name\"], data[\"people\"])", data: "{\"people\":[{\"name\":\"Ada\"},{\"name\":\"Alan\"}]}" },
    { name: "Daten zählen", code: "length(data[\"people\"])", data: "{\"people\":[{\"name\":\"Ada\"},{\"name\":\"Alan\"}]}" },
  ] },
  { title: "Bedingungen", items: [
    { name: "if", code: "if(3 > 2, \"ja\", \"nein\")" },
    { name: "and: Kurzschluss", code: "and(1, \"x\", 0, \"nie\")" },
    { name: "or: erster Treffer", code: "or(null, 0, \"ersatz\")" },
    { name: "not", code: "not([1] == [1])" },
  ] },
  { title: "Quote", items: [
    { name: "Programm als Daten", code: "quote(1 + 2)" },
    { name: "Referenz als Daten", code: "[x := 5, list(quote(x), x)]" },
  ] },
  { title: "Fehler", items: [
    { name: "try mit Ersatz", code: "try([\"a\"][5], \"Ersatz\")" },
    { name: "try ohne Ersatz", code: "try(unbekannt + 1)" },
    { name: "Unbekannter Name", code: "unbekannt + 1" },
    { name: "Falsche Argumentzahl", code: "not(1, 2)" },
    { name: "Division durch null", code: "1 / 0" },
  ] },
  { title: "Großes Beispiel", items: [
    { name: "Auswertung", code: "do\n  quadrat := n -> n * n,\n  summe := xs -> xs|reduce(plus, _, 0),\n  mittel := xs -> summe(xs) / length(xs),\n  punkte := p -> p[\"punkte\"],\n  alle := data[\"people\"]|map(punkte, _),\n  gesamt := data[\"people\"]|map(punkte, _)|map(summe, _),\n  namen := data[\"people\"]|map(p -> p[\"name\"], _),\n  erwachsen := filter(p -> not(p[\"alter\"] < 40), data[\"people\"]),\n  bericht := data[\"people\"]|map(p -> [p[\"name\"], summe(p[\"punkte\"]), mittel(p[\"punkte\"])], _),\n  quadrate := range(1, 6)|map(quadrat, _),\n  anzahl := quadrate|length,\n  fehler := try(data[\"fehlt\"][\"x\"], \"kein Wert\"),\n  haupt := if(length(erwachsen) > 0 .and. anzahl == 5, \"ok\", \"nein\"),\n  [namen, gesamt, bericht, quadrate, anzahl, fehler, haupt, quote(summe(range(3)))]\nend", data: "{\"people\": [{\"name\": \"Ada\", \"alter\": 36, \"punkte\": [3, 5, 8]}, {\"name\": \"Alan\", \"alter\": 41, \"punkte\": [7, 2]}]}" },
  ] },
  { title: "Doku", items: [
    { name: "Alle Namen", code: "doku()" },
    { name: "Suche: liste", code: "doku(\"suche\", \"liste\")" },
    { name: "Beschreibung: map", code: "doku(\"map\")" },
    { name: "Tippfehler: mapp", code: "doku(\"mapp\")" },
  ] },
];

export const niceHandbook = `
<h3>Was ist fjnice?</h3>
<p>fjnice ist die lesbare Schreibweise für fjson. Ein fjnice-Programm wird vor der Auswertung in den JSON-Kern übersetzt. Der Kern ist die eigentliche Sprache: Was du unter <em>fjnice → FJSON</em> siehst, führt der Interpreter aus. fjnice ändert nichts an der Bedeutung, nur an der Schreibweise.</p>

<h3>Erste Schritte</h3>
<p>Rechnen: <code>1 + 2</code> ergibt 3. Die Operatoren +, -, *, /, ^ sind Aliase für die Dyaden plus, minus, times, divide, pow. Vergleiche: ==, !=, &lt;, &lt;=, &gt;, &gt;=. Die alte Schreibweise <code>.+.</code> usw. bleibt gültig. Jede benannte Dyade kann als <code>a .op. b</code> aufgerufen werden.</p>
<p>Jedes Programm ist ein Ausdruck. Der Wert des Programms ist das Ergebnis. <code>New</code> öffnet json-data, fjson, fjnice, fjson-shell, fjnice-shell oder Doku. Je nach Displaybreite sind ein oder mehrere Arbeitsbereiche nebeneinander sichtbar; das gemeinsame Ergebnis steht darunter. Auf breiten Displays erscheint daneben die Liste globaler Definitionen. Run führt den aktiven Code- oder Shell-Tab aus; JSON-Daten werden nur validiert und gebunden. Doku ist nur lesbar. Der erste json-data-Tab steht im Programm als <code>data</code> bereit.</p>

<h3>Syntax-Übersicht</h3>
<table>
<tr><th>Schreibweise</th><th>Bedeutung</th><th>JSON-Kern</th></tr>
<tr><td><code>x := e</code></td><td>Deklaration</td><td><code>{"@x": e}</code></td></tr>
<tr><td><code>x -> e</code></td><td>Funktion mit einem Parameter</td><td><code>["@function", ["@x"], e]</code></td></tr>
<tr><td><code>(a, b) -> e</code></td><td>Funktion mit mehreren Parametern</td><td><code>["@function", ["@a", "@b"], e]</code></td></tr>
<tr><td><code>f(a, b)</code></td><td>Aufruf</td><td><code>["@f", a, b]</code></td></tr>
<tr><td><code>a .name. b</code></td><td>benannte Infix-Form</td><td><code>["@name", a, b]</code></td></tr>
<tr><td><code>a + b</code></td><td>Alias für plus (alte Form .+. bleibt gültig)</td><td><code>["@plus", a, b]</code></td></tr>
<tr><td><code>let({x := a}, b)</code></td><td>Lokale sequenzielle Bindungen</td><td><code>["@let", {"@x":a}, b]</code></td></tr>
<tr><td><code>letrec({x := a}, b)</code></td><td>Lokale vorab reservierte Bindungen</td><td><code>["@letrec", {"@x":a}, b]</code></td></tr>
<tr><td><code>x|f</code></td><td>Postfix, bedeutet <code>f(x)</code></td><td><code>["@f", x]</code></td></tr>
<tr><td><code>e[i]</code></td><td>Index ab 0 (keine negativen Indizes)</td><td><code>["@get", e, i]</code></td></tr>
<tr><td><code>[a, b, c]</code></td><td>Liste</td><td>Liste oder <code>["@list", ...]</code></td></tr>
<tr><td><code>do a, b end</code></td><td>Block: der letzte Wert ist das Ergebnis</td><td>lokale parameterlose Closure</td></tr>
<tr><td><code>!X</code></td><td>logische Variable</td><td><code>"!X"</code></td></tr>
<tr><td><code>"text", 42, true, null</code></td><td>Literale</td><td>unverändert</td></tr>
</table>

<h3>Rangfolge</h3>
<p>Stark nach schwach: Aufruf, Index und Pipe; ^ (rechtsassoziativ), unäres -, * und /, + und -, sonstige benannte Dyaden, Vergleiche, .and., .or. Alle anderen Infixe sind linksassoziativ. Klammern ändern die Reihenfolge. Negative JSON-Zahlen bleiben Literale; -2^2 ergibt -4.</p>
<pre>2 .+. 3 .*. 4        -> 14
(2 .+. 3) .*. 4      -> 20
range(5)|length      -> 5</pre>

<h3>Deklarationen und Blöcke</h3>
<p>Mit <code>do ... end</code> schreibst du einen Block. Die Ausdrücke werden nacheinander ausgewertet, spätere sehen die früheren Deklarationen. Das Ergebnis ist der letzte Ausdruck. <code>do ... end</code> erzeugt eine lokale Closure. Deklarationen außerhalb eines Blocks bleiben in der Sitzung.</p>
<pre>do
  a := 2,
  b := a .*. 5,
  a .+. b
end                  -> 12</pre>

<h3>let und letrec</h3>
<pre>let({
  x := 2,
  y := x + 3
},
  x * y
)</pre>
<p>Ergebnis 10. Das Bindungsobjekt enthält ausschließlich Deklarationen (:=), keine gewöhnlichen Datenfelder. {x := 1, y := 2} übersetzt sich auch außerhalb von let direkt in {"@x":1,"@y":2}; bei Auswertung bindet es beide Namen und liefert den letzten Wert. quote({x := 1, y := 2}) liefert das Objekt als Daten. Gewöhnliches JSON mit Anführungszeichen bleibt unverändert Daten. Leere Bindungsobjekte sind erlaubt, doppelte Namen und gemischte Deklarations-/Datenfelder sind Fehler. Die ältere Listenschreibweise let([x := 1], x) und die Schlüsselwortform bleiben kompatibel. let wird direkt in @let übersetzt, letrec in @letrec. let bindet sequenziell; letrec reserviert vorher alle Namen, noch nicht initialisierte Werte sind Fehler. Anders als do/end teilen beide den logischen Namensbereich mit ihrer Umgebung. do/end bleibt ein lokaler Auswertungsblock in einer Closure.</p>
<h3>Operator-Overloading und Multiple Dispatch</h3>
<p>Operatoren sind normale Namensauflösungen, nicht fest verdrahtete Methoden. Mit let kann man z. B. plus lokal ersetzen. dispatch nimmt ein Array von Tripeln [TypA, TypB, Funktion] und liefert eine Dyade. Exakte Typ-Paare gewinnen vor einer Wildcard "*", dann vor zwei Wildcards. Mehrdeutige, doppelte oder fehlende Signaturen sind Fehler. type unterscheidet number, boolean, string, null, array, object und Runtime-Werte; ein nicht reservierter String im Objektfeld type markiert eigene Typen, etwa complex. Arrays werden nicht automatisch als Vektoren oder Matrizen klassifiziert. Die Auswahl verändert keine Sicherheitsrechte.</p>
<pre>let({
  add := plus,
  plus := min,
  times := add
},
  (2 + 3) * 4
)</pre>
<p>Ergebnis 6 (tropische Algebra). Für eine typenabhängige Addition: <code>dispatch([["number","number",plus],["array","array",vectorPlus]])</code> mit einer zuvor definierten vectorPlus-Dyade.</p>
<h3>Funktionen</h3>
<p>Eine Funktion ist ein Wert. Sie kann einer Deklaration zugewiesen, übergeben und zurückgegeben werden. Sie merkt sich die Umgebung, in der sie entstanden ist (Closure).</p>
<pre>do
  n := 1,
  add_n := x -> x .+. n,
  add_n(41)
end                  -> 42</pre>
<p>Rekursion funktioniert, weil die Funktion ihre Umgebung festhält:</p>
<pre>do fak := n -> if(n .le. 1, 1, n .*. fak(n .-. 1)), fak(5) end   -> 120</pre>
<p>Gegenseitige Funktionen: Auch eine Deklaration in derselben Liste sieht die späteren.</p>
<pre>do
  gerade := n -> if(n .eq. 0, true, ungerade(n .-. 1)),
  ungerade := n -> if(n .eq. 0, false, gerade(n .-. 1)),
  gerade(10)
end                  -> true</pre>

<h3>JSON mit Ausdrücken</h3>
<p>JSON-Objekte sind direkte fjnice-Ausdrücke. Schlüssel sind JSON-Strings, Werte können beliebige fjnice-Ausdrücke sein. Arrays und Objekte dürfen beliebig verschachtelt werden. Ein String in Anführungszeichen bleibt Daten, auch wenn er mit @ oder ! beginnt.</p>
<pre>{"x": 1 .+. 1, "y": sqrt(144)}
→ {"x": 2, "y": 12}</pre>
<p>Reine JSON-Objekte mit @-Schlüsseln werden automatisch quotiert, damit sie keine Deklarationen auslösen. Berechnete Felder in solchen Objekten sind mit dem unveränderten Kern nicht darstellbar. Deklarationen schreibt man mit <code>:=</code>. Doppelte Schlüssel sind Fehler.</p>
<h3>Listen</h3>
<p>Listen stehen in eckigen Klammern. Ein Index in eckigen Klammern hinter einem Wert holt ein Element, der Index beginnt bei 0.</p>
<pre>[10, 20, 30][2]     -> 30
map(x -> x .*. x, range(5))  -> [0,1,4,9,16]
filter(x -> x .gt. 5, range(10)) -> [6,7,8,9]
reduce(plus, range(1, 11), 0)   -> 55</pre>
<p><strong>Regel:</strong> Beginnt das erste Element einer Liste mit einem <code>"@"</code>-Text, würde der Interpreter sie als Aufruf lesen. fjnice macht daraus automatisch <code>["@list", ...]</code>, sodass die Liste als Daten gilt.</p>

<h3>Pipe</h3>
<p><code>x|f</code> ist dasselbe wie <code>f(x)</code>. Die Pipe ist praktisch zum Hintereinanderschreiben: <code>range(5)|length</code> ergibt 5. Die Pipe bindet stark, also <code>a .+. b|f</code> ist <code>a .+. f(b)</code>.</p>
<p>Mit Aufruf und Platz: <code>xs|reduce(plus, _, 0)</code> ist <code>reduce(plus, xs, 0)</code>. Der Platz <code>_</code> markiert, wo der Wert hin soll. Ohne <code>_</code> steht er vorn: <code>x|f(1)</code> ist <code>f(x, 1)</code>.</p>

<h3>Daten</h3>
<p>Mit <code>data</code> liest du die Daten aus dem ersten json-data-Tab. Weitere Tabs sind als <code>data2</code>, <code>data3</code> usw. verfügbar. Die Doku ist eine reine Bibliotheksfunktion, keine Sonderform. Einzelne Werte holst du mit einem Schlüssel: <code>data["answer"]</code> ergibt 42. Namen aus einer Liste: <code>map(p -> p["name"], data["people"])</code>.</p>

<h3>Bedingungen</h3>
<pre>if(3 .gt. 2, "ja", "nein")   -> "ja"
and(1, "x", 0, "nie")        -> 0
or(null, 0, "ersatz")        -> "ersatz"
not([1] .eq. [1])            -> false</pre>
<p><code>and</code> und <code>or</code> werten nur so weit aus, wie nötig.</p>

<h3>Quote: Programm als Daten</h3>
<p><code>quote(e)</code> verhindert die Auswertung. Der Ausdruck bleibt als Daten im JSON-Kern. Praktisch für Werkzeuge, die Programme untersuchen oder erzeugen.</p>
<pre>quote(1 .+. 2)       -> ["@plus",1,2]</pre>

<h3>Fehler</h3>
<p><code>try(e, ersatz)</code> fängt einen Fehler ab und liefert den Ersatz. Ohne Ersatz liefert es ein Fehlerobjekt. Schrittlimit und Tiefenlimit lassen sich nicht abfangen.</p>
<pre>try(["a"][5], "Ersatz")  -> "Ersatz"</pre>

<h3>Selbstbeschreibende Bibliothek</h3>
<p><code>doku("map")</code> liefert strukturierte Signaturen, Typen und Effekt-Metadaten. Indirekte oder unbekannte Effekte sind <code>null</code>; das Register erteilt keine Berechtigungen. Neue Funktionen: <code>sum(...)</code>, <code>product(...)</code>, <code>at(xs,-1)</code>, <code>fold1(f,xs)</code>, <code>textlength("😀")</code> und <code>divexact(a,b)</code>. Die bisherigen Kern- und Bibliothekssignaturen bleiben unverändert.</p>
<p>Mehrfache direkte Pipe-Platzhalter werten die linke Seite einmal aus. <code>if(c,x)</code> ergänzt als Frontend-Zucker <code>null</code> als sonst-Zweig.</p>
<h3>Formatieren</h3>
<p>Format bietet format-fjson und format-fjnice sowie fjson2fjnice und fjnice2fjson. Kurze verschachtelte Ausdrücke bleiben auf einer Zeile, längere werden umgebrochen. do/end-Blöcke bleiben strukturiert. Die Zielbreite (88 Zeichen) ist unter Misc / Settings einstellbar. Die Formatierung ändert nur die Schreibweise.</p><p>Misc / Layout erlaubt Auto und 1–12 Fenster, begrenzt durch verfügbare Breite und offene Tabs. Die vertikalen Trenner sind verschiebbar. File bietet Load/Save und Load data/Save data. Help bündelt Examples, Shell snippets, Tutorials, Doku und Handbook. Misc enthält Settings, Reset session und Dark/Light theme.</p>

<h3>Doku</h3>
<p>Die Doku kennt jede Funktion. Als Runtime-Funktion erreichst du sie mit <code>doku()</code>, <code>doku("map")</code> oder <code>doku("suche", "liste")</code>. Die Beispiele in der Doku zeigen den JSON-Kern, weil dort die genaue Form zählt.</p>

<h3>Logische Variablen</h3>
<p>Ein Name aus Großbuchstaben nach dem <code>!</code>, etwa <code>!X</code>, ist eine logische Variable. Die gemeinsame Runtime unterstützt Unifikation und Graphabfragen, etwa <code>run(1, !X, unify(!X, 42))</code>.</p>

<h3>Was fjnice noch nicht kann</h3>
<ul>
<li>JSON-Objekte sind direkt verfügbar; <code>core("...")</code> bleibt für spezielle Kernformen erhalten.</li>
<li>Parameter mit Standardwert gibt es nicht. Schreibe stattdessen einen Block mit einer Deklaration.</li>
<li>Die vorhandene J-Bibliothek kann über die bisherigen J-Beispiele geladen werden; eigene Adverb-Syntax fehlt.</li>
</ul>

<h3>Für LLMs</h3>
<p>Ein LLM darf fjnice schreiben. Der Agent übersetzt die Antwort mit dem Übersetzer und prüft, ob ein gültiger JSON-Kern entsteht. Die Auswertung läuft mit Schritt- und Tiefenlimit. Die Runtime-Funktion <code>doku()</code> zeigt das Dokumentationsregister.</p>
`;

export const niceDocs = {
  "@quote": { kind: "form", args: "(wert)", returns: "wert unverändert",
    desc: "Verhindert die Auswertung. Alles darin bleibt Daten, auch Referenzen und Aufrufe.",
    beispiel: '["@quote", ["@plus", 1, 2]]  -> ["@plus", 1, 2]' },
  "@function": { kind: "form", args: "(parameter, rumpf)", returns: "Funktion (Closure)",
    desc: "Erzeugt eine Funktion. Parameter sind eine Liste (Pflicht) oder ein Objekt mit Standardwerten. Der Rumpf wird erst beim Aufruf ausgewertet. Die Funktion merkt sich ihre Umgebung.",
    beispiel: '["@function", ["@x"], ["@plus", "@x", 1]]' },
  "@let": { kind: "form", args: "(bindungen, rumpf)", returns: "Wert des Rumpfs",
    desc: "Lokale Bindungen. Sie werden nacheinander ausgewertet, spätere Bindungen sehen frühere. Der Rumpf sieht die Namen, außerhalb sind sie nicht sichtbar.",
    beispiel: '["@let", {"@n": 1}, ["@plus", "@n", 1]]  -> 2' },
  "@letrec": { kind: "form", args: "(bindungen, rumpf)", returns: "Wert des Rumpfs",
    desc: "Wie @let, aber alle Namen sind schon vor der Auswertung sichtbar. Dadurch sind rekursive und gegenseitige Funktionen möglich.",
    beispiel: '["@letrec", {"@f": ["@function", ["@n"], ...]}, ["@f", 5]]' },
  "@if": { kind: "form", args: "(bedingung, dann, [sonst])", returns: "Wert des gewählten Zweigs, sonst null",
    desc: "Wertet die Bedingung aus und danach nur den gewählten Zweig. Falsch sind false, null, 0, \"\", [] und {}.",
    beispiel: '["@if", ["@gt", 3, 2], "ja", "nein"]  -> "ja"' },
  "@and": { kind: "form", args: "(...)", returns: "erster falscher Wert oder letzter Wert",
    desc: "Auswertung von links mit Kurzschluss. Liefert den entscheidenden Wert, nicht true oder false.",
    beispiel: '["@and", 1, "x", 0, "nie"]  -> 0' },
  "@or": { kind: "form", args: "(...)", returns: "erster wahrer Wert oder letzter Wert",
    desc: "Auswertung von links mit Kurzschluss. Liefert den ersten wahren Wert.",
    beispiel: '["@or", null, 0, "ersatz"]  -> "ersatz"' },
  "@try": { kind: "form", args: "(ausdruck, [ersatz])", returns: "Wert, Ersatz oder {error, message}",
    desc: "Fängt Auswertungsfehler ab. Ohne Ersatz kommt ein Fehlerobjekt zurück. Ressourcenlimits werden nicht abgefangen.",
    beispiel: '["@try", ["@get", {}, "x"], 0]  -> 0' },
  "@doku": { kind: "function", args: "([name] oder suche, begriff, ...)", returns: "Liste, Beschreibung oder Suchtreffer",
    desc: "Reine Runtime-Funktion. Beschreibt Namen für das Modell oder den Menschen. Ohne Argument: alle Namen. Mit Namen: Beschreibung. Mit suche: Treffer in Namen und Beschreibungen.",
    beispiel: '["@doku", "suche", "liste"]' },

  "@plus": { kind: "function", args: "(a, b)", returns: "Summe",
    desc: "Addiert zwei Zahlen.", beispiel: '["@plus", 1, 2]  -> 3' },
  "@minus": { kind: "function", args: "(a, b)", returns: "a-b",
    desc: "Differenz zweier Zahlen; für Negation @negate verwenden.", beispiel: '["@minus", 5, 2]  -> 3' },
  "@times": { kind: "function", args: "(a, b)", returns: "Produkt",
    desc: "Multipliziert zwei Zahlen.", beispiel: '["@times", 2, 3]  -> 6' },
  "@divide": { kind: "function", args: "(a, b)", returns: "Quotient",
    desc: "Division. Durch null ist ein Fehler.", beispiel: '["@divide", 7, 2]  -> 3.5' },
  "@eq": { kind: "function", args: "(a, b)", returns: "true oder false",
    desc: "Strukturelle Gleichheit. true und 1 sind verschieden.", beispiel: '["@eq", [1, 2], [1, 2]]  -> true' },
  "@lt": { kind: "function", args: "(a, b)", returns: "a < b",
    desc: "Kleiner als, nur für Zahlen.", beispiel: '["@lt", 1, 2]  -> true' },
  "@le": { kind: "function", args: "(a, b)", returns: "a <= b",
    desc: "Kleiner oder gleich, nur für Zahlen.", beispiel: '["@le", 2, 2]  -> true' },
  "@gt": { kind: "function", args: "(a, b)", returns: "a > b",
    desc: "Größer als, nur für Zahlen.", beispiel: '["@gt", 1, 2]  -> false' },
  "@not": { kind: "function", args: "(wert)", returns: "logische Negation",
    desc: "Nach den Wahrheitsregeln von fjson: 0, \"\", [] und null sind falsch.", beispiel: '["@not", 0]  -> true' },
  "@list": { kind: "function", args: "(...)", returns: "Liste der Argumente",
    desc: "Erzeugt ein Array aus den ausgewerteten Argumenten. Nützlich, wenn der erste Wert ein @-String ist.",
    beispiel: '["@let", {"@x": 5}, ["@list", ["@quote", "@x"], "@x"]]  -> ["@x", 5]' },
  "@get": { kind: "function", args: "(behälter, schlüssel_oder_index)", returns: "Wert",
    desc: "Liest einen Schlüssel aus einem Objekt oder einen Index aus einem Array. Fehlt er, ist es ein Fehler.",
    beispiel: '["@get", {"a": 1}, "a"]  -> 1' },
  "@length": { kind: "function", args: "(liste_oder_objekt)", returns: "Anzahl",
    desc: "Anzahl der Einträge eines Arrays oder Objekts.", beispiel: '["@length", [1, 2]]  -> 2' },
  "@range": { kind: "function", args: "(n) oder (a, b, [schritt])", returns: "Liste",
    desc: "Ganzzahlen von 0 bis n-1 bzw. von a bis b-1.", beispiel: '["@range", 3]  -> [0, 1, 2]' },
  "@map": { kind: "function", args: "(funktion, liste)", returns: "Liste der Ergebnisse",
    desc: "Wendet die Funktion auf jedes Element an.",
    beispiel: '["@map", ["@function", ["@x"], ["@times", "@x", "@x"]], ["@range", 4]]  -> [0, 1, 4, 9]' },
  "@filter": { kind: "function", args: "(funktion, liste)", returns: "Liste",
    desc: "Behält die Elemente, für die die Funktion einen wahren Wert liefert.",
    beispiel: '["@filter", ["@function", ["@x"], ["@gt", "@x", 5]], ["@range", 8]]  -> [6, 7]' },
  "@reduce": { kind: "function", args: "(funktion, liste, startwert)", returns: "akkumulierter Wert",
    desc: "Faltet die Liste mit der Funktion (akkumulator, element). Der Startwert ist erforderlich.",
    beispiel: '["@reduce", "@plus", ["@range", 1, 5], 0]  -> 10' },
  "@apply": { kind: "function", args: "(funktion, argumentliste)", returns: "Ergebnis des Aufrufs",
    desc: "Ruft eine Funktion mit den Werten einer Liste auf. Nützlich, wenn die Argumente berechnet werden.",
    beispiel: '["@apply", "@plus", [20, 22]]  -> 42' },
};

// The register also covers the reference runtime's logic, math and graph library.
for (const [name,args,desc] of [
  ["negate","(a)","Negiert eine Zahl."], ["abs","(a)","Absolutbetrag."],
  ["pow","(a,b)","Potenz."], ["min","(a,b)","Minimum."], ["max","(a,b)","Maximum."],
  ["mod","(a,b)","Ganzzahliger Rest."], ["floor","(a)","Abrunden."], ["ceil","(a)","Aufrunden."],
  ["trunc","(a)","Abschneiden."], ["round","(a)","Runden."], ["sqrt","(a)","Quadratwurzel."],
  ["gte","(a,b)","Größer oder gleich."], ["unify","(a,b)","Erzeugt ein Unifikationsziel."],
  ["choice","(a,b)","Alternative Ziele."], ["conj","(a,b)","Konjunktion von Zielen."],
  ["run","(limit,abfrage,ziel)","Sucht Lösungen."], ["membero","(liste,element)","Sucht Elemente."],
  ["patho","(daten,pfad,wert)","Sucht Pfade."], ["matcho","(daten,muster)","Partieller Mustervergleich."],
  ["neqo","(a,b)","Ungleichheitsziel."], ["ge","(a,b)","Verzögertes Größer-gleich-Ziel."],
  ["project","(funktion,args,resultat)","Verzögerte Berechnung."], ["graph","(daten,[optionen])","Erstellt eine Graphsicht."],
  ["edgeo","(quelle,schlüssel,ziel)","Kantenabfrage."], ["nodeo","(graph,id,knoten)","Knotenabfrage."],
  ["record","(felder)","Erstellt ein Objektmuster."], ["some","(muster)","Existenzmuster."]
]) niceDocs["@"+name] = {kind:"function",args,returns:"siehe Beschreibung",desc,beispiel:""};
// Runtime registry supplies canonical signatures; retain longer handbook explanations.
for (const name of lookupDoku()) {
  const d=lookupDoku(name), old=niceDocs[name]??{};
  niceDocs[name]={...old,...d,args:"("+d.parameters.join(", ")+")",desc:d.desc,beispiel:d.example?JSON.stringify(d.example):old.beispiel??""};
}
export function studioDoku(args) { return lookupDoku(...args); }
