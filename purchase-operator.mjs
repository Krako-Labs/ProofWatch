import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {mkdirSync,existsSync,lstatSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PurchaseLedger,openQaGateway,decimalRaw,purchaseSummary,readSavedPurchase} from './hsp-purchase.mjs';
import {captureUsdQuote} from './purchase-quote.mjs';
import {pollPayment,publicStatusText} from './hsp-payment-poll.mjs';

function privateDirectory(value,{create=true}={}){
 if(!value)throw Error('--state private-directory is required');
 const path=resolve(value);
 if(!existsSync(path)&&create)mkdirSync(path,{mode:0o700});
 const st=lstatSync(path);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)throw Error('State directory must be a private real directory (0700)');
 return path;
}
const summary=purchaseSummary;
const commands=new Set(['draft','status','review','confirm','create-order','read-order','prepare','signing-request','finalize','submit','query','watch']);
export async function operate(argv,{connect=openQaGateway,capture=captureUsdQuote,now=()=>Date.now(),pollNow=()=>performance.now(),wait,onObservation=()=>{},onPending=()=>{}}={}){
 const keys=['state','id','stage','approval','recipient','payer','price-usd','max-token-raw','request','signature-file','session-minutes'];
 const {values,positionals}=parseArgs({args:argv,options:Object.fromEntries(keys.map(k=>[k,{type:'string'}])),allowPositionals:true});
 const command=positionals[0];if(positionals.length!==1||!commands.has(command))throw Error('Command: draft | status | review | confirm | create-order | read-order | prepare | signing-request | finalize | submit | query | watch');
 let maxDurationMs;
 if(values['session-minutes']!==undefined){
  if(command!=='watch'||!/^([1-9]\d{0,3})$/.test(values['session-minutes'])||Number(values['session-minutes'])>1440)throw Error('--session-minutes applies only to watch and must be1..1440');
  maxDurationMs=Number(values['session-minutes'])*60000;
 }
 const offline=['status','review'].includes(command);
 const directory=privateDirectory(values.state,{create:!offline});
 if(offline){
  if(command==='review'&&!values.stage)throw Error('--stage is required');
  return readSavedPurchase(join(directory,'purchases.sqlite'),values.id,{stage:command==='review'?values.stage:undefined});
 }
 const saved=['query','watch'].includes(command)?readSavedPurchase(join(directory,'purchases.sqlite'),values.id):null;
 let gateway;
 try{gateway=await connect();}catch(error){
  if(saved)return {...saved,outcome:'QUERY_ERROR',error:{message:publicStatusText(error.message)||'HSP unavailable'},message:'Connection failed. Preserve these IDs; query or resume watch later.'};
  throw error;
 }
 const ledger=new PurchaseLedger(join(directory,'purchases.sqlite'),gateway);
 try{
  if(command==='draft'){
   const cents=decimalRaw(values['price-usd'],2);if(cents<1n||cents>1000000000n)throw Error('USD price outside supported range');
   const input=await capture({directory,request:values.request,payTo:values.recipient,payer:values.payer,priceMinor:Number(cents),maxTokenRaw:values['max-token-raw']});
   const p=ledger.create(input,now());return {...summary(p),review:ledger.review(p.id,'RECIPIENT'),next:'Obtain explicit recipient confirmation, then confirm its exact approval digest.'};
  }
  if(!values.id)throw Error('--id is required');
  const id=values.id;
  if(command==='confirm'){
   if(!values.approval)throw Error('--approval exact digest from review is required');
   return summary(ledger.confirm(id,values.stage,values.approval,now()));
  }
  if(command==='create-order')return summary(await ledger.createOrder(id,now()));
  if(command==='read-order')return summary(await ledger.readOrder(id,now()));
  if(command==='prepare')return {...summary(await ledger.prepare(id,now())),review:ledger.review(id,'SIGN')};
  if(command==='signing-request')return await ledger.signingRequest(id,now());
  if(command==='finalize'){
   const file=values['signature-file'];if(!file)throw Error('--signature-file is required; no private wallet key is accepted');
   const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||st.size>256)throw Error('Signature file must be a private regular file');
   const signature=readFileSync(file,'utf8').trim();
   const result=await ledger.finalize(id,signature,now());return {...summary(result),review:ledger.review(id,'SUBMIT')};
  }
  if(command==='submit')return summary(await ledger.submit(id,now()));
  if(command==='query'){
   try{return summary(await ledger.recover(id));}catch(error){return {...summary(ledger.get(id)),observation:'SAVED_LOCAL_STATE',outcome:'QUERY_ERROR',error:{message:publicStatusText(error.message)||'Query unavailable',...(Number.isSafeInteger(error.code)?{code:error.code}:{})},message:'Query failed. Preserve these IDs and query again; no payment outcome is inferred.'};}
  }
  if(command==='watch'){
   const p=ledger.get(id);if(p.submissionAttempted!==true&&p.paymentProgressObserved!==true&&p.state!=='FINALIZED')throw Error('watch requires a saved submission; use query for pre-submit recovery');
   return await pollPayment({paymentRequestId:p.paymentRequestId,flowId:p.flowId,maxDurationMs,now:pollNow,wait,onObservation,onPending,
    query:async()=>{const result=summary(await ledger.recover(id));return {...result,status:result.paymentStatus};}});
  }
 }finally{ledger.close();}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 try{
  const progress=value=>console.error(JSON.stringify(value));
  const result=await operate(process.argv.slice(2),{onObservation:value=>progress({event:'payment-status',...value}),onPending:value=>progress({event:'payment-pending',...value})});
  console.log(JSON.stringify(result,null,2));if(['QUERY_ERROR','UNKNOWN_STATUS'].includes(result?.outcome))process.exitCode=1;
 }
 catch(e){console.error(e.message);process.exitCode=1;}
}
