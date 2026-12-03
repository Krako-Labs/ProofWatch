import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {PurchaseLedger,purchaseSummary} from './hsp-purchase.mjs';
import {fixture,approve,toPrepared,toFinalizedMandate} from './hsp-purchase-fixture.mjs';
import {operate} from './purchase-operator.mjs';
const now=Date.parse('2026-12-03T04:10:00Z');

test('approval reviews bind the selected-network gas policy and returned USD total for either fee payer',async()=>{
 for(const gasFeeAdvanced of [false,true]){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);f.state.gasFeeAdvanced=gasFeeAdvanced;
  try{
   const id=await toFinalizedMandate(l,f),review=l.review(id,'SUBMIT');
   assert.equal(review.gasFeeAdvanced,gasFeeAdvanced);assert.equal(review.baseFeeUsd,'0');
   assert.equal(review.paymentTotalUsd,'0.020001');assert.equal(review.tokenTotalRaw,'20001');
   approve(l,id,'SUBMIT',now);await l.submit(id,now);f.state.status='payment-finalized';
   assert.equal((await l.recover(id)).payment,'FIXTURE_FINALIZED');
  }finally{l.close();}
 }
});

test('missing, ambiguous or malformed selected-network gas policy blocks preparation',async()=>{
 for(const change of [
  v=>{v.gas_fee_configs=null;},
  v=>{v.gas_fee_configs.push({...v.gas_fee_configs[0]});},
  v=>{v.gas_fee_configs[0].network='other-network';},
  v=>{v.gas_fee_configs[0].gas_fee_advanced='false';},
 ]){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);f.state.mutate=(name,v)=>{if(name==='get_order')change(v);return v;};
  try{await assert.rejects(toPrepared(l,f),/gas policy/);assert.equal(f.seen.some(x=>x.name==='prepare_payment'),false);}finally{l.close();}
 }
});

test('a changed fee policy before re-preparation is held, and finalized fee contradictions cannot fulfill',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 try{
  const id=await toPrepared(l,f);f.state.gasFeeAdvanced=true;
  await assert.rejects(l.prepare(id,now),/fee policy changed/);assert.equal(f.seen.filter(x=>x.name==='prepare_payment').length,1);
 }finally{l.close();}
 for(const change of [v=>{v.payment.gas_fee_advanced=true;},v=>{v.payment.base_fee='1';},v=>{v.payment.usd_pay_amount='0.020002';}]){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
  try{
   const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);await l.submit(id,now);f.state.status='payment-finalized';
   f.state.mutate=(name,v)=>{if(name==='query_payment')change(v);return v;};
   await assert.rejects(l.recover(id),/gas policy|base fee|USD payer total/);assert.notEqual(l.get(id).state,'FINALIZED');
  }finally{l.close();}
 }
});

test('unsupported ReceiveWithAuthorization is rejected before signing',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 f.state.mutate=(name,v)=>{if(name==='prepare_payment'){
  v.eip712.primaryType='ReceiveWithAuthorization';v.eip712.types.ReceiveWithAuthorization=v.eip712.types.TransferWithAuthorization;delete v.eip712.types.TransferWithAuthorization;
 }return v;};
 try{await assert.rejects(toPrepared(l,f),/Unreviewed EIP-712 type/);assert.equal(f.seen.some(x=>x.name==='finalize_payment'),false);}finally{l.close();}
});

test('unknown status and failed reason are retained without granting fulfillment or losing recovery IDs',async()=>{
 for(const status of ['payment-new-waiting','payment-failed']){
  const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
  try{
   const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);await l.submit(id,now);f.state.status=status;
   f.state.mutate=(name,v)=>{if(name==='query_payment')v.payment.status_reason='Provider says token transfer is pending';return v;};
   const result=await l.recover(id),summary=purchaseSummary(result);
   assert.equal(summary.paymentStatus,status);assert.equal(summary.statusReason,'Provider says token transfer is pending');
   assert.equal(summary.attributionVerified,true);assert.equal(summary.merchantName,'Krako');assert.equal(summary.authorizedTerms.chainId,133);
   assert.equal(summary.authorizedTerms.tokenTotalRaw,'20001');assert.equal(summary.authorizedTerms.payer,f.input.payer);assert.equal(summary.authorizedTerms.recipient,f.input.payTo);
   assert.notEqual(result.state,'FINALIZED');assert.equal(summary.paymentRequestId,result.paymentRequestId);
   assert.equal(result.state,status==='payment-failed'?'PAYMENT_FAILED':'PAYMENT_STATUS_UNKNOWN');
   if(status!=='payment-failed'){f.state.status='payment-finalized';assert.equal((await l.recover(id)).state,'FINALIZED');}
   assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
  }finally{l.close();}
 }
});

async function persistentSubmitted(){
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-rules-')),f=fixture(now),l=new PurchaseLedger(join(directory,'purchases.sqlite'),f.gateway);
 try{const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);await l.submit(id,now);return {directory,f,id};}finally{l.close();}
}
test('operator watch continues beyond10minutes, then verifies the same finalized payment',async()=>{
 const {directory,f,id}=await persistentSubmitted();let clock=0,queries=0;const pending=[];
 f.state.mutate=(name,v)=>{if(name==='query_payment'){const status=++queries<=41?'payment-processing':'payment-finalized';v.status=status;v.payment.status=status;v.payment.tx_signature='0x'+'4'.repeat(64);}return v;};
 try{
  const result=await operate(['watch','--state',directory,'--id',id],{connect:async()=>f.gateway,pollNow:()=>clock,wait:async ms=>{clock+=ms;},onPending:x=>pending.push(x)});
  assert.equal(result.outcome,'STOPPED');assert.equal(result.lastObservation.state,'FINALIZED');assert.equal(queries,42);
  assert.equal(pending.length,1);assert.equal(pending[0].continuing,true);assert.equal(result.elapsedMs,615000);
  const ids=f.seen.filter(x=>x.name==='query_payment').map(x=>x.args.payment_request_id);
  assert.equal(new Set(ids).size,1);assert.equal(ids[0],result.paymentRequestId);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('explicit watch session limit returns pending with original IDs for later resume',async()=>{
 const {directory,f,id}=await persistentSubmitted();let clock=0;f.state.status='payment-timeout';
 try{
  const result=await operate(['watch','--state',directory,'--id',id,'--session-minutes','1'],{connect:async()=>f.gateway,pollNow:()=>clock,wait:async ms=>{clock+=ms;}});
  assert.equal(result.outcome,'PENDING_CONFIRMATION');assert.equal(result.elapsedMs,60000);assert.equal(result.attempts,4);
  assert.equal(result.lastObservation.paymentStatus,'payment-timeout');assert.equal(result.sessionLimitMs,60000);
  f.state.status='payment-finalized';
  const resumed=await operate(['watch','--state',directory,'--id',id],{connect:async()=>f.gateway});
  assert.equal(resumed.lastObservation.state,'FINALIZED');assert.equal(resumed.paymentRequestId,result.paymentRequestId);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('connection and query errors report saved IDs and actual safe error text, never synthetic failed payment',async()=>{
 const {directory,f,id}=await persistentSubmitted();
 try{
  const disconnected=await operate(['watch','--state',directory,'--id',id],{connect:async()=>{throw Error('HSP HTTP503');}});
  assert.equal(disconnected.outcome,'QUERY_ERROR');assert.match(disconnected.error.message,/503/);assert.ok(disconnected.paymentRequestId);
  f.state.mutate=(name,v)=>{if(name==='query_payment')throw Error('HSP HTTP502');return v;};
  const failed=await operate(['query','--state',directory,'--id',id],{connect:async()=>f.gateway});
  assert.equal(failed.outcome,'QUERY_ERROR');assert.match(failed.error.message,/502/);assert.equal(failed.paymentRequestId,disconnected.paymentRequestId);
  assert.notEqual(failed.paymentStatus,'payment-failed');assert.equal(failed.observation,'SAVED_LOCAL_STATE');
  const saved=await operate(['status','--state',directory,'--id',id]);
  assert.match(saved.lastQueryError.message,/502/);assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{rmSync(directory,{recursive:true,force:true});}
});

test('missing and mismatched actual query fields are never filled with authorized terms',async()=>{
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 try{
  const id=await toFinalizedMandate(l,f);approve(l,id,'SUBMIT',now);await l.submit(id,now);f.state.status='payment-processing';
  f.state.mutate=(name,v)=>{if(name==='query_payment'){delete v.payment.payer_address;v.payment.network='different-network';delete v.payment.tx_signature;}return v;};
  const r=purchaseSummary(await l.recover(id));
  assert.equal(r.authorizedTerms.network,'hashkey-testnet');assert.equal(r.authorizedTerms.payer,f.input.payer);
  assert.equal(r.observedPayment.network,'different-network');assert.equal(r.observedPayment.payer,'unavailable');assert.equal(r.observedPayment.transactionHash,'unavailable');
  assert.equal(r.observedPayment.tokenTotalRaw,'unavailable');assert.equal(r.paymentStatus,'payment-processing');assert.notEqual(r.state,'FINALIZED');
 }finally{l.close();}
});
test('legacy records without fee disclosure must refresh the order and approve new terms before signing',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-legacy-')),file=join(directory,'purchase.sqlite'),f=fixture(now);let l=new PurchaseLedger(file,f.gateway);
 try{
  const id=await toPrepared(l,f);approve(l,id,'SIGN',now);l.close();
  const db=new DatabaseSync(file),row=db.prepare('SELECT record FROM proofwatch_purchase WHERE id=?').get(id),p=JSON.parse(row.record);
  delete p.orderTerms;db.prepare('UPDATE proofwatch_purchase SET record=? WHERE id=?').run(JSON.stringify(p),id);db.close();
  l=new PurchaseLedger(file,f.gateway);await assert.rejects(l.signingRequest(id,now),/fee policy unavailable/);
  await assert.rejects(l.prepare(id,now),/fee policy unavailable/);
  const refreshed=await l.readOrder(id,now);assert.equal(refreshed.state,'ORDER_VERIFIED');assert.equal(refreshed.orderTerms.gasFeeAdvanced,false);
  assert.equal(refreshed.prepared,undefined);assert.equal(refreshed.approvals.SIGN,undefined);assert.equal(refreshed.approvals.PAYER,undefined);
  await assert.rejects(l.prepare(id,now),/Payer confirmation/);
  approve(l,id,'PAYER',now);await l.prepare(id,now);await assert.rejects(l.signingRequest(id,now),/signature approval/);
  approve(l,id,'SIGN',now);assert.equal((await l.signingRequest(id,now)).review.gasFeeAdvanced,false);
 }finally{l.close();rmSync(directory,{recursive:true,force:true});}
});

test('a valid five-minute quote arriving after RPC latency uses the response-time clock',async t=>{
 let elapsed=0;t.mock.method(performance,'now',()=>elapsed);
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 f.state.mutate=(name,v)=>{if(name==='prepare_payment'){elapsed=2500;v.quote_expires_at=new Date(now+elapsed+300000).toISOString();}return v;};
 try{
  const id=await toPrepared(l,f);assert.equal(l.get(id).state,'AWAITING_SIGNATURE');assert.equal(Date.parse(l.get(id).prepared.quote_expires_at),now+302500);
 }finally{l.close();}
});
test('data expiring during quote preparation cannot proceed to signing',async t=>{
 let elapsed=0;t.mock.method(performance,'now',()=>elapsed);
 const f=fixture(now),l=new PurchaseLedger(':memory:',f.gateway);
 f.state.mutate=(name,v)=>{if(name==='prepare_payment'){elapsed=121000;v.quote_expires_at=new Date(now+elapsed+300000).toISOString();}return v;};
 try{await assert.rejects(toPrepared(l,f),/data\/cart expired/);assert.equal(f.seen.some(x=>x.name==='finalize_payment'),false);}finally{l.close();}
});
