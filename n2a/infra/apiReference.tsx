import React from 'react';
import {createRoot} from 'react-dom/client';
import {ApiExplorer} from '../studio/ApiExplorer';
import type {Catalog} from '../shared/types';
import {strings as s} from './res/strings';
import {localizedApiCatalog} from './apiLocale';
import type {DocumentLocale} from './documentLocale';

export async function mountApiReference(element:HTMLElement,locale:DocumentLocale='zh-CN',onRouteChange:()=>void=()=>{}){
  try{
    const response=await fetch('/infra/phone-api-catalog.json');
    if(!response.ok)throw new Error(s.apiLoadFailed);
    const data=await response.json() as {methods:Catalog[];methodCount:number};
    const root=createRoot(element);
    const render=()=>root.render(<ApiExplorer key={location.search} catalog={localizedApiCatalog(data.methods,locale)} mode="docs" initialMethod={new URLSearchParams(location.search).get('method')??undefined} onSelect={method=>{const url=new URL(location.href);url.searchParams.set('method',method);history.replaceState(null,'',url);onRouteChange();}}/>);
    render();window.addEventListener('popstate',()=>{render();onRouteChange();});
  }catch{element.textContent=s.apiLoadFailed;}
}
