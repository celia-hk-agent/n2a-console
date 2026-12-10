import {describe,it,expect} from 'vitest';
import {documents,documentAssets,documentPaths} from '../infra/documents';
import {pages} from '../infra/res/strings';
import {repositoryPath,resolveDocumentLink} from '../infra/documentLinks';
import registry from '../../engineering-docs.json';

const routes=new Map<string,string>(pages.map(p=>[p.source,p.id]));
describe('Unified documentation routing',()=>{
  it('keeps the original routes and supplies every navigation body',()=>{
    for(const id of ['overview','architecture','walkthrough','harbor','api','task','initial-state','context','scenario','agent','proposals','lifecycle','evaluation','example','compatibility'])expect(pages.some(p=>p.id===id)).toBe(true);
    expect(new Set(pages.map(p=>p.id)).size).toBe(pages.length);
    for(const page of pages)expect(documents.get(page.source),page.source).toBeTruthy();
  });
  it('reads canonical registered documents without copied bodies',()=>{
    for(const entry of registry.documents)expect(documentPaths.has(entry.path),entry.path).toBe(true);
    expect([...documentPaths].some(p=>p.includes('/runs/')||p.includes('.env'))).toBe(false);
  });
  it('resolves Chinese source links to known pages and retains sections',()=>{
    expect(resolveDocumentLink('../../../planning/STATUS.md#后续工作与验收门槛','n2a/infra/content/project.md',documentPaths,routes,documentAssets)).toBe('?page=status#后续工作与验收门槛');
  });
  it('opens secondary source docs in the same reader',()=>{
    const source='n2a/docs/platform/architecture.md';
    expect(resolveDocumentLink('../platform/architecture.md','n2a/docs/api/ui-variants.md',documentPaths,routes,documentAssets)).toBe('?doc='+encodeURIComponent(source));
  });
  it('bundles both Luma references and preserves existing public diagrams',()=>{
    const path='planning/2026-11-04/reference/overview-v9.zh.jpg';
    expect(resolveDocumentLink('../../../'+path,'n2a/infra/content/luma.md',documentPaths,routes,documentAssets)).toBe(documentAssets.get(path));
    expect(resolveDocumentLink('../../public/infra/architecture/deployment.svg','n2a/infra/content/architecture.md',documentPaths,routes,documentAssets)).toBe('/infra/architecture/deployment.svg');
  });
  it('preserves existing app routes and remote references',()=>{
    for(const value of ['?page=harbor','/studio.html?review=reference','#目标','https://developer.apple.com/design/'])expect(resolveDocumentLink(value,'n2a/infra/content/project.md',documentPaths,routes,documentAssets)).toBe(value);
  });
  it('cannot route unknown files, unsafe schemes or escaping paths',()=>{
    for(const value of ['javascript:alert(1)','data:text/html,x','//remote.test/x','../../../.env','../../../../etc/passwd'])expect(resolveDocumentLink(value,'n2a/infra/content/project.md',documentPaths,routes,documentAssets)).toBeUndefined();
    expect(repositoryPath('README.md','../outside.md')).toBeUndefined();
    expect(repositoryPath('README.md','%ZZ')).toBeUndefined();
  });
});
