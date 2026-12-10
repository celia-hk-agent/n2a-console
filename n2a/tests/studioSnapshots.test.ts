import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {SnapshotPanel} from '../studio/SnapshotPanel';
import type {Detail} from '../shared/types';

const detail=(extra:Record<string,unknown>={})=>({job:{id:'one',engine:'hermes',status:'running'},state:{turns:[]},
  checkpoints:[{seq:7,eventId:'event-3',stage:'before_event',restorable:true}],...extra}) as unknown as Detail;
const render=(data:Detail)=>renderToStaticMarkup(React.createElement(SnapshotPanel,{detail:data,busy:false,onView:()=>{},onRestore:async()=>{}}));

describe('Snapshot restore controls',()=>{
  it('offers restore only for a checkpoint with native state, keeping view available',()=>{
    const html=render(detail({checkpoints:[{seq:7,eventId:'event-3',stage:'before_event',restorable:false}]}));
    expect(html).toContain('查看状态');
    expect(html).toContain('disabled="" title="此快照没有可恢复的 Agent 会话"');
    expect(html).not.toContain('确认回滚');
  });
  it('prevents restore during active Agent work or while a restore is pending',()=>{
    expect(render(detail({state:{turns:[{id:'active',status:'running'}]}}))).toContain('disabled="" title="请等待当前操作结束"');
    const pending=render(detail({state:{turns:[],rollback:{id:'restore',seq:7,status:'queued'}}}));
    expect(pending).toContain('正在恢复环境与 Agent 会话');
    expect(pending).toContain('activity-spinner');
    expect(pending).toContain('disabled=""');
  });
  it('names the restored event in the completion message',()=>{
    const html=render(detail({state:{turns:[],rollback:{id:'restore',seq:7,status:'completed'}}}));
    expect(html).toContain('已回到 event-3 触发前，可手动继续推进。');
  });
});
