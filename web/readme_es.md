# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## En línea y descarga

Tras un despliegue correcto de Pages: [Abrir Studio](https://jamitzky.github.io/fjson/web/) · [HTML autónomo](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Página de descarga](https://jamitzky.github.io/fjson/).

El [manifiesto](DESIGN-MANIFEST.md) exige un único HTML sin conexión y sin capacidades del sistema anfitrión para programas FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) recompila desde las fuentes modulares, prueba intérprete, módulos, ejemplos e IDE y abre una copia aislada en Chromium con la red desactivada. Solo publica compilaciones correctas de main. El artefacto `fjson-studio-offline` incluye HTML, licencia y ZIP de las fuentes correspondientes. Selecciona GitHub Actions como Source en [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## Archivo único para uso sin conexión

[fjson-studio.html](fjson-studio.html) contiene todo el intérprete JavaScript, la IDE y el CSS. Descarga este archivo y ábrelo localmente en el navegador; no necesita servidor ni Internet.

El área de trabajo muestra el código a la izquierda y los datos a la derecha, con un separador ajustable. Las pestañas de código cambian solo el editor izquierdo; las de datos, el derecho. Ejecutar evalúa el código visible con todas las pestañas de datos abiertas. Abrir y guardar afectan a la última pestaña seleccionada.

Las pestañas iniciales son Input y Daten (datos). Los botones ＋ Code y ＋ Daten crean otras pestañas. La primera de datos se vincula a `@data`, las siguientes a `@data2`, `@data3`, etc. Los nombres permanecen asociados a las pestañas; al cerrarlas se elimina su vinculación. Pega datos o carga un JSON local. Todas las pestañas de datos abiertas se vuelven a vincular en cada ejecución.

Con los datos `{"answer": 41}`, ejecuta:

```json
["@plus", ["@get", "@data", "answer"], 1]
```

El resultado es 42. `@get` lee una clave de objeto o un índice de array; `@length` cuenta elementos. Los datos JSON no válidos detienen la evaluación con un error. El resaltado distingue identificadores, cadenas, números y signos JSON.

Usa `@matcho`, `@membero` y `@patho` para consultar datos anidados. Los ejemplos de [LOGIC_JSON.md](../LOGIC_JSON.md) funcionan con datos cargados en `@data`.

El menú Beispiele ofrece 73 lecciones en ocho categorías desplegables: fundamentos JSON, funciones, flujo de control, aritmética, rangos y listas, lógica, consultas de grafos y composición J. Shell-Snippets inserta once expresiones breves sin ejecutarlas. Tutorial ofrece 43 pasos sobre fundamentos, funciones, datos, consultas relacionales, grafos, módulos y composición J. Cada paso explica el tema, permite navegar y cargar y ejecutar su ejemplo. Los textos se incluyen en el HTML offline.

Los ejemplos J cargan la [biblioteca J](../J_MODULE.md) en la sesión compartida, también tras reiniciarla. [SHOWCASE.md](../SHOWCASE.md) explica las operaciones aritméticas y de listas. Los ejemplos largos incluyen una declaración ejecutable `@kommentar`. Las listas y objetos sencillos ocupan una línea y las expresiones anidadas llevan sangría.

Los ejemplos Fred y de referencias cargan automáticamente sus datos en `@data`. [fred.json](../examples/fred.json) y [graph_refs.json](../examples/graph_refs.json) están integrados en el HTML offline. Guarda primero los cambios previos del tab de datos si es necesario.

Code ausführen o Ctrl/⌘+Enter ejecuta el código izquierdo con los datos derechos. La consola inferior izquierda tiene su botón y atajo Ctrl/⌘+Enter. Resultados y errores aparecen abajo a la derecha. Los separadores horizontal y vertical ajustan altura y anchura de la consola y los resultados; pueden arrastrarse o controlarse con las flechas. La barra abre archivos JSON locales en la pestaña activa, guarda esa pestaña y reinicia la sesión. Ctrl/⌘+S también guarda la pestaña activa. Las declaraciones globales permanecen hasta el reinicio. Abrir y guardar se realiza mediante la interfaz del navegador; los programas FJ@ no adquieren acceso al sistema de archivos.

## Fuentes y desarrollo

[index.html](index.html), [app.mjs](app.mjs), [showcase.mjs](showcase.mjs), [tutorial.mjs](tutorial.mjs) y [style.css](style.css) forman la versión modular y usan [../js/fjson.mjs](../js/fjson.mjs). Regenera el archivo autónomo después de los cambios:

```sh
node web/build-standalone.mjs
node js/test-pages.mjs
```

Para la versión modular y la [página de pruebas](../js/browser-test.html), inicia un servidor desde la raíz del repositorio:

```sh
python -m http.server 8000
```

Abre http://localhost:8000/web/ o http://localhost:8000/js/browser-test.html. El archivo único no necesita ese servidor. La evaluación es local en el navegador; la IDE no concede capacidades de archivos, procesos ni red a programas FJ@. La interfaz y el tutorial están actualmente en alemán; solo se traduce la documentación.
