import {describe,it,expect} from 'vitest';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ApiFields,ApiParameterDocs} from '../studio/ApiFields';
import {ApiExplorer,apiExample} from '../studio/ApiExplorer';
import {validateParameters,emptyValue,apiGroups} from '../shared/apiSchema';
import type {Catalog} from '../shared/types';
import data from '../public/infra/phone-api-catalog.json';
const catalog=data.methods as Catalog[];

describe('API fields and references',()=>{
  it('validates every generated request using the frontend validator',()=>{
    for(const spec of catalog)expect(validateParameters(spec.parameters,spec.example),spec.method).toEqual([]);
  });
  it('shows each field including nested patches with required and optional controls',()=>{
    const spec=catalog.find(x=>x.method==='calendar.events.update')!;
    const html=renderToStaticMarkup(React.createElement(ApiFields,{schema:spec.fields!,value:apiExample(spec),onChange:()=>{}}));
    for(const field of Object.keys(spec.parameters.properties!))expect(html).toContain('<code>'+field+'</code>');
    expect(html).toContain('params.patch');
    expect(html).toContain('checkbox');
    const docs=renderToStaticMarkup(React.createElement(ApiParameterDocs,{schema:spec.fields!}));
    expect(docs).toContain('patch.startAt');
  });
  it('preserves false, zero and null while detecting required, unknown and nested fields',()=>{
    const schema={type:'object',additionalProperties:false,properties:{flag:{type:'boolean'},count:{type:'integer',minimum:0},nullable:{type:['number','null']},patch:{type:'object',minProperties:1,properties:{name:{type:'string',minLength:1}},additionalProperties:false}},required:['flag']};
    expect(validateParameters(schema,{flag:false,count:0,nullable:null,patch:{name:'x'}})).toEqual([]);
    expect(validateParameters(schema,{})).toContain('params.flag: required');
    expect(validateParameters(schema,{flag:false,patch:{}})).toContain('params.patch: minProperties 1');
    expect(validateParameters(schema,{flag:false,extra:1})).toContain('params.extra: unknown field');
    expect(emptyValue({type:'integer',minimum:1})).toBe(1);
    expect(emptyValue({type:'object',properties:{method:{enum:['example.write']}},required:['method']})).toEqual({method:'example.write'});
  });
  it('groups methods once and links directly to the selected API',()=>{
    const groups=apiGroups(catalog);
    expect(groups[0].id).toBe('system');
    expect(groups.flatMap(g=>g.items).length).toBe(catalog.length);
    const html=renderToStaticMarkup(React.createElement(ApiExplorer,{catalog,initialMethod:'wechat.messages.send'}));
    expect(html).toContain('/infra.html?page=api&amp;method=wechat.messages.send');
    expect(html).toContain('params.wxid');
    expect(html).toContain('params.content');
    expect(html).toContain('disabled=""');
  });
});
