import React from 'react';
import {emptyValue,schemaConstraints,schemaType} from '../shared/apiSchema';
import type {JsonSchema} from '../shared/apiSchema';
import {strings as s} from '../shared/res/strings';

export function ApiFields({schema,value,onChange,path='params'}:{schema:JsonSchema;value:unknown;onChange:(value:unknown)=>void;path?:string}){
  if(schema.oneOf){
    const index=Math.max(0,schema.oneOf.findIndex(choice=>choice.properties?.method?.enum?.includes((value as {method?:string})?.method)));
    return <div><label>{s.apiVariant}<select aria-label={path+' variant'} value={index} onChange={e=>onChange(emptyValue(schema.oneOf![Number(e.target.value)]))}>{schema.oneOf.map((choice,i)=><option key={i} value={i}>{String(choice.properties?.method?.enum?.[0]??i+1)}</option>)}</select></label><ApiFields schema={schema.oneOf[index]} value={value} onChange={onChange} path={path}/></div>;
  }
  const type=Array.isArray(schema.type)?schema.type.find(kind=>kind!=='null'):schema.type;
  if(type==='object'||schema.properties){
    const object=(value&&typeof value==='object'&&!Array.isArray(value)?value:{}) as Record<string,unknown>;
    const fields=Object.entries(schema.properties??{});
    if(!fields.length)return <p className="api-help">{s.apiNoFields}</p>;
    return <div className="api-fields">{fields.map(([key,field])=>{
      const required=!!schema.required?.includes(key),included=Object.prototype.hasOwnProperty.call(object,key),name=path+'.'+key;
      const update=(next:unknown)=>{const result={...object};if(next===undefined)delete result[key];else result[key]=next;onChange(result);};
      return <fieldset className="api-field" key={key}><legend><code>{key}</code> <span>{required?s.apiRequired:s.apiOptional} · {schemaType(field)}</span></legend>
        <p className="api-help">{field.description}</p>
        {!required&&<label className="api-include"><input type="checkbox" checked={included} aria-label={s.apiInclude+' '+name} onChange={e=>update(e.target.checked?emptyValue(field):undefined)}/>{s.apiInclude}</label>}
        {(required||included)&&<ApiFields schema={field} value={object[key]} onChange={update} path={name}/>}
        {schemaConstraints(field)&&<small className="api-constraints">{schemaConstraints(field)}</small>}
      </fieldset>;
    })}</div>;
  }
  if(type==='array'){
    const array=Array.isArray(value)?value:[];
    return <div className="api-array">{array.map((item,index)=><fieldset key={index}><legend>{path}[{index}]</legend><ApiFields schema={schema.items??{}} value={item} path={`${path}[${index}]`} onChange={next=>onChange(array.map((old,i)=>i===index?next:old))}/><button type="button" onClick={()=>onChange(array.filter((_,i)=>i!==index))}>{s.apiRemoveItem}</button></fieldset>)}<button type="button" disabled={schema.maxItems!==undefined&&array.length>=schema.maxItems} onClick={()=>onChange([...array,emptyValue(schema.items??{})])}>{s.apiAddItem}</button></div>;
  }
  const nullable=Array.isArray(schema.type)&&schema.type.includes('null');
  return <div className="api-value">
    {nullable&&<label className="api-include"><input type="checkbox" aria-label={path+' null'} checked={value===null} onChange={e=>onChange(e.target.checked?null:emptyValue(schema))}/>null</label>}
    {value!==null&&(schema.enum?<select aria-label={path} value={value===undefined?'':JSON.stringify(value)} onChange={e=>onChange(e.target.value===''?undefined:JSON.parse(e.target.value))}><option value="">{s.apiChoose}</option>{schema.enum.map(option=><option key={JSON.stringify(option)} value={JSON.stringify(option)}>{String(option)}</option>)}</select>
      :type==='boolean'?<select aria-label={path} value={value===undefined?'':String(value)} onChange={e=>onChange(e.target.value===''?undefined:e.target.value==='true')}><option value="">{s.apiChoose}</option><option value="true">true</option><option value="false">false</option></select>
      :type==='number'||type==='integer'?<input aria-label={path} type="number" min={schema.minimum} max={schema.maximum} step={type==='integer'?1:'any'} value={value===undefined?'':String(value)} onChange={e=>onChange(e.target.value===''?undefined:Number(e.target.value))}/>
      :<textarea aria-label={path} rows={2} value={String(value??'')} maxLength={schema.maxLength} placeholder={schema.format??path} onChange={e=>onChange(e.target.value)}/>)}
  </div>;
}

export function ApiParameterDocs({schema,path=''}:{schema:JsonSchema;path?:string}){
  const fields=Object.entries(schema.properties??{});
  return <div className="api-parameter-docs">{!fields.length&&<p>{s.apiNoFields}</p>}{fields.map(([key,field])=><section key={key} className="api-field-doc"><strong><code>{path+key}</code></strong><span> · {schema.required?.includes(key)?s.apiRequired:s.apiOptional} · {schemaType(field)}</span><p>{field.description}</p><small className="api-constraints">{schemaConstraints(field)}</small>
    {field.properties&&<details><summary>{s.apiNestedFields}</summary><ApiParameterDocs schema={field} path={path+key+'.'}/></details>}
    {field.items&&<details><summary>{s.apiArrayItem} · {schemaType(field.items)}</summary>{field.items.properties?<ApiParameterDocs schema={field.items} path={path+key+'[].'}/>:<pre>{JSON.stringify(field.items,null,2)}</pre>}</details>}
    {field.oneOf&&<details><summary>{s.apiVariant}</summary>{field.oneOf.map((choice,index)=><ApiParameterDocs key={index} schema={choice} path={path+key+`[${index}].`}/>)}</details>}
  </section>)}</div>;
}
