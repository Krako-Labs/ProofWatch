import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PurchaseLedger} from './hsp-purchase.mjs';
import {fixture,approve,toFinalizedMandate} from './hsp-purchase-fixture.mjs';

// This endpoint is permanently fixture-only. It never accepts payment JSON or approvals.
export async function runPurchaseDemo(scenario){
 if(!['success','lost-response','wrong-receipt'].includes(scenario))throw Error('Unknown purchase scenario');
 const now=Date.now(),f=fixture(now),directory=mkdtempSync(join(tmpdir(),'proofwatch-demo-')),database=join(directory,'purchase.sqlite');
 let ledger=new PurchaseLedger(database,f.gateway);const history=[];
 const record=p=>history.push({state:p.state,payment:p.payment});
 try{
  const id=await toFinalizedMandate(ledger,f);record(ledger.get(id));approve(ledger,id,'SUBMIT',now);
  if(scenario==='lost-response')f.state.submitError=true;
  try{record(await ledger.submit(id,now));}catch{record(ledger.get(id));}
  ledger.close();ledger=new PurchaseLedger(database,f.gateway);
  f.state.status=scenario==='lost-response'?'payment-timeout':'payment-safe';record(await ledger.recover(id));
  f.state.status='payment-finalized';
  if(scenario==='wrong-receipt')f.state.mutate=(name,value)=>{if(name==='query_payment')value.payment.amount='0.020002';return value;};
  let rejected=false;try{record(await ledger.recover(id));}catch{rejected=true;record(ledger.get(id));}
  const end=ledger.get(id);
  return {mode:'FIXTURE_HSP_LIFECYCLE',scenario,restarted:true,networkCalls:0,realPayment:'NOT_EXECUTED',history,
   result:{state:end.state,payment:end.payment,receiptRejected:rejected,submitCalls:f.seen.filter(x=>x.name==='submit_payment').length},
   note:'Real purchase code and SQLite restart; signed data, wallet signature and HSP responses are fixtures. No live order or payment.'};
 }finally{ledger.close();rmSync(directory,{recursive:true,force:true});}
}
