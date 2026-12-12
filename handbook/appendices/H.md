# H. DOM-Bibliothek

[← Inhaltsverzeichnis](../README.md)

## Studio-spezifische Bindungen

- node@dom(tag,attrs,children): validierter JSON-Knoten.
- html@dom(tree): escaped HTML-String.
- render@dom(tree): ersetzt den Vorschau-Baum.
- tree@dom(): Kopie des aktuellen Baums.
- query@dom(selector): Kopien passender Knoten.
- append@dom(selector,node): ergänzt einen Knoten.
- set@dom(selector,patch): erlaubte Attribute oder Text ändern.
- remove@dom(selector): Nichtwurzelknoten entfernen.
- on@dom(selector,event,callback): einstellige Ereignis-Closure.
- plot@dom(xs,ys): SVG-Linienplot mit 2 bis 2000 endlichen Wertepaaren.

Selektoren sind Tag oder #id; Mutationen verlangen genau einen Treffer. Events click, input, change liefern id, type, value, checked. Keine Skripte oder frei ausführbaren JavaScript-Callbacks. Shadow DOM ist keine allgemeine Sandbox.

[DOM-Spezifikation](../../web/DOM.md) · [Teil X](../10-web/README.md).
