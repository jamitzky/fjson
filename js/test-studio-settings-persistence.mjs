import assert from 'node:assert/strict';
import { normalizeStudioSettings, createStudioSettingsStore } from '../studio/settings-persistence.mjs';

const defaults=normalizeStudioSettings();
assert.deepEqual(defaults,{
 theme:'dark',upperPaneLimit:3,lowerPaneCount:3,
 fontSize:15,formatWidth:88,paneWeights:{},lowerPaneWeights:{}
});
const broken=normalizeStudioSettings({
 theme:'ultraviolet',upperPaneLimit:-9,lowerPaneCount:999,
 fontSize:'not-a-number',formatWidth:300,
 paneWeights:{2:[0,1],3:[.2,.3,.5],4:[1,NaN,1,1],12:[...Array(12)].map(()=>1)}
});
assert.equal(broken.theme,'dark');
assert.equal(broken.upperPaneLimit,1);
assert.equal(broken.lowerPaneCount,3);
assert.equal(broken.fontSize,15);
assert.equal(broken.formatWidth,160);
assert.equal(Object.hasOwn(broken.paneWeights,'2'),false);
assert.equal(Object.hasOwn(broken.paneWeights,'4'),false);
assert.equal(broken.paneWeights[3].reduce((a,b)=>a+b,0),1);
assert.equal(broken.paneWeights[12].length,12);

const data=new Map();
const storage={
 getItem:key=>data.get(key)??null,
 setItem:(key,value)=>data.set(key,value)
};
const store=createStudioSettingsStore({storage});
assert(Object.isFrozen(store));
data.set('fjson-theme','light');
assert.equal(store.load().theme,'light','must migrate existing legacy theme');
data.set('fjson-studio-settings-v1',JSON.stringify({version:1,lowerPaneCount:1}));
assert.equal(store.load().lowerPaneCount,3,'migrate the old single-pane default');
assert.equal(store.save({theme:'light',upperPaneLimit:5,lowerPaneCount:2,
 fontSize:17,formatWidth:100,paneWeights:{2:[.4,.6]}}),true);
assert.equal(data.get('fjson-theme'),'light','legacy theme backwards compatibility');
assert.deepEqual(store.load(),{
 theme:'light',upperPaneLimit:5,lowerPaneCount:2,
 fontSize:17,formatWidth:100,paneWeights:{2:[.4,.6]},lowerPaneWeights:{}
});
const stored=JSON.parse(data.get('fjson-studio-settings-v1'));
assert.equal(stored.version,1);
assert.deepEqual(Object.keys(stored).sort(),[
 'version','theme','upperPaneLimit','lowerPaneCount','fontSize','formatWidth','paneWeights','lowerPaneWeights'
].sort(),'never persist source code, tokens, API keys or tab contents');

data.set('fjson-studio-settings-v1','{ invalid JSON');
assert.equal(store.load().theme,'light','invalid JSON falls back safely to legacy theme');
data.set('fjson-studio-settings-v1',JSON.stringify({version:100,theme:'dark'}));
assert.equal(store.load().theme,'light','unknown version falls back to legacy theme');
const denied=createStudioSettingsStore({storage:{
 getItem(){throw Error('Storage blocked');},
 setItem(){throw Error('Storage blocked');}
}});
assert.deepEqual(denied.load(),defaults);
assert.equal(denied.save({theme:'light'}),false);
assert.deepEqual(createStudioSettingsStore({storage:null}).load(),defaults);
console.log('S3c settings persistence: schema, migration, corruption, denial and preference-only storage passed');
