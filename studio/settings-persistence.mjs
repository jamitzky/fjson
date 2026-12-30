// SPDX-License-Identifier: GPL-3.0-only
// S3c: preferences only. Do not store source buffers, open tabs, runtime state,
// API keys or app content in browser storage.
const SETTINGS_KEY = 'fjson-studio-settings-v1';
const LEGACY_THEME_KEY = 'fjson-theme';

export function normalizeStudioSettings(input = {}) {
  const value = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
  const between = (v, min, max, fallback) => {
    const n = Number(v);
    return v === null || v === '' || !Number.isFinite(n)
      ? fallback : Math.max(min, Math.min(max, Math.trunc(n)));
  };
  const weights = {};
  if(value.paneWeights && typeof value.paneWeights === 'object' &&
      !Array.isArray(value.paneWeights)) {
    for(let count=2;count<=12;count++) {
      const row=value.paneWeights[count];
      if(!Array.isArray(row)||row.length!==count||
          row.some(w=>typeof w!=='number'||!Number.isFinite(w)||w<=0))continue;
      const total=row.reduce((sum,w)=>sum+w,0);
      if(!Number.isFinite(total)||total<=0)continue;
      weights[count]=row.map(w=>w/total);
    }
  }
  const lowerWeights = {};
  if(value.lowerPaneWeights && typeof value.lowerPaneWeights==='object' && !Array.isArray(value.lowerPaneWeights)){
    for(let count=2;count<=3;count++){
      const row=value.lowerPaneWeights[count];
      if(!Array.isArray(row)||row.length!==count||row.some(w=>typeof w!=='number'||!Number.isFinite(w)||w<=0))continue;
      const total=row.reduce((sum,w)=>sum+w,0);
      if(Number.isFinite(total)&&total>0)lowerWeights[count]=row.map(w=>w/total);
    }
  }
  return {
    theme: value.theme==='light'?'light':'dark',
    upperPaneLimit:between(value.upperPaneLimit,1,12,3),
    lowerPaneCount:between(value.lowerPaneCount,1,3,3),
    fontSize:between(value.fontSize,11,24,15),
    formatWidth:between(value.formatWidth,40,160,88),
    paneWeights:weights,
    lowerPaneWeights:lowerWeights
  };
}

export function createStudioSettingsStore({storage}) {
  function load() {
    try {
      const raw=storage?.getItem(SETTINGS_KEY);
      if(raw) {
        const parsed=JSON.parse(raw);
        if(parsed && parsed.version===1){
          // Earlier Studio builds saved the single-pane default on startup.
          // Enable the new multi-pane default once for those settings.
          if(!Object.hasOwn(parsed,'lowerPaneWeights') && parsed.lowerPaneCount===1)
            parsed.lowerPaneCount=3;
          return normalizeStudioSettings(parsed);
        }
      }
    } catch {}
    let theme='dark';
    try { if(storage?.getItem(LEGACY_THEME_KEY)==='light')theme='light'; } catch {}
    return normalizeStudioSettings({theme});
  }
  function save(settings) {
    const normalized=normalizeStudioSettings(settings);
    try {
      storage?.setItem(SETTINGS_KEY,JSON.stringify({version:1,...normalized}));
      // Keep old theme key readable by earlier Studio versions.
      storage?.setItem(LEGACY_THEME_KEY,normalized.theme);
      return true;
    } catch { return false; }
  }
  return Object.freeze({load,save});
}
