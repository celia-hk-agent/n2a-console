import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {documents} from '../infra/documents';
import manifest from '../infra/documentLocales.json';
import {canonicalDocumentPath,localizedDocumentPath,localizedDocumentHref,documentLocaleFromQuery,translationPaths} from '../infra/documentLocale';
import {localizedApiCatalog} from '../infra/apiLocale';
import catalog from '../public/infra/phone-api-catalog.json';
import translations from '../infra/res/api-descriptions.zh-CN.json';
import provenance from '../infra/res/api-descriptions.provenance.json';
import type {Catalog} from '../shared/types';

const sha=(text:string)=>createHash('sha256').update(text).digest('hex');
const matches=(text:string,pattern:RegExp)=>Array.from(text.matchAll(pattern),m=>m[1]);

describe('Document language and translation maintenance',()=>{
  it('defaults to Chinese and accepts only an explicit English selection',()=>{
    expect(manifest.defaultLocale).toBe('zh-CN');
    for(const query of ['','page=design-system','lang=fr','lang=zh-CN'])expect(documentLocaleFromQuery(new URLSearchParams(query))).toBe('zh-CN');
    expect(documentLocaleFromQuery(new URLSearchParams('lang=en'))).toBe('en');
  });
  it('keeps one canonical identity and selects a complete, reviewed body',()=>{
    const canonical=[...documents.keys()].filter(p=>!translationPaths.has(p));
    for(const entry of manifest.documents){
      const source=documents.get(entry.source)!;
      const zh=documents.get(entry.zhCN)!;
      expect(source,entry.source).toBeTruthy();expect(zh,entry.zhCN).toBeTruthy();
      expect(sha(source),entry.source).toBe(entry.sourceSha256);
      expect(sha(zh),entry.zhCN).toBe(entry.translationSha256);
      expect(matches(zh,/^(#+) /gm),entry.zhCN).toEqual(matches(source,/^(#+) /gm));
      expect(matches(zh,/^(```[^]*?^```)/gm),entry.zhCN).toEqual(matches(source,/^(```[^]*?^```)/gm));
      expect(matches(zh,/\]\(([^)]+)\)/g),entry.zhCN).toEqual(matches(source,/\]\(([^)]+)\)/g));
      expect(canonicalDocumentPath(entry.zhCN)).toBe(entry.source);
      expect(localizedDocumentPath(entry.source,'zh-CN')).toBe(entry.zhCN);
      expect(localizedDocumentPath(entry.zhCN,'en')).toBe(entry.source);
      expect(canonical.filter(p=>p===entry.source)).toHaveLength(1);
      expect(canonical).not.toContain(entry.zhCN);
    }
    expect(localizedDocumentPath('n2a/docs/platform/architecture.md','zh-CN')).toBe('n2a/docs/platform/architecture.md');
  });
  it('preserves the section and API selection without changing app or external URLs',()=>{
    expect(localizedDocumentHref('?page=api&method=agent.interaction.respond#params','en')).toBe('?page=api&method=agent.interaction.respond&lang=en#params');
    expect(localizedDocumentHref('?page=design-system&lang=en#reading-order','zh-CN')).toBe('?page=design-system#reading-order');
    expect(localizedDocumentHref('?doc=n2a%2Fdocs%2Fapi%2Fui-variants.md','en')).toContain('lang=en');
    for(const value of ['/studio.html?ui=xiaoyi-v3','/assets/image.jpg','https://example.test/?page=guide','#section','?review=reference'])expect(localizedDocumentHref(value,'en')).toBe(value);
  });
});

describe('API documentation language stays separate from execution contracts',()=>{
  const methods=catalog.methods as Catalog[];
  it('covers every catalog method and detects stale source descriptions',()=>{
    expect(methods.length).toBeGreaterThan(329);
    expect(new Set(methods.map(m=>m.method)).size).toBe(methods.length);
    expect(Object.keys(translations).sort()).toEqual(methods.map(m=>m.method).sort());
    const audited=new Map(provenance.methods.map(m=>[m.method,m]));
    for(const spec of methods){
      const record=audited.get(spec.method)!;
      expect(record,spec.method).toBeTruthy();
      expect(record.sourceEnglish,spec.method).toBe(spec.description);
      expect(record.sourceEnglishSha256,spec.method).toBe(sha(spec.description));
      expect(record.translation,spec.method).toBe(translations[spec.method as keyof typeof translations]);
      expect(record.translation).toMatch(/[\u3400-\u9fff]/);
    }
  });
  it('preserves the source, schemas, examples, identity and write flags in both languages',()=>{
    const before=JSON.stringify(methods);
    const zh=localizedApiCatalog(methods,'zh-CN');
    expect(JSON.stringify(methods)).toBe(before);
    expect(localizedApiCatalog(methods,'en')).toBe(methods);
    zh.forEach((spec,index)=>{
      const source=methods[index];
      expect(spec.parameters).toBe(source.parameters);
      expect(spec.example).toBe(source.example);
      const {description:_d,fields:_f,...rest}=spec;
      const {description:_sd,fields:_sf,...original}=source;
      expect(rest).toEqual(original);
    });
  });
  it('translates field help only in the display copy, with an explicit fallback',()=>{
    const sentence='Exact arguments from the App tool request schema or phone.tools.list; validated by the service.';
    const source:Catalog={method:'future.method',description:'Future method',parameters:{type:'object',properties:{args:{description:sentence}}}};
    const [zh]=localizedApiCatalog([source],'zh-CN');
    expect(zh.fields?.properties?.args.description).toContain('参数必须');
    expect(zh.parameters.properties?.args.description).toBe(sentence);
    expect(zh.description).toBe('Future method');
  });
});
