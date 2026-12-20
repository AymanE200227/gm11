import {test} from 'node:test';
import assert from 'node:assert/strict';
import {huntRosterLoader} from '../web/hunt-roster-loader.js';

test('Roster overlaps setup, coalesces duplicate skins and recovers the original on reset',async()=>{
  const calls=[],delays=[];
  const roster=huntRosterLoader(async id=>{
    calls.push(id);
    if(calls.length===1)throw new TypeError('Failed to fetch');
    return id;
  },{wait:async ms=>delays.push(ms)});
  roster.preload(['classic','rigged-pete','rigged-pete']);
  assert.equal(await roster.request('classic'),'classic');
  assert.deepEqual(calls,['classic','rigged-pete','classic']);
  assert.deepEqual(delays,[300]);
});

test('Roster keeps permanent failures visible and bounds network retries',async()=>{
  for(const [status,count] of [[404,1],[403,1],[503,3],[429,3]]){
    let attempts=0;
    const loader=huntRosterLoader(async()=>{attempts++;throw Object.assign(Error('model'),{response:{status}})},{wait:async()=>{}});
    await assert.rejects(loader.request('classic'),/model/);
    assert.equal(attempts,count);
  }
});
test('Closing a room cancels pending retries',async()=>{
  let requests=0;
  const loader=huntRosterLoader(async()=>{requests++;throw new TypeError('Failed to fetch')},{wait:async()=>loader.dispose()});
  await assert.rejects(loader.request('classic'),{name:'AbortError'});
  assert.equal(requests,1);
});
