// SPDX-License-Identifier: GPL-3.0-only
// S3c: Workspace document codec and editor association. The trusted Studio
// supplies parser/compiler callbacks; no interpreter or OPFS is exposed to Apps.

export function workspaceFileType(path) {
  const name=path.toLowerCase();
  if(name.endsWith('.fjapp'))return 'fjapp';
  if(name.endsWith('.fjdata'))return 'fjdata';
  if(name.endsWith('.fjext'))return 'fjext';
  if(name.endsWith('.fjnice')||name.endsWith('.fjn'))return 'fjnice';
  if(name.endsWith('.fjson')||name.endsWith('.fjson.json'))return 'fjson';
  if(name.endsWith('.json'))return 'fjdata';
  return 'fjnice';
}
export function workspaceTabType(path) {
  return workspaceFileType(path)==='fjdata'?'data':'code';
}
export function workspaceFilename(path) {
  return path.split('/').pop();
}
export function workspaceExtension(fileType) {
  return fileType==='fjapp'?'.fjapp':fileType==='fjdata'?'.fjdata':
    fileType==='fjext'?'.fjext':fileType==='fjnice'?'.fjnice':'.fjson';
}
export function workspacePathWithExtension(path,extension) {
  return /\.[a-z0-9]+$/i.test(path)?path:path+extension;
}
export function serializeWorkspaceTab(tab) {
  return tab.fileType==='fjapp'
    ?JSON.stringify({format:'fjson.app',version:1,language:tab.language,source:tab.content},null,2)
    :tab.content;
}
export function associateWorkspaceTab(tab,path,doc,{resetModule=false}={}) {
  tab.content=doc.content;
  tab.filename=workspaceFilename(path);
  tab.label=tab.filename;
  tab.fileType=doc.fileType;
  tab.workspacePath=path;
  tab.workspacePrevious=doc.raw;
  tab.dirty=false;
  if(resetModule)tab.module=null;
  return tab;
}
export function createWorkspaceDocumentService({workspaceRead,parseJson,compileUserApp,compileLanguage,dialectOperators}) {
  async function readWorkspaceDocument(path) {
    const raw=await workspaceRead(path),fileType=workspaceFileType(path);
    let content=raw,language=fileType==='fjext'?'extend':fileType==='fjnice'?'nice':'json';
    if(fileType==='fjapp') {
      const app=parseJson(raw);
      if(!app||app.format!=='fjson.app'||app.version!==1||
          typeof app.source!=='string'||!['nice','json'].includes(app.language))
        throw Error('Invalid .fjapp document; expected fjson.app version 1');
      content=app.source;language=app.language;
      compileUserApp(content,language);
    }
    if(fileType==='fjdata')parseJson(content);
    if(content.trim()&&['fjnice','fjson'].includes(fileType))
      compileLanguage(fileType,content,{operators:dialectOperators({language:'nice'})});
    return {raw,content,language,fileType,kind:workspaceTabType(path)};
  }
  return Object.freeze({readWorkspaceDocument});
}
