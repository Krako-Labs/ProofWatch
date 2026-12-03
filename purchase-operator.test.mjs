import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateKeyPairSync,sign} from 'node:crypto';
import {operate} from './purchase-operator.mjs';
import {fixture} from './hsp-purchase-fixture.mjs';
import {bindUsdQuote} from './purchase-quote.mjs';
import {payload} from './workflow.mjs';
const now=Date.parse('2026-12-03T00:00:00Z');
test('operator CLI requires exact stage approvals and does not print stored signed mandate',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-operator-')),f=fixture(now),options={connect:async()=>f.gateway,capture:async()=>f.input,now:()=>now};
 const command=async(name,args=[])=>operate([name,'--state',directory,...args],options);
 try{
  const p=await command('draft',['--request','inspect HSK/USD','--recipient',f.input.payTo,'--payer',f.input.payer,'--price-usd','0.02','--max-token-raw','25000']),id=p.id;
  await assert.rejects(command('create-order',['--id',id]),/confirmation/);
  for(const [stage,next] of [['RECIPIENT','create-order'],['PAYER','prepare'],['SIGN','signing-request']]){
   const r=await command('review',['--id',id,'--stage',stage]);await command('confirm',['--id',id,'--stage',stage,'--approval',r.approvalDigest]);
   await command(next,['--id',id]);if(stage==='RECIPIENT')await command('read-order',['--id',id]);
  }
  const file=join(directory,'wallet-signature.txt');writeFileSync(file,'0x'+'5'.repeat(130),{mode:0o600});
  const finalized=await command('finalize',['--id',id,'--signature-file',file]);
  assert.doesNotMatch(JSON.stringify(finalized),/user_authorization|fixture.user.authorization|payment_mandate_json/);
  await assert.rejects(command('submit',['--id',id]),/submission approval/);
  await command('confirm',['--id',id,'--stage','SUBMIT','--approval',finalized.review.approvalDigest]);
  await command('submit',['--id',id]);f.state.status='payment-finalized';
  const done=await command('query',['--id',id]);assert.equal(done.payment,'FIXTURE_FINALIZED');
  assert.equal(f.seen.filter(x=>x.name==='submit_payment').length,1);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
test('USD adapter re-verifies source signature and binds actual recipient before local seller signing',()=>{
 const f=fixture(now),source=f.input,{privateKey,publicKey}=generateKeyPairSync('ed25519');
 const sourceReport={...source.report,currency:'MOCK',payee:'mock-seller'},sourceOrder={...source.order,currency:'MOCK',payee:'mock-seller'};
 sourceReport.signature=sign(null,Buffer.from(payload(sourceReport)),privateKey).toString('base64');
 const workflow={mode:'AI INTENT + LIVE HSK READ + MOCK RESERVATION',hash:'0x'+'a'.repeat(64),publicKey:publicKey.export({type:'spki',format:'pem'}),results:[{kind:'correct',report:sourceReport,order:sourceOrder,reference:source.reference}]};
 const seller=generateKeyPairSync('ed25519'),terms={payTo:source.payTo,payer:source.payer,priceMinor:2,maxTokenRaw:'25000'};
 const p=bindUsdQuote(workflow,terms,seller.privateKey,now);assert.equal(p.report.currency,'USD');assert.equal(p.report.payee,terms.payTo);assert.equal(p.report.priceMinor,2);assert.notEqual(p.report.signature,sourceReport.signature);
 sourceReport.data='forged';assert.throws(()=>bindUsdQuote(workflow,terms,seller.privateKey,now),/rejected/);
});

test('saved status and review remain available during an HSP outage without changing the database',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-offline-')),f=fixture(now);
 try{
  const p=await operate(['draft','--state',directory,'--request','HSK/USD','--recipient',f.input.payTo,'--payer',f.input.payer,'--price-usd','0.02','--max-token-raw','25000'],{connect:async()=>f.gateway,capture:async()=>f.input,now:()=>now});
  const file=join(directory,'purchases.sqlite'),before=readFileSync(file);let connections=0;
  const options={connect:async()=>{connections++;throw Error('HSP unavailable');}};
  const status=await operate(['status','--state',directory,'--id',p.id],options);
  const review=await operate(['review','--state',directory,'--id',p.id,'--stage','RECIPIENT'],options);
  assert.equal(connections,0);assert.equal(status.observation,'SAVED_LOCAL_STATE');assert.equal(status.mode,'FIXTURE_ONLY');
  assert.equal(status.paymentRequestId,p.paymentRequestId);assert.equal(review.approvalDigest,p.review.approvalDigest);
  assert.doesNotMatch(JSON.stringify({status,review}),/payment_mandate_json|user_authorization/);
  assert.deepEqual(readFileSync(file),before);
  await assert.rejects(operate(['status','--state',directory,'--id','missing'],options),/Unknown purchase/);
  await assert.rejects(operate(['review','--state',directory,'--id',p.id],options),/stage/);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
test('offline status does not create an empty state directory or database',async()=>{
 const directory=mkdtempSync(join(tmpdir(),'proofwatch-absent-')),absent=join(directory,'absent');
 try{
  await assert.rejects(operate(['status','--state',absent,'--id','missing'],{connect:async()=>{throw Error('must not connect');}}),/ENOENT/);
  assert.equal(existsSync(absent),false);
 }finally{rmSync(directory,{recursive:true,force:true});}
});
