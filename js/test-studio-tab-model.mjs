import assert from 'node:assert/strict';
import { tabType, paneCapacityForWidth, describeDataBindings } from '../studio/tab-model.mjs';

for (const [tab, expected] of [
  [{kind:'app'},'App'],
  [{kind:'agent'},'Agent'],
  [{kind:'llm'},'LLM'],
  [{kind:'docs'},'Reference'],
  [{kind:'data'},'json-data'],
  [{kind:'code',language:'nice'},'fjnice'],
  [{kind:'code',language:'script'},'fjscript'],
  [{kind:'code',language:'json'},'fjson'],
  [{kind:'code',fileType:'fjapp'},'fjapp'],
  [{kind:'shell',language:'nice'},'fjnice']
]) assert.equal(tabType(tab), expected);
assert.equal(paneCapacityForWidth(390,3),1);
assert.equal(paneCapacityForWidth(900,3),3);
assert.equal(paneCapacityForWidth(1280,4),4);
assert.equal(paneCapacityForWidth(320,2),1);
assert.equal(paneCapacityForWidth(0,3),1);
assert.equal(paneCapacityForWidth(100,3),1);
assert.equal(describeDataBindings([]),'Keine Daten-Tabs');
assert.equal(describeDataBindings([{kind:'code'},{kind:'data',binding:'@data'},{kind:'data',binding:'@data2'}]),'@data, @data2');
console.log('S3a pure tab selectors and pane capacity passed');
