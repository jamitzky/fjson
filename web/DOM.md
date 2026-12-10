# Studio DOM module

The HTML tab is a declarative, offline preview. It accepts a JSON tree
`{tag, attrs, children}`, not arbitrary HTML or JavaScript. New → HTML opens
a preview. Calls target the most recently selected HTML tab (or create one
without moving focus away from the editor); event handlers target their own
tab. Each tab has its own tree and handlers. Reset clears them.

```text
do
  render@dom(node@dom("div", {}, [
    node@dom("h1", {}, ["FJSON Studio"]),
    node@dom("button", {"id":"calc"}, ["Calculate"]),
    node@dom("p", {"id":"result"}, ["Ready"])
  ])),
  on@dom("#calc", "click", e -> set@dom("#result", {"text":"42"}))
end
```

| Binding | Arguments | Result |
| --- | --- | --- |
| node@dom | tag, attrs, children | JSON node |
| plot@dom | x array, y array | SVG line plot JSON |
| html@dom | tree | escaped HTML string |
| tree@dom | none | copy of current tree |
| render@dom | tree | replace current tree |
| query@dom | selector | copies of matching nodes |
| append@dom | selector, node | updated tree |
| set@dom | selector, patch | updated tree |
| remove@dom | selector | updated tree |
| on@dom | #id, event, unary callable | true |

Selectors are tag names or #id, mutations require exactly one match.
Events are click, input and change; their JSON values contain id, type,
value and checked. Re-rendering replaces preview nodes; callbacks are
registered by id and event, not attached to raw JavaScript objects.
The simple SVG plot supports 2–2000 finite pairs and no dependencies.

## Security boundary

Only trusted Studio host code registers these bindings. The portable
Python and JavaScript language runtime does not acquire DOM capabilities
by evaluating a program. The preview uses validated element construction
in a shadow root: no innerHTML from the user, arbitrary styles, URL
attributes, scripts, iframe, images, forms or raw browser objects.
Shadow DOM is style/DOM encapsulation, not an isolation sandbox for
arbitrary JavaScript; no third-party JavaScript is loaded here.
Tree, depth, text, handler and tab limits bound preview resources.
The adapter is synchronous; event callbacks use the interpreter step
budget anew. No network is needed. This is not a formal security proof.

External libraries and SQLite are separate future adapters. They need
explicit host approval, isolation, integrity checks, lifecycle and resource
policies. They are not implemented by this module.
