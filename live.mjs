import {block,rpc,price,HSK_FEED,USDC_FEED} from './hsk-read.mjs';
import {Buyer,payload} from './workflow.mjs';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function consistent(a,b){return !!a&&!!b&&a.number===b.number&&a.hash===b.hash&&a.timestamp===b.timestamp}
export function observe(){const primary=block(),endpoint='https://hashkey.drpc.org';if(rpc('eth_chainId',[],endpoint)!=='0xb1')throw Error('wrong reference chain');
 const ref=rpc('eth_getBlockByNumber',[primary.number,false],endpoint);if(!consistent(primary,ref))throw Error('block disagreement');
 const n=Number(BigInt(primary.number)),now=Math.floor(Date.now()/1000);const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const buyer=new Buyer(':memory:'),results=[];try{for(const feed of [HSK_FEED,USDC_FEED]){const a=price(feed,primary.number),b=price(feed,primary.number,endpoint);for(const tampered of [false,true]){const id=feed.slice(0,8)+(tampered?'-signed-wrong':'-signed-correct');const order={id,source:'official-rpc',payee:'mock-seller',currency:'MOCK',referenceSource:'drpc',maxAge:feed===HSK_FEED?3600:86400,minBlock:n,maxPriceMinor:10};const report={orderId:id,source:order.source,payee:order.payee,currency:order.currency,priceMinor:2,observedAt:a.updated,block:n,data:tampered?String(BigInt(a.answer)+1n):a.answer};report.signature=sign(null,Buffer.from(payload(report)),privateKey).toString('base64');const independent={source:'drpc',at:b.updated,block:n,data:b.answer};results.push({feed,tampered,report,reference:b,baselineSignedAndFresh:now>=report.observedAt&&now-report.observedAt<=order.maxAge&&verify(null,Buffer.from(payload(report)),publicKey,Buffer.from(report.signature,'base64')),decision:buyer.reserve(report,order,independent,publicKey,now,10)});}}}finally{buyer.close()}
 return {mode:'LIVE CHAIN READS + MOCK PURCHASE',at:new Date().toISOString(),block:primary.number,hash:primary.hash,results,limit:'Separate RPC endpoints can share infrastructure; no proof of independent consensus or real payment.'}}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href)console.log(JSON.stringify(observe(),null,2));
