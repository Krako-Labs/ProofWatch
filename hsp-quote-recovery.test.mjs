import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PurchaseLedger,purchaseSummary} from './hsp-purchase.mjs';
import {fixture,approve,toFinalizedMandate} from './hsp-purchase-fixture.mjs';
import {operate} from './purchase-operator.mjs';
const now=Date.parse('2026-12-03T04:20:00Z');
function rejectGateway(f){
 f.state.mutate=(name,value)=>{if(name==='submit_payment'){f.state.status='payment-required';return {data:{code:30043,msg:'Quote expired',data:null}};}return value;};
}
async function rejected(l,f){
 const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);rejectGateway(f);
 await assert.rejects(l.submit(id,now),error=>error.code===30043);return id;
}
test('known Gateway30043 survives restart and needs same-order readback plus fresh SIGN/SUBMIT approvals',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-quote-reject-')),file=join(directory,'purchase.sqlite'),f=fixture(now);let l=new PurchaseLedger(file,f.gateway);
 try{
  const id=await rejected(l,f),old=l.get(id).prepared.payment_details_id;
  assert.equal(l.get(id).state,'QUOTE_REJECTED');
  await assert.rejects(l.prepare(id,now));await assert.rejects(l.submit(id,now));assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
  l.close();l=new PurchaseLedger(file,f.gateway);
  const recovered=await l.recover(id);
  assert.equal(recovered.state,'ORDER_VERIFIED');assert.equal(recovered.submissionAttempted,false);assert.equal(recovered.submissionCount,1);
  assert.equal(recovered.prepared,undefined);assert.equal(recovered.finalized,undefined);assert.equal(recovered.approvals.SIGN,undefined);assert.equal(recovered.approvals.SUBMIT,undefined);
  assert.equal(purchaseSummary(recovered).nextAction,'PREPARE_NEW_QUOTE');
  f.state.mutate=null;await l.prepare(id,now+1000);assert.notEqual(l.get(id).prepared.payment_details_id,old);
  await assert.rejects(l.signingRequest(id,now+1000),/signature approval/);approve(l,id,'SIGN',now+1000);
  await l.finalize(id,'0x'+'6'.repeat(130),now+1000);
  await assert.rejects(l.submit(id,now+1000),/submission approval/);approve(l,id,'SUBMIT',now+1000);
  await l.submit(id,now+1000);f.state.status='payment-finalized';assert.equal((await l.recover(id)).payment,'FIXTURE_FINALIZED');
  assert.equal(f.seen.filter(x=>x.name==='create_order').length,1);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,2);
  assert.equal(new Set(f.seen.filter(x=>x.name==='query_payment').map(x=>x.args.payment_request_id)).size,1);
 }finally{l.close();rmSync(directory,{recursive:true,force:true});}
});
test('attribution, transaction evidence or changed stored order prevent a rejected quote reset',async()=>{
 for(const [tool,change] of [
  ['query_payment',v=>{v.attribution_verified=false;}],
  ['query_payment',v=>{v.flow_id='another-flow';}],
  ['query_payment',v=>{v.payment.tx_signature='0x'+'a'.repeat(64);}],
  ['query_payment',v=>{v.payment.request_id='another-submission';}],
  ['get_order',v=>{v.status='payment-processing';}],
  ['get_order',v=>{v.cartmandate.contents.unapproved='changed';}],
  ['get_order',v=>{v.gas_fee_configs[0].gas_fee_advanced=true;}],
 ]){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
  try{
   const id=await rejected(l,f);f.state.mutate=(name,v)=>{if(name===tool)change(v);return v;};
   await assert.rejects(l.recover(id));assert.equal(l.get(id).state,'QUOTE_REJECTED');assert.equal(l.get(id).submissionAttempted,true);
   await assert.rejects(l.prepare(id,now));assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
  }finally{l.close();}
 }
});
test('an accepted or pending observation after a rejection remains query-only even if payment-required appears later',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 try{
  const id=await rejected(l,f);f.state.mutate=null;f.state.status='payment-processing';
  assert.equal((await l.recover(id)).state,'PAYMENT_PENDING');
  f.state.status='payment-required';assert.equal((await l.recover(id)).state,'PAYMENT_PENDING');
  assert.equal(l.get(id).submissionAttempted,true);await assert.rejects(l.prepare(id,now));
  assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{l.close();}
});
test('generic JSON-RPC30043, text, wrong shapes and other Gateway errors never enable re-preparation',async()=>{
 const cases=[
  ()=>{throw Object.assign(Error('Quote expired'),{code:30043,source:'JSON_RPC_ERROR'});},
  ()=>({data:{code:'30043',msg:'expired',data:null}}),
  ()=>({data:'Gateway code30043'}),
  ()=>({data:{result:{code:30043,msg:'expired',data:null}}}),
  ()=>({data:{code:10002,msg:'Unauthorized',data:null}}),
 ];
 for(const outcome of cases){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
  try{
   const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);
   f.state.mutate=(name,v)=>{if(name==='submit_payment'){f.state.status='payment-required';return outcome();}return v;};
   try{await l.submit(id,now);}catch{}
   assert.notEqual(l.get(id).state,'QUOTE_REJECTED');
   f.state.mutate=null;assert.equal((await l.recover(id)).state,'PAYMENT_PENDING');
   await assert.rejects(l.prepare(id,now));assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
  }finally{l.close();}
 }
});
test('a fresh prepare may not reuse a rejected payment_details_id',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 try{
  const id=await rejected(l,f),old=structuredClone(l.get(id).prepared);await l.recover(id);
  f.state.mutate=(name,v)=>name==='prepare_payment'?old:v;
  await assert.rejects(l.prepare(id,now+1000),/must not be reused/);
  assert.equal(l.get(id).approvals.SIGN,undefined);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{l.close();}
});
test('watch pauses after verified rejection reconciliation instead of retrying or reporting a payment failure',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-watch-reject-')),f=fixture(now),l=new PurchaseLedger(join(directory,'purchases.sqlite'),f.gateway);let id;
 try{id=await rejected(l,f);}finally{l.close();}
 try{
  const result=await operate(['watch','--state',directory,'--id',id],{connect:async()=>f.gateway});
  assert.equal(result.outcome,'REPREPARATION_REQUIRED');assert.equal(result.lastObservation.paymentStatus,'payment-required');
  assert.equal(result.attempts,1);assert.equal(f.seen.filter(x=>x.name==='prepare_payment').length,1);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('payment progress after rejection reconciliation blocks the fresh prepare write and returns to query-only',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 try{
  const id=await rejected(l,f);await l.recover(id);f.state.mutate=null;f.state.status='payment-processing';
  await assert.rejects(l.prepare(id,now+1000),/query only/);
  assert.equal(l.get(id).state,'PAYMENT_PENDING');assert.equal(l.get(id).paymentProgressObserved,true);assert.equal(l.get(id).lastOrderStatus,'payment-processing');
  assert.equal(f.seen.filter(x=>x.name==='prepare_payment').length,1);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
  f.state.status='payment-required';assert.equal((await l.recover(id)).state,'PAYMENT_PENDING');
  await assert.rejects(l.prepare(id,now+1000));assert.equal(f.seen.filter(x=>x.name==='prepare_payment').length,1);
 }finally{l.close();}
});
