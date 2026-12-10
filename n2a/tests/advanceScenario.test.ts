import {expect,it,vi} from 'vitest';
import {advanceScenario} from '../studio/advanceScenario';
it('uses one request when the runtime already advances past skipped events',async()=>{
  const next=vi.fn().mockResolvedValue({outcome:'messaged'}),wait=vi.fn();
  expect(await advanceScenario(next,()=>true,wait)).toEqual({outcome:'messaged'});
  expect(next).toHaveBeenCalledTimes(1);expect(wait).not.toHaveBeenCalled();
});
it('continues a legacy skip chain and its explicit delay within one click',async()=>{
  const next=vi.fn().mockResolvedValueOnce({outcome:'skipped'}).mockResolvedValueOnce({waiting:'delay'})
    .mockResolvedValueOnce({outcome:'skipped'}).mockResolvedValueOnce({outcome:'notified'});
  const wait=vi.fn().mockResolvedValue(undefined);
  expect(await advanceScenario(next,()=>true,wait)).toEqual({outcome:'notified'});
  expect(next).toHaveBeenCalledTimes(4);expect(wait).toHaveBeenCalledTimes(1);
});
it('stops for cancellation, real gates and terminal delivery instead of advancing another event',async()=>{
  for(const waiting of ['agent_turn','user_input','dependencies','events_delivered']){
    const next=vi.fn().mockResolvedValueOnce({outcome:'skipped'}).mockResolvedValueOnce({waiting});
    expect(await advanceScenario(next,()=>true,vi.fn())).toEqual({waiting});
    expect(next).toHaveBeenCalledTimes(2);
  }
  let current=true;
  const next=vi.fn().mockResolvedValueOnce({outcome:'skipped'}).mockResolvedValueOnce({waiting:'delay'});
  await advanceScenario(next,()=>current,async()=>{current=false;});
  expect(next).toHaveBeenCalledTimes(2);
});
it('does not retry an unknown result or failed request',async()=>{
  const next=vi.fn().mockRejectedValue(new Error('unknown delivery'));
  await expect(advanceScenario(next,()=>true,vi.fn())).rejects.toThrow('unknown delivery');
  expect(next).toHaveBeenCalledTimes(1);
});
