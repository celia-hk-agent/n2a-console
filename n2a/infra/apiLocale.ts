import descriptions from './res/api-descriptions.zh-CN.json';
import fieldDescriptions from './res/api-field-descriptions.zh-CN.json';
import type {Catalog} from '../shared/types';
import type {JsonSchema} from '../shared/apiSchema';
import type {DocumentLocale} from './documentLocale';
const copy=(schema:JsonSchema):JsonSchema=>{
  const out=structuredClone(schema);
  const visit=(value:unknown):void=>{
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){value.forEach(visit);return;}
    const entry=value as Record<string,unknown>;
    if(typeof entry.description==='string')entry.description=(fieldDescriptions as Record<string,string>)[entry.description]??entry.description;
    Object.values(entry).forEach(visit);
  };
  visit(out);return out;
};
/** Human-readable documentation only. Keep executable schemas, examples and authority unchanged. */
export function localizedApiCatalog(catalog:Catalog[],locale:DocumentLocale):Catalog[]{
  if(locale==='en')return catalog;
  return catalog.map(spec=>({...spec,description:(descriptions as Record<string,string>)[spec.method]??spec.description,fields:copy(spec.fields??spec.parameters)}));
}
