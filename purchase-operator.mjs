import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {mkdirSync,existsSync,lstatSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PurchaseLedger,openQaGateway,decimalRaw} from './hsp-purchase.mjs';
import {captureUsdQuote} from './purchase-quote.mjs';

function privateDirectory(value){
 if(!value)throw Error('--state private-directory is required');
 const path=resolve(value);
 if(!existsSync(path))mkdirSync(path,{mode:0o700});
 const st=lstatSync(path);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)throw Error('State directory must be a private real directory (0700)');
 return path;
}
function summary(p){return {id:p.id,mode:p.mode,state:p.state,payment:p.payment,flowId:p.flowId,paymentRequestId:p.paymentRequestId,proofDigest:p.proofDigest,usdPrice:p.usdPrice,expiresAt:new Date(p.expiresAt).toISOString(),tokenTotalRaw:p.prepared?.token_total_raw,quoteExpiresAt:p.prepared?.quote_expires_at};}
const commands=new Set(['draft','status','review','confirm','create-order','read-order','prepare','signing-request','finalize','submit','query']);
export async function operate(argv,{connect=openQaGateway,capture=captureUsdQuote,now=()=>Date.now()}={}){
 const keys=['state','id','stage','approval','recipient','payer','price-usd','max-token-raw','request','signature-file'];
 const {values,positionals}=parseArgs({args:argv,options:Object.fromEntries(keys.map(k=>[k,{type:'string'}])),allowPositionals:true});
 const command=positionals[0];if(positionals.length!==1||!commands.has(command))throw Error('Command: draft | status | review | confirm | create-order | read-order | prepare | signing-request | finalize | submit | query');
 const directory=privateDirectory(values.state);
 const gateway=await connect(),ledger=new PurchaseLedger(join(directory,'purchases.sqlite'),gateway);
 try{
  if(command==='draft'){
   const cents=decimalRaw(values['price-usd'],2);if(cents<1n||cents>1000000000n)throw Error('USD price outside supported range');
   const input=await capture({directory,request:values.request,payTo:values.recipient,payer:values.payer,priceMinor:Number(cents),maxTokenRaw:values['max-token-raw']});
   const p=ledger.create(input,now());return {...summary(p),review:ledger.review(p.id,'RECIPIENT'),next:'Obtain explicit recipient confirmation, then confirm its exact approval digest.'};
  }
  if(!values.id)throw Error('--id is required');
  const id=values.id;
  if(command==='status')return summary(ledger.get(id));
  if(command==='review')return ledger.review(id,values.stage);
  if(command==='confirm'){
   if(!values.approval)throw Error('--approval exact digest from review is required');
   return summary(ledger.confirm(id,values.stage,values.approval,now()));
  }
  if(command==='create-order')return summary(await ledger.createOrder(id,now()));
  if(command==='read-order')return summary(await ledger.readOrder(id,now()));
  if(command==='prepare')return {...summary(await ledger.prepare(id,now())),review:ledger.review(id,'SIGN')};
  if(command==='signing-request')return ledger.signingRequest(id,now());
  if(command==='finalize'){
   const file=values['signature-file'];if(!file)throw Error('--signature-file is required; no private wallet key is accepted');
   const st=lstatSync(file);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0||st.size>256)throw Error('Signature file must be a private regular file');
   const signature=readFileSync(file,'utf8').trim();
   const result=await ledger.finalize(id,signature,now());return {...summary(result),review:ledger.review(id,'SUBMIT')};
  }
  if(command==='submit')return summary(await ledger.submit(id,now()));
  if(command==='query')return summary(await ledger.recover(id));
 }finally{ledger.close();}
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){
 try{console.log(JSON.stringify(await operate(process.argv.slice(2)),null,2));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
