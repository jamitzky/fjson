import { SQLITE_RUNTIME_SHA256 } from '../studio/sqlite-resource.mjs';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const directory = dirname(fileURLToPath(import.meta.url));
const read = path => readFileSync(join(directory, path), 'utf8');
export function buildStandalone() {
  const page = read('index.html');
  const sqliteModule = read('../studio/sqlite-resource.mjs').replace(/^export (?:function|async function|const|let) /gm, match=>match.replace('export ', ''));
  const sqliteVendor = readFileSync(join(directory, '../studio/vendor/sqljs.mjs'));
  if (createHash('sha256').update(sqliteVendor).digest('hex') !== SQLITE_RUNTIME_SHA256)
    throw new Error('SQLite runtime hash mismatch');
  const inlineSqlite = sqliteModule;
  const agentHarness = read('../studio/agent-harness.mjs').replace(/^export function /gm,'function ');
  const style = read('style.css');
  const runtime = read('../js/fjson.mjs');
  const registry = read('../js/registry.mjs');
  const modules = read('../js/modules.mjs');
  const jLibrary = read('j-library.mjs');
  const dialectLibrary = read('dialect-library.mjs');
  const referenceData = read('reference-catalog.mjs');
  const algebraInspector = read('../dialects/inspector.mjs');
  const showcase = read('showcase.mjs');
  const tutorial = read('tutorial.mjs');
  const app = read('app.mjs');
  const handbookApps = read('handbook-apps.mjs');
  const appWorker = read('app-worker.mjs');
  const nice = read('../studio/fjnice.mjs');
  const script = read('../studio/fjscript.mjs');
  const fjr = read('../studio/fjr.mjs');
  const languages = read('../studio/languages.mjs');
  const tabModel = read('../studio/tab-model.mjs');
  const tabLifecycle = read('../studio/tab-lifecycle.mjs');
  const commands = read('../studio/commands.mjs');
  const layoutModel = read('../studio/layout-model.mjs');
  const layoutController = read('../studio/layout-controller.mjs');
  const lowerPaneController = read('../studio/lower-pane-controller.mjs');
  const resultsController = read('../studio/results-controller.mjs');
  const editorController = read('../studio/editor-controller.mjs');
  const definitionsController = read('../studio/definitions-controller.mjs');
  const sourceEditor = read('../studio/source-editor.mjs');
  const viewShell = read('../studio/view-shell.mjs');
  const helpTabView = read('../studio/help-tab-view.mjs');
  const workspaceService = read('../studio/workspace-service.mjs');
  const workspaceExplorer = read('../studio/workspace-explorer.mjs');
  const workspaceDocuments = read('../studio/workspace-documents.mjs');
  const settingsPersistence = read('../studio/settings-persistence.mjs');
  const appWorkerTransport = read('../studio/app-worker-transport.mjs');
  const sessionRecovery = read('../studio/session-recovery.mjs');
  const appManagerView = read('../studio/app-manager-view.mjs');
  const extensionManifest = read('../studio/extensions/manifest.mjs');
  const localPackage = read('../studio/extensions/local-package.mjs');
  const catalogPin = read('../studio/extensions/catalog-pin.mjs');
  const onlineCatalog = read('../studio/extensions/online-catalog.mjs');
  const jPdeControls = read('../studio/j-pde-controls.mjs');
  const help = read('../studio/help.mjs');
  const dom = read('dom.mjs');
  const wasm = read('../compiler/wasm/compiler.mjs');
  const matrix = read('../compiler/wasm/matrix.mjs');
  const tensor = read('../compiler/wasm/tensor.mjs');
  const arrayIr = read('../compiler/array/tensor-ir.mjs');
  const arrayStencil = read('../compiler/array/stencil.mjs');
  const wasmStencil = read('../compiler/wasm/stencil.mjs');
  const gpuStencil = read('../compiler/wasm/stencil-gpu.mjs');
  const jAuto = read('../compiler/wasm/j-auto.mjs');

if (!page.includes('<link rel="stylesheet" href="./style.css">') ||
    !page.includes('<script type="module" src="./app.mjs"></script>') ||
    !app.startsWith("import { Closure, Goal, Interpreter, LogicVar, parseJson } from '../js/fjson.mjs';\n" +
      "import { fredData, refsData, showcaseGroups, shellGroups, lessonSource } from './showcase.mjs';\n" +
      "import { tutorialGroups, tutorialSteps } from './tutorial.mjs';\n" +
      "import { ModuleLoader } from '../js/modules.mjs';\n" +
      "import { jModuleSource } from './j-library.mjs';")) {
  throw new Error('Die Vorlagen haben sich geändert; Standalone-Build prüfen.');
}
if (/<\/script/i.test(registry + runtime + modules + jLibrary + dialectLibrary + referenceData + algebraInspector + showcase + tutorial + nice + script + fjr + languages + tabModel + tabLifecycle + commands + layoutModel + layoutController + lowerPaneController + resultsController + editorController + definitionsController + sourceEditor + viewShell + helpTabView + workspaceService + workspaceExplorer + workspaceDocuments + settingsPersistence + appWorkerTransport + sessionRecovery + appManagerView + jPdeControls + help + dom + wasm + matrix + tensor + arrayIr + arrayStencil + wasmStencil + gpuStencil + jAuto + app) || /<\/style/i.test(style)) {
  throw new Error('Ein eingebetteter Abschluss-Tag würde die HTML-Datei beschädigen.');
}

const inlineRegistry = registry.replace(/^export function /gm, 'function ');
const inlineRuntime = runtime.replace(/^import \{ lookupDoku \} from '\.\/registry\.mjs';\r?\n/m, '').replace(/^export (class|function) /gm, '$1 ');
if (/^export\s/m.test(inlineRuntime)) {
  throw new Error('Nicht unterstützter ES-Modul-Export im Interpreter.');
}
const inlineModules = modules
  .replace(/^import \{ EvaluationError, Interpreter, parseJson \} from '\.\/fjson\.mjs';\r?\n/m, '')
  .replace(/^export (class|function) /gm, '$1 ');
if (/^(?:import|export)\s/m.test(inlineModules)) {
  throw new Error('Nicht unterstützter ES-Modul-Import oder -Export im Modul-Loader.');
}
const inlineDialectLibrary = dialectLibrary.replace(/^export const /gm, 'const ');
const inlineReferenceData = referenceData.replace(/^export const /gm, 'const ');
const inlineAlgebraInspector=algebraInspector.replace(/^export function /gm,'function ');
const inlineJLibrary = jLibrary.replace(/^export const /gm, 'const ');
if (/^export\s/m.test(inlineJLibrary)) {
  throw new Error('Nicht unterstützter ES-Modul-Export in der J-Bibliothek.');
}
const inlineShowcase = showcase.replace(/^export (const|function) /gm, '$1 ');
if (/^export\s/m.test(inlineShowcase)) {
  throw new Error('Nicht unterstützter ES-Modul-Export im Showcase.');
}
const inlineTutorial = tutorial
  .replace(/^import \{ showcaseGroups \} from '\.\/showcase\.mjs';\r?\n/m, '')
  .replace(/^export (const|function) /gm, '$1 ');
if (/^(?:import|export)\s/m.test(inlineTutorial)) {
  throw new Error('Nicht unterstützter ES-Modul-Import oder -Export im Tutorial.');
}
const inlineApp = app.replace(/^import \{ Closure, Goal, Interpreter, LogicVar, parseJson \} from '\.\.\/js\/fjson\.mjs';\r?\nimport \{ fredData, refsData, showcaseGroups, shellGroups, lessonSource \} from '\.\/showcase\.mjs';\r?\n/, '');
const inlineAppWithTutorial = inlineApp.replace(/^import \{ tutorialGroups, tutorialSteps \} from '\.\/tutorial\.mjs';\r?\nimport \{ ModuleLoader \} from '\.\.\/js\/modules\.mjs';\r?\nimport \{ jModuleSource \} from '\.\/j-library\.mjs';\r?\n/, '');
const inlineHandbookApps = handbookApps.replace(/^export const /gm, 'const ');
const inlineNice = nice.replace(/^import \{ parseJson \} from '\.\.\/js\/fjson\.mjs';\r?\n/m, '').replace(/^export function /gm, 'function ');
const inlineScript = script.replace(/^export class /gm, 'class ').replace(/^export function /gm, 'function ');
// Keep fjR parser names private; the standalone page and Worker share the exact same source.
const fjrModule = fjr.replace(/^export class /gm, 'class ').replace(/^export function /gm, 'function ');
if (/^(?:import|export)\s/m.test(fjrModule)) throw new Error('Unsupported fjR module import/export');
const inlineFjr = 'const {translateR,FJRSyntaxError}=(()=>{\n' + fjrModule + '\nreturn {translateR,FJRSyntaxError};\n})();';
// Pure facade is wrapped to isolate local bindings from the existing global
// standalone declarations. This also embeds exactly the same compiler in Worker.
const languageModule = languages
  .replace(/^import .* from '[^']+';\r?\n/gm, '')
  .replace(/^export function /gm, 'function ')
  .replace(/^export const /gm, 'const ');
if (/^(?:import|export)\s/m.test(languageModule)) throw new Error('Unsupported language facade import/export');
const inlineLanguages = 'const {compileLanguage,formatLanguage,convertLanguage}=(()=>{\n' + languageModule + '\nreturn {compileLanguage,formatLanguage,convertLanguage};\n})();';
const inlineTabModel = 'const {tabType,paneCapacityForWidth,describeDataBindings}=(()=>{\n' + tabModel.replace(/^export function /gm,'function ') + '\nreturn {tabType,paneCapacityForWidth,describeDataBindings};\n})();';
if (/^(?:import|export)\s/m.test(inlineTabModel)) throw new Error('Unsupported tab model import/export');
const inlineTabLifecycle = 'const {prioritizeTab,visibleTabSelection,closeTabSelection,reorderTab}=(()=>{\n' + tabLifecycle.replace(/^export function /gm,'function ') + '\nreturn {prioritizeTab,visibleTabSelection,closeTabSelection,reorderTab};\n})();';
if (/^(?:import|export)\s/m.test(inlineTabLifecycle)) throw new Error('Unsupported tab lifecycle import/export');
const inlineCommands = 'const {createStudioCommandRegistry}=(()=>{\n' + commands.replace(/^export function /gm,'function ') + '\nreturn {createStudioCommandRegistry};\n})();';
if (/^(?:import|export)\s/m.test(inlineCommands)) throw new Error('Unsupported Studio command registry import/export');
const inlineLayoutModel = 'const {lowerPaneSelection,clampPaneCount,paneColumns,resizedPaneWeights}=(()=>{\n' + layoutModel.replace(/^export function /gm,'function ') + '\nreturn {lowerPaneSelection,clampPaneCount,paneColumns,resizedPaneWeights};\n})();';
if (/^(?:import|export)\s/m.test(inlineLayoutModel)) throw new Error('Unsupported layout model import/export');
const inlineLayoutController = 'const {createUpperSplitterController}=(()=>{\n' + layoutController.replace(/^export function /gm,'function ') + '\nreturn {createUpperSplitterController};\n})();';
if (/^(?:import|export)\s/m.test(inlineLayoutController)) throw new Error('Unsupported layout controller import/export');
const inlineLowerPaneController = 'const {createLowerPaneController}=(()=>{\n' + lowerPaneController.replace(/^export function /gm,'function ') + '\nreturn {createLowerPaneController};\n})();';
if (/^(?:import|export)\s/m.test(inlineLowerPaneController)) throw new Error('Unsupported lower pane controller import/export');
const inlineResultsController = 'const {createResultsController}=(()=>{\n' + resultsController.replace(/^export function /gm,'function ') + '\nreturn {createResultsController};\n})();';
if (/^(?:import|export)\s/m.test(inlineResultsController)) throw new Error('Unsupported Results controller import/export');
const inlineEditorController = 'const {createEditorRefreshController}=(()=>{\n' + editorController.replace(/^export function /gm,'function ') + '\nreturn {createEditorRefreshController};\n})();';
if (/^(?:import|export)\s/m.test(inlineEditorController)) throw new Error('Unsupported editor controller import/export');
const inlineDefinitionsController = 'const {createDefinitionsController}=(()=>{\n' + definitionsController.replace(/^export function /gm,'function ') + '\nreturn {createDefinitionsController};\n})();';
if (/^(?:import|export)\s/m.test(inlineDefinitionsController)) throw new Error('Unsupported Definitions controller import/export');
const inlineSourceEditor = 'const {createSourceEditorView}=(()=>{\n' + sourceEditor.replace(/^export function /gm,'function ') + '\nreturn {createSourceEditorView};\n})();';
if (/^(?:import|export)\s/m.test(inlineSourceEditor)) throw new Error('Unsupported source editor import/export');
const inlineViewShell = 'const {createTabViewShell,renderSpecialTabView}=(()=>{\n' + viewShell.replace(/^export function /gm,'function ') + '\nreturn {createTabViewShell,renderSpecialTabView};\n})();';
if (/^(?:import|export)\s/m.test(inlineViewShell)) throw new Error('Unsupported view shell import/export');
const inlineHelpTabView = 'const {createHelpTabView}=(()=>{\n' + helpTabView.replace(/^export function /gm,'function ') + '\nreturn {createHelpTabView};\n})();';
if (/^(?:import|export)\s/m.test(inlineHelpTabView)) throw new Error('Unsupported Help tab view import/export');
const inlineWorkspaceService = 'const {createWorkspaceService}=(()=>{\n' + workspaceService.replace(/^export function /gm,'function ') + '\nreturn {createWorkspaceService};\n})();';
if (/^(?:import|export)\s/m.test(inlineWorkspaceService)) throw new Error('Unsupported workspace service import/export');
const inlineWorkspaceExplorer = 'const {createWorkspaceExplorer}=(()=>{\n' + workspaceExplorer.replace(/^export function /gm,'function ') + '\nreturn {createWorkspaceExplorer};\n})();';
if (/^(?:import|export)\s/m.test(inlineWorkspaceExplorer)) throw new Error('Unsupported workspace explorer import/export');
const inlineWorkspaceDocuments = 'const {createWorkspaceDocumentService,workspaceFileType,workspaceExtension,workspacePathWithExtension,serializeWorkspaceTab,associateWorkspaceTab}=(()=>{\n' + workspaceDocuments.replace(/^export function /gm,'function ') + '\nreturn {createWorkspaceDocumentService,workspaceFileType,workspaceExtension,workspacePathWithExtension,serializeWorkspaceTab,associateWorkspaceTab};\n})();';
if (/^(?:import|export)\s/m.test(inlineWorkspaceDocuments)) throw new Error('Unsupported workspace documents import/export');
const inlineSettingsPersistence = 'const {createStudioSettingsStore}=(()=>{\n' + settingsPersistence.replace(/^export function /gm,'function ') + '\nreturn {createStudioSettingsStore};\n})();';
if (/^(?:import|export)\s/m.test(inlineSettingsPersistence)) throw new Error('Unsupported settings persistence import/export');
const inlineAppWorkerTransport = 'const {createStudioAppWorker,createAppWorkerTransport}=(()=>{\n' + appWorkerTransport.replace(/^export function /gm,'function ') + '\nreturn {createStudioAppWorker,createAppWorkerTransport};\n})();';
if (/^(?:import|export)\s/m.test(inlineAppWorkerTransport)) throw new Error('Unsupported App Worker transport import/export');
const inlineSessionRecovery = 'const {createSessionRecoveryStore}=(()=>{\n' + sessionRecovery.replace(/^export function /gm,'function ') + '\nreturn {createSessionRecoveryStore};\n})();';
if (/^(?:import|export)\s/m.test(inlineSessionRecovery)) throw new Error('Unsupported session recovery import/export');
const inlineLocalPackages = 'const {readLocalExtensionPackage,LOCAL_PACKAGE_MAX_BYTES,createOnlineCatalogClient,verifyCatalogPackage}=(()=>{\n' +
  extensionManifest.replace(/^export function /gm,'function ') + '\n' +
  catalogPin.replace(/^export const /gm,'const ') + '\n' +
  localPackage.replace(/^import .*;\r?\n/gm,'')
    .replace(/^export (?:async function|function|const) /gm, match=>match.replace('export ','')) + '\n' +
  onlineCatalog.replace(/^import .*;\r?\n/gm,'')
    .replace(/^export (?:async function|function|const) /gm, match=>match.replace('export ','')) +
  '\nreturn {readLocalExtensionPackage,LOCAL_PACKAGE_MAX_BYTES,createOnlineCatalogClient,verifyCatalogPackage};\n})();';
if (/^(?:import|export)\s/m.test(inlineLocalPackages)) throw new Error('Unsupported local package module import/export');
const inlineAppManagerView = 'const {createAppManagerView}=(()=>{\n' + appManagerView.replace(/^export function /gm,'function ') + '\nreturn {createAppManagerView};\n})();';
if (/^(?:import|export)\s/m.test(inlineAppManagerView)) throw new Error('Unsupported App Manager view import/export');
const inlineJPdeControls = 'const {createJPdeControls}=(()=>{\n' + jPdeControls.replace(/^export function /gm,'function ') + '\nreturn {createJPdeControls};\n})();';
if (/^(?:import|export)\s/m.test(inlineJPdeControls)) throw new Error('Unsupported J/PDE controls import/export');
const inlineHelp = help.replace(/^import \{ lookupDoku \} from '\.\.\/js\/registry\.mjs';\r?\n/m, '').replace(/^export (const|function) /gm, '$1 ');
const inlineTensor = tensor.replace(/^import .* from '\.\/(?:matrix|compiler)\.mjs';\r?\n/gm,'').replace(/^export (async )?function /gm,'$1function ');
if (/^(?:import|export)\s/m.test(inlineTensor)) throw new Error('Nicht unterstützter Tensor-Modulimport');
const inlineMatrix = matrix.replace(/^import .* from '\.\/compiler\.mjs';\r?\n/m,'').replace(/^export function /gm,'function ');
const inlineWasm = wasm.replace(/^export (class|function) /gm,'$1 ');
const inlineDom = dom.replace(/^export function /gm,'function ');
const bundleModule = (source, imports, exports) => {
  const cleaned=source.replace(/^import .* from '[^']+';\r?\n/gm,'').replace(/^export (async )?function /gm,'$1function ');
  if (/^(?:import|export)\s/m.test(cleaned)) throw new Error('Unsupported numerical module import/export');
  return '(()=>{\n'+imports+'\n'+cleaned+'\nreturn {'+exports.join(',')+'};\n})()';
};
const inlineArrayIr='const fjsonArrayIr = '+bundleModule(arrayIr,'',
  ['tensorSize','tensorStrides','inferShape','tensorFromNested','makeTensor','tensorTranspose','tensorContiguous','tensorReshape','broadcastShape','arrayPlan'])+'; const {tensorFromNested}=fjsonArrayIr;';
const inlineArrayStencil='const fjsonArrayStencil = '+bundleModule(arrayStencil,
  'const {makeTensor,tensorContiguous}=fjsonArrayIr;', ['stencilPlan2d','stencilLaplacian2d','heatStep2d'])+';';
const inlineWasmStencil='const fjsonWasmStencil = '+bundleModule(wasmStencil,
  'const {makeTensor,tensorContiguous}=fjsonArrayIr; const {stencilPlan2d}=fjsonArrayStencil;', ['compileHeatStencil2d'])+'; const {compileHeatStencil2d}=fjsonWasmStencil;';
const inlineGpuStencil='const fjsonGpuStencil = '+bundleModule(gpuStencil,'',['compileGpuHeatStencil2d','runGpuHeatStencil2d'])+'; const {compileGpuHeatStencil2d,runGpuHeatStencil2d}=fjsonGpuStencil;';
const inlineJAuto='const {createJArrayExecutor} = '+bundleModule(jAuto,
  'const {tensorFromNested}=fjsonArrayIr; const {compileHeatStencil2d}=fjsonWasmStencil;', ['createJArrayExecutor'])+';';
const inlineFullApp = inlineAppWithTutorial.replace(/^import \{ createOnlineCatalogClient, verifyCatalogPackage \} from '\.\.\/studio\/extensions\/online-catalog\.mjs';\r?\n/m,'').replace(/^import \{ readLocalExtensionPackage, LOCAL_PACKAGE_MAX_BYTES \} from '\.\.\/studio\/extensions\/local-package\.mjs';\r?\n/m,'').replace(/^import \{ createSqliteQuery, loadSqliteRuntime, sqliteRuntimeReady \} from '\.\.\/studio\/sqlite-resource\.mjs';\r?\n/m,'').replace(/^import \{ createAgentHarnessView, simulateAgentHarness, createAgentResources, createAgentResourceView \} from '\.\.\/studio\/agent-harness\.mjs';\r?\n/m,'').replace(/^import .* from '\.\/reference-catalog\.mjs';\r?\n/m,'').replace(/^import \{ handbookApps \} from '\.\/handbook-apps\.mjs';\r?\n/m,'').replace(/^import \{ createJArrayExecutor \} from '\.\.\/compiler\/wasm\/j-auto\.mjs';\r?\n/m,'').replace(/^import \{ compileHeatStencil2d \} from '\.\.\/compiler\/wasm\/stencil\.mjs';\r?\n/m,'').replace(/^import \{ tensorFromNested \} from '\.\.\/compiler\/array\/tensor-ir\.mjs';\r?\n/m,'').replace(/^import \{ compileGpuHeatStencil2d, runGpuHeatStencil2d \} from '\.\.\/compiler\/wasm\/stencil-gpu\.mjs';\r?\n/m,'').replace(/^import .* from '\.\.\/dialects\/inspector\.mjs';\r?\n/m,'').replace(/^import .* from '\.\/dialect-library\.mjs';\r?\n/m,'').replace(/^import .* from '\.\.\/compiler\/wasm\/tensor\.mjs';\r?\n/m,'').replace(/^import .* from '\.\.\/compiler\/wasm\/matrix\.mjs';\r?\n/m,'').replace(/^import .* from '\.\.\/compiler\/wasm\/compiler\.mjs';\r?\n/m,'').replace(/^import .* from '\.\/dom\.mjs';\r?\n/m,'').replace(/^import \{ translateNice, coreToNice, formatNice, formatFjson \} from '\.\.\/studio\/fjnice\.mjs';\r?\n/m, '').replace(/^import \{ niceExamples, niceHandbook, niceDocs, studioDoku \} from '\.\.\/studio\/help\.mjs';\r?\n/m, '').replace(/^import \{ translateScript \} from '\.\.\/studio\/fjscript\.mjs';\r?\n/m,'').replace(/^import \{ compileLanguage, formatLanguage, convertLanguage \} from '\.\.\/studio\/languages\.mjs';\r?\n/m,'').replace(/^import \{ tabType, paneCapacityForWidth, describeDataBindings \} from '\.\.\/studio\/tab-model\.mjs';\r?\n/m,'').replace(/^import \{ prioritizeTab, visibleTabSelection, closeTabSelection, reorderTab \} from '\.\.\/studio\/tab-lifecycle\.mjs';\r?\n/m,'').replace(/^import \{ createStudioCommandRegistry \} from '\.\.\/studio\/commands\.mjs';\r?\n/m,'').replace(/^import \{ lowerPaneSelection, clampPaneCount, paneColumns, resizedPaneWeights \} from '\.\.\/studio\/layout-model\.mjs';\r?\n/m,'').replace(/^import \{ createUpperSplitterController \} from '\.\.\/studio\/layout-controller\.mjs';\r?\n/m,'').replace(/^import \{ createLowerPaneController \} from '\.\.\/studio\/lower-pane-controller\.mjs';\r?\n/m,'').replace(/^import \{ createResultsController \} from '\.\.\/studio\/results-controller\.mjs';\r?\n/m,'').replace(/^import \{ createEditorRefreshController \} from '\.\.\/studio\/editor-controller\.mjs';\r?\n/m,'').replace(/^import \{ createDefinitionsController \} from '\.\.\/studio\/definitions-controller\.mjs';\r?\n/m,'').replace(/^import \{ createSourceEditorView \} from '\.\.\/studio\/source-editor\.mjs';\r?\n/m,'').replace(/^import \{ createTabViewShell, renderSpecialTabView \} from '\.\.\/studio\/view-shell\.mjs';\r?\n/m,'').replace(/^import \{ createHelpTabView \} from '\.\.\/studio\/help-tab-view\.mjs';\r?\n/m,'').replace(/^import \{ createWorkspaceService \} from '\.\.\/studio\/workspace-service\.mjs';\r?\n/m,'').replace(/^import \{ createWorkspaceExplorer \} from '\.\.\/studio\/workspace-explorer\.mjs';\r?\n/m,'').replace(/^import \{ createWorkspaceDocumentService, workspaceFileType, workspaceExtension, workspacePathWithExtension, serializeWorkspaceTab, associateWorkspaceTab \} from '\.\.\/studio\/workspace-documents\.mjs';\r?\n/m,'').replace(/^import \{ createStudioSettingsStore \} from '\.\.\/studio\/settings-persistence\.mjs';\r?\n/m,'').replace(/^import \{ createStudioAppWorker, createAppWorkerTransport \} from '\.\.\/studio\/app-worker-transport\.mjs';\r?\n/m,'').replace(/^import \{ createSessionRecoveryStore \} from '\.\.\/studio\/session-recovery\.mjs';\r?\n/m,'').replace(/^import \{ createAppManagerView \} from '\.\.\/studio\/app-manager-view\.mjs';\r?\n/m,'').replace(/^import \{ createJPdeControls \} from '\.\.\/studio\/j-pde-controls\.mjs';\r?\n/m,'');
if (/^(?:import|export)\s/m.test(inlineNice + '\n' + inlineScript + '\n' + inlineFjr + '\n' + inlineLanguages + '\n' + inlineTabModel + '\n' + inlineTabLifecycle + '\n' + inlineCommands + '\n' + inlineLayoutModel + '\n' + inlineLayoutController + '\n' + inlineLowerPaneController + '\n' + inlineResultsController + '\n' + inlineEditorController + '\n' + inlineDefinitionsController + '\n' + inlineSourceEditor + '\n' + inlineViewShell + '\n' + inlineHelpTabView + '\n' + inlineWorkspaceService + '\n' + inlineWorkspaceExplorer + '\n' + inlineWorkspaceDocuments + '\n' + inlineSettingsPersistence + '\n' + inlineAppWorkerTransport + '\n' + inlineSessionRecovery + '\n' + inlineAppManagerView + '\n' + inlineJPdeControls + '\n' + inlineHelp + '\n' + inlineHandbookApps + '\n' + inlineFullApp)) throw new Error('Nicht unterstützter Studio-Modulimport');
  const inlineWorker=appWorker.replace(/^import .*;\r?\n/gm,'');
  if (/^(?:import|export)\s/m.test(inlineWorker)) throw new Error('Unsupported app worker import');
  const workerSource=JSON.stringify("'use strict';\n"+inlineRegistry+"\n"+inlineRuntime+"\n" +inlineNice+"\n"+inlineScript+"\n"+inlineFjr+"\n"+inlineLanguages+"\n"+inlineWorker).replace(/</g,'\\u003c');
  return page
  .replace('<link rel="stylesheet" href="./style.css">', `<style>\n${style}</style>`)
  .replace('<script type="module" src="./app.mjs"></script>', '')
  .replace(/\s*<nav aria-label="Projektlinks">[\s\S]*?<\/nav>/, '')
    .replace('</body>', () => `<script>\n'use strict';\n${inlineSqlite}\n${inlineRegistry}\n${inlineRuntime}\n${inlineModules}\n${inlineJLibrary}\n${inlineDialectLibrary}\n${inlineReferenceData}\n${inlineAlgebraInspector}\n${inlineShowcase}\n${inlineTutorial}\n${inlineNice}\n${inlineScript}\n${inlineFjr}\n${inlineLanguages}\n${inlineTabModel}\n${inlineTabLifecycle}\n${inlineCommands}\n${inlineLayoutModel}\n${inlineLayoutController}\n${inlineLowerPaneController}\n${inlineResultsController}\n${inlineEditorController}\n${inlineDefinitionsController}\n${inlineSourceEditor}\n${inlineViewShell}\n${inlineHelpTabView}\n${inlineWorkspaceService}\n${inlineWorkspaceExplorer}\n${inlineWorkspaceDocuments}\n${inlineSettingsPersistence}\n${inlineAppWorkerTransport}\n${inlineSessionRecovery}\n${inlineAppManagerView}\n${inlineLocalPackages}\n${inlineJPdeControls}\n${inlineHelp}\n${inlineHandbookApps}\n${inlineDom}\n${inlineWasm}\n${inlineMatrix}\n${inlineTensor}\n${inlineArrayIr}\n${inlineArrayStencil}\n${inlineWasmStencil}\n${inlineGpuStencil}\n${inlineJAuto}\nglobalThis.FJSON_APP_WORKER_SOURCE = ${workerSource};\n${agentHarness}\n${inlineFullApp}\n</script>\n</body>`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const standalone = buildStandalone();
  if (process.argv.includes('--stdout')) {
    process.stdout.write(standalone);
  } else {
    mkdirSync(join(directory, 'optional'), {recursive:true});
    copyFileSync(join(directory, '../studio/vendor/sqljs.mjs'), join(directory, 'optional/sqljs.mjs'));
    copyFileSync(join(directory, '../studio/vendor/sqljs-LICENSE.txt'), join(directory, 'optional/sqljs-LICENSE.txt'));
    writeFileSync(join(directory, 'fjson-studio.html'), standalone);
    console.log(`web/fjson-studio.html erstellt (${Buffer.byteLength(standalone)} Bytes)`);
  }
}
