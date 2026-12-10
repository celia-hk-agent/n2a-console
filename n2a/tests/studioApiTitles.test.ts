import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import catalog from '../public/infra/phone-api-catalog.json';
import titles from '../shared/res/apiTitles.json';
import {toolPresentation,toolRequest} from '../studio/activityModel';
import {RollbackControl} from '../studio/RollbackControl';
import type {PhoneState} from '../shared/types';

describe('API descriptions and rollback controls',()=>{
  it('labels every registered method, keeping the exact method and result visible',()=>{
    expect(Object.keys(titles).sort()).toEqual(catalog.methods.map(m=>m.method).sort());
    for(const spec of catalog.methods){
      const call={name:'n2a_app_'+spec.group,arguments:{request:{method:spec.method,params:{}}},response:{ok:true,data:[]}};
      const view=toolPresentation(call);
      expect(view.title).toMatch(/[\u4e00-\u9fff]/);
      expect(view.method).toBe(spec.method);
      expect(view.status).toBe('success');
    }
  });
  it('preserves underscores in App and resource names in flat tool recordings',()=>{
    expect(toolRequest({name:'mcp__n2a__n2a_file_manager_files_read',arguments:{path:'/sdcard/a.txt'}}).method).toBe('file_manager.files.read');
    expect(toolRequest({name:'n2a_ctrip_flights_change_options_search'}).method).toBe('ctrip.flights.change_options.search');
    expect(toolPresentation({name:'unknown_vendor_tool'}).title).toBe('unknown_vendor_tool');
  });
  it('selects the latest reversible event and disables unsafe boundaries',()=>{
    const state={scenarioRollback:{points:[{eventId:'event-1',index:0},{eventId:'event-2',index:1}],reason:null}} as PhoneState;
    const render=(disabled:boolean)=>renderToStaticMarkup(React.createElement(RollbackControl,{state,disabled,onRollback:async()=>{}}));
    expect(render(false)).toContain('value="event-2" selected=""');
    expect(render(false)).toContain('回退上一步');
    expect(render(true)).toContain('button disabled=""');
    state.scenarioRollback!.reason='有真实电话';
    expect(render(false)).toContain('button disabled=""');
    expect(render(false)).toContain('有真实电话');
  });
});
