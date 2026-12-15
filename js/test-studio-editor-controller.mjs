import assert from 'node:assert/strict';
import { editorLineCountText, createEditorRefreshController } from '../studio/editor-controller.mjs';

assert.equal(editorLineCountText({value:'hello',selectionStart:2}),'Zeile 1 · 1 Zeile');
assert.equal(editorLineCountText({value:'a\nb\nc',selectionStart:3}),'Zeile 2 · 3 Zeilen');
assert.equal(editorLineCountText({value:'a\r\nb\rc',selectionStart:6}),'Zeile 3 · 3 Zeilen');
assert.equal(editorLineCountText({value:'',selectionStart:0}),'Zeile 1 · 1 Zeile');

const lineCount={textContent:''};
const calls=[];
let active=null;
const controller=createEditorRefreshController({
  lineCount, colorize:(code,nice)=>{calls.push([code,nice]);return '<span>'+code+'</span>';},
  isActive:tab=>tab===active
});
assert(Object.isFrozen(controller));
controller.updateCode(null);
assert.deepEqual(calls,[]);
const tab={language:'nice',view:{source:{value:'x\ny',selectionStart:3,scrollTop:41,scrollLeft:17},highlight:{innerHTML:'',scrollTop:0,scrollLeft:0}}};
controller.updateCode(tab);
assert.deepEqual(calls,[['x\ny',true]]);
assert.equal(tab.view.highlight.innerHTML,'<span>x\ny</span>');
assert.equal(tab.view.highlight.scrollTop,41);
assert.equal(tab.view.highlight.scrollLeft,17);
assert.equal(lineCount.textContent,'','inactive panes do not change global cursor label');
active=tab;
controller.updateCode(tab);
assert.equal(lineCount.textContent,'Zeile 2 · 2 Zeilen');
controller.updateLineCount({value:'42',selectionStart:0});
assert.equal(lineCount.textContent,'Zeile 1 · 1 Zeile');
console.log('S3b editor refresh: line count, highlight/scroll sync and active-tab guard passed');
