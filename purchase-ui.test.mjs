import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from './interactive.mjs';
test('operator purchase walkthrough runs fixture lifecycle over HTTP and cannot accept live receipts',async()=>{
 const s=makeServer();s.listen(0,'127.0.0.1');await once(s,'listening');const base='http://127.0.0.1:'+s.address().port;
 try{
  const html=await(await fetch(base)).text();assert.match(html,/id="purchase-run"/);assert.match(html,/Fixture payment lifecycle/);
  for(const name of ['success','lost-response','wrong-receipt']){
   const r=await fetch(base+'/purchase-demo/'+name,{method:'POST'});assert.equal(r.status,200);const j=await r.json();
   assert.equal(j.mode,'FIXTURE_HSP_LIFECYCLE');assert.equal(j.realPayment,'NOT_EXECUTED');assert.equal(j.networkCalls,0);assert.equal(j.restarted,true);assert.equal(j.result.submitCalls,1);
   assert.equal(j.result.receiptRejected,name==='wrong-receipt');
   assert.equal(j.result.state,name==='wrong-receipt'?'PAYMENT_SAFE':'FINALIZED');
   if(name==='lost-response')assert.deepEqual(j.history.map(x=>x.state),['AWAITING_SUBMISSION_APPROVAL','SUBMISSION_UNKNOWN','PAYMENT_TIMEOUT','FINALIZED']);
  }
  assert.equal((await fetch(base+'/purchase-demo/success',{method:'POST',body:JSON.stringify({mode:'LIVE_HSP_QA',receipt:{status:'payment-finalized'}})})).status,400);
  assert.equal((await fetch(base+'/purchase-demo/success',{method:'POST',headers:{origin:'https://example.invalid'}})).status,403);
  assert.equal((await fetch(base+'/purchase-demo/live',{method:'POST'})).status,404);
 }finally{await new Promise(resolve=>s.close(resolve));}
});
