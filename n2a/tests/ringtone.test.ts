import {describe,it,expect,vi} from 'vitest';
import {RingtonePlayer} from '../studio/ringtone';
import type {PhoneState} from '../shared/types';

const phone=(status='ringing',transport='npc',patch:Partial<PhoneState>={}):PhoneState=>({runId:'r',phase:'running',telephony:{calls:[{id:'c',status,number:'123',transport,messages:[]}]},...patch} as PhoneState);
function setup(){const port={start:vi.fn(),stop:vi.fn(),unlock:vi.fn()};return {port,player:new RingtonePlayer(port)};}
describe('phone ringing',()=>{
  it('plays the same outgoing ring for both NPC and real-owner transports without restarting on snapshots',()=>{
    for(const transport of ['npc','twilio-human']){
      const {port,player}=setup();player.sync(phone('ringing',transport));player.sync(phone('ringing',transport));
      expect(port.start).toHaveBeenCalledExactlyOnceWith('outgoing');
      player.sync(phone('connected',transport));expect(port.stop).toHaveBeenCalledTimes(2);
    }
  });
  it('stops for ended/failed/read-only/history states and on teardown',()=>{
    const {port,player}=setup();player.sync(phone());player.sync(phone('ended'));expect(port.stop).toHaveBeenCalledTimes(2);
    player.sync(phone('ringing','npc',{readOnly:true}));player.sync(phone('ringing','npc',{phase:'completed'}));expect(port.start).toHaveBeenCalledTimes(1);
    player.dispose();expect(port.stop).toHaveBeenCalledTimes(3);
  });
  it('keeps ringing while browsing other phone apps and distinguishes an incoming call',()=>{
    const {port,player}=setup(),s=phone();s.telephony!.calls[0].type='incoming';
    player.sync(s);player.sync({...s,phoneApps:{sms:{}}});expect(port.start).toHaveBeenCalledExactlyOnceWith('incoming');
    player.activate();expect(port.unlock).toHaveBeenCalledOnce();
  });
  it('also rings for manual real-phone preview and stops on carrier answer',()=>{
    const {port,player}=setup(),s=phone('ended','npc',{phase:'ready'});
    player.sync(s,{id:'real',status:'ringing'});expect(port.start).toHaveBeenCalledExactlyOnceWith('outgoing');
    player.sync(s,{id:'real',status:'in-progress'});expect(port.stop).toHaveBeenCalledTimes(2);
  });
  it('replaces a previous run ringtone and never revives it from archived snapshots',()=>{
    const {port,player}=setup();player.sync(phone());player.sync(phone('ringing','npc',{runId:'other'}));
    expect(port.start).toHaveBeenCalledTimes(2);player.sync(phone('ringing','npc',{runId:'old',readOnly:true}));expect(port.start).toHaveBeenCalledTimes(2);
  });
  it('does not restart after local hangup while stale ringing snapshots arrive',()=>{
    const {port,player}=setup();player.sync(phone());player.stopCall('c');player.sync(phone());
    expect(port.start).toHaveBeenCalledTimes(1);expect(port.stop).toHaveBeenCalledTimes(2);
  });
});
