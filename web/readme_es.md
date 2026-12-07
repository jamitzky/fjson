# fjson Studio

**[Deutsch](README.md) · [English](readme_en.md) · [Français](readme_fr.md) · [Español](readme_es.md) · [Italiano](readme_it.md) · [Türkçe](readme_tr.md) · [日本語](readme_ja.md) · [中文](readme_zh.md)**

## En línea y descarga

Tras un despliegue correcto de Pages: [Abrir Studio](https://jamitzky.github.io/fjson/web/) · [HTML autónomo](https://jamitzky.github.io/fjson/web/fjson-studio.html) · [Página de descarga](https://jamitzky.github.io/fjson/).

El [manifiesto](DESIGN-MANIFEST.md) exige un único HTML sin conexión y sin capacidades del sistema anfitrión para programas FJ@. [GitHub Actions](../.github/workflows/studio-pages.yml) recompila desde las fuentes modulares, prueba intérprete, módulos, ejemplos e IDE y abre una copia aislada en Chromium con la red desactivada. Solo publica compilaciones correctas de main. El artefacto `fjson-studio-offline` incluye HTML, licencia y ZIP de las fuentes correspondientes. Selecciona GitHub Actions como Source en [Settings → Pages](https://github.com/jamitzky/fjson/settings/pages).

## FJSON y fjnice

**New** ofrece seis tipos: `json-data`, `fjson`, `fjnice`, `fjson-shell`, `fjnice-shell`, `Doku`. Las pantallas estrechas muestran una pestaña; las anchas muestran un panel por cada 420 píxeles CSS, limitado por las pestañas abiertas. Los resultados permanecen en un único panel inferior. A partir de 1100 píxeles CSS aparecen las definiciones globales junto a los resultados. Los separadores horizontales y verticales (también resultados/definiciones) se ajustan con el puntero o las flechas. La barra de una línea empieza con Run, seguido de New, Layout, Format, File, Help y Misc. Layout ofrece Auto y 1–12 ventanas, según el espacio y las pestañas abiertas. Format ofrece fjson2fjnice, fjnice2fjson, format-fjson y format-fjnice, con un ancho objetivo de 88 caracteres. File contiene Load, Save, Load data y Save data. Help reúne Examples, Shell snippets, Tutorials, Doku y Handbook. Misc incluye Settings (tamaño de letra, ancho de formato y restablecer anchos), Reset session y los temas Dark/Light. Load data usa la pestaña de datos activa o una nueva; Save data usa la activa o la última utilizada. **Run** (Ctrl/⌘+Enter) ejecuta la pestaña activa de código o consola; para datos, valida y vincula el JSON sin evaluarlo. Las pestañas iniciales son fjson, json-data y fjson-shell. Todas comparten la misma sesión. La primera pestaña de datos se vincula a `@data`, las siguientes a `@data2`, `@data3`, etc. Cerrar una pestaña elimina su vinculación. Los datos abiertos se vuelven a vincular antes de cada ejecución. Format formatea la pestaña activa; los botones de conversión abren otra pestaña de código o consola. Abrir/guardar usa el tipo activo; `.fjn` y `.fjnice` contienen fjnice, los datos siguen siendo JSON. Ctrl/⌘+S guarda la pestaña. Reiniciar borra la sesión y la salida. Los archivos se gestionan desde el navegador, sin conceder permisos del sistema a FJ@.

Se conservan sin conexión las 73 lecciones FJSON, 59 ejemplos fjnice, 43 pasos del tutorial, 11 fragmentos de consola, Doku y Handbuch. Los fragmentos se cargan en una pestaña de consola sin ejecutarlos. Los ejemplos pueden reemplazar `@data` con datos de Fred o referencias. El registro compartido y el compilador Python se describen en la [guía fjnice](../studio/README.md). Core 0.3 no cambia.

```text
{"x": 1 .+. 1}
```

`{"x": 2}`

[fjson-studio.html](fjson-studio.html) · [README](README.md) · [SHOWCASE](../SHOWCASE.md)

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

**Run | File | New | Format | Misc | Help** es el orden del menú; Layout está en Misc. FJ@nice admite `+ - * / ^`, comparaciones, díadas `.op.`, `let({bindings}, body)` y `letrec({bindings}, body)`. La biblioteca incluye `type` y `dispatch` binario con firmas exactas y comodines. Los alias aritméticos anteriores siguen siendo válidos. Véase la [guía](../studio/README.md).
