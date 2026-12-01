import manifest from './documentLocales.json';
export type DocumentLocale = 'zh-CN' | 'en';
export const documentLocaleFromQuery = (query:URLSearchParams):DocumentLocale => query.get('lang')==='en'?'en':'zh-CN';
const bySource = new Map(manifest.documents.map(entry => [entry.source,entry]));
const reverse = new Map(manifest.documents.map(entry => [entry.zhCN,entry.source]));
export const translationPaths = new Set(reverse.keys());
export const canonicalDocumentPath = (path:string) => reverse.get(path)??path;
export const documentTranslation = (path:string) => bySource.get(canonicalDocumentPath(path));
export function localizedDocumentPath(path:string,locale:DocumentLocale):string {
  const source=canonicalDocumentPath(path);
  return locale==='zh-CN'?(bySource.get(source)?.zhCN??source):source;
}
/** Only document-reader queries inherit language. App, asset and external URLs do not. */
export function localizedDocumentHref(value:string,locale:DocumentLocale):string {
  if(!value.startsWith('?'))return value;
  const url=new URL(value,'https://docs.invalid/infra.html');
  if(!url.searchParams.has('page')&&!url.searchParams.has('doc'))return value;
  if(locale==='en')url.searchParams.set('lang','en');else url.searchParams.delete('lang');
  return url.search+url.hash;
}
