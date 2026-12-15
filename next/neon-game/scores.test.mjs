import test from 'node:test';
import assert from 'node:assert/strict';
const store=new Map([['pm.cid','existing-player-id']]);
globalThis.localStorage={getItem:k=>store.get(k)??null,
  setItem:(k,v)=>store.set(k,v)};
globalThis.location={search:''};
const scores=await import('./scores.js');

test('progress is separate, anonymous player identity is preserved',()=>{
  assert.equal(scores.clientId(),'existing-player-id');
  scores.record('line',3);scores.record('line',1);
  assert.equal(scores.bestOf('line'),1);
  assert.deepEqual(scores.localCounts('line'),{1:1,3:1});
  assert.equal(store.has('pm.lv.line'),false);
  assert.equal(store.has('bt-neon.lv.line'),true);
});
test('medals preserve the current thresholds',()=>{
  assert.deepEqual([1,2,4,5].map(n=>scores.medalFor(n,1)),
    ['diamond','gold','silver','bronze']);
});
test('transport posts the actual steps and falls back offline',async()=>{
  const requests=[];
  globalThis.fetch=async(url,init)=>{
    requests.push({url,init});
    const json=url.includes('gist.') ? {} : url.endsWith('/solve')
      ? {ok:true} : {total:4,counts:{1:2,3:2}};
    return {ok:true,json:async()=>json};
  };
  const moves=[[3,3,1]];
  const h=await scores.submitSolve('line',moves);
  assert.equal(h.total,4);assert.equal(h.self,true);
  const post=requests.find(r=>r.init.method==='POST');
  assert.deepEqual(JSON.parse(post.init.body),
    {level:'line',moves,cid:'existing-player-id',v:1});
  globalThis.fetch=async()=>{throw new Error('offline test fixture');};
  assert.equal(await scores.submitSolve('line',moves),null);
  assert.equal(scores.bestOf('line'),1);
});
