import {generateKeyPairSync,createPrivateKey,createPublicKey,sign,randomUUID} from 'node:crypto';
import {existsSync,lstatSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {run} from './intent-purchase.mjs';
import {Buyer,payload} from './workflow.mjs';
import {reserveFeed} from './feed-order.mjs';

export function bindUsdQuote(workflow,{payTo,payer,priceMinor,maxTokenRaw},privateKey,now=Date.now()){
 if(!/^0x[0-9a-f]{40}$/i.test(payTo||'')||!/^0x[0-9a-f]{40}$/i.test(payer||'')||!Number.isSafeInteger(priceMinor)||priceMinor<=0||priceMinor>1000000000)throw Error('Explicit recipient, payer and USD cents required');
 if(!workflow?.publicKey||!/^0x[0-9a-f]{64}$/i.test(workflow.hash||'')||workflow.mode!=='AI INTENT + LIVE HSK READ + MOCK RESERVATION')throw Error('Fresh buyer/seller workflow required');
 const correct=workflow.results?.filter(x=>x.kind==='correct');
 if(correct?.length!==1)throw Error('A single verified report is required');
 const {report,order,reference}=correct[0],buyer=new Buyer(':memory:');
 try{const decision=reserveFeed(buyer,report,order,reference,createPublicKey(workflow.publicKey),Math.floor(now/1000),order.maxPriceMinor);if(decision.action!=='RESERVED_MOCK')throw Error('Source report rejected: '+decision.reason);}finally{buyer.close();}
 const id='usd-data-'+randomUUID(),source='proofwatch-local-data-seller';
 const pricedOrder={...order,id,source,payee:payTo,currency:'USD',maxPriceMinor:priceMinor};
 const pricedReport={...report,orderId:id,source,payee:payTo,currency:'USD',priceMinor};
 pricedReport.signature=sign(null,Buffer.from(payload(pricedReport)),privateKey).toString('base64');
 return {report:pricedReport,order:pricedOrder,reference,sellerKey:createPublicKey(privateKey).export({type:'spki',format:'pem'}),payTo,payer,maxTokenRaw};
}
function sellerKey(directory){
 const path=join(directory,'data-seller-private.pem');
 if(!existsSync(path)){const {privateKey}=generateKeyPairSync('ed25519');writeFileSync(path,privateKey.export({type:'pkcs8',format:'pem'}),{flag:'wx',mode:0o600});}
 const st=lstatSync(path);if(!st.isFile()||st.isSymbolicLink()||(st.mode&0o077)!==0)throw Error('Data seller key must be a private regular file');
 return createPrivateKey(readFileSync(path));
}
export async function captureUsdQuote(options){
 const {directory,request,...terms}=options;
 if(!/^inspect (HSK|USDC)\/USD$/i.test(request||''))throw Error('Request must identify the supported feed');
 const workflow=await run(request);
 return bindUsdQuote(workflow,terms,sellerKey(directory));
}
