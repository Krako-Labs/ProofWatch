import {Buyer,payload} from './workflow.mjs';
import {sign,verify,generateKeyPairSync} from 'node:crypto';
const reject=reason=>({action:'REJECT',reason,mode:'SIMULATION'});
// Include the exact request in signed data, not just an amount or price.
export const dataFor=(feed,chain,block,answer)=>JSON.stringify([feed,chain,block,String(answer)]);
export function reserveFeed(b,r,o,ref,key,now,budget){
 if(!o||!ref||!r||typeof o.feed!=='string'||!o.feed||o.chain!==177||r.block!==o.block||ref.block!==o.block||ref.feed!==o.feed||ref.chain!==o.chain)return reject('request-binding');
 let value;try{value=JSON.parse(r.data);if(!Array.isArray(value)||value.length!==4||value[0]!==o.feed||value[1]!==o.chain||value[2]!==o.block||!/^\d+$/.test(value[3])||BigInt(value[3])<=0n||r.data!==dataFor(o.feed,o.chain,o.block,value[3]))return reject('request-binding')}catch{return reject('request-binding')}
 return b.reserve(r,o,{...ref,data:dataFor(ref.feed,ref.chain,ref.block,ref.answer)},key,now,budget);
}
export function compare(){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519'),b=new Buyer(':memory:');
 try{return ['correct','wrong-feed-same-value','wrong-block','false-value'].map((kind,i)=>{
 const o={id:String(i),source:'seller',payee:'mock-seller',currency:'MOCK',referenceSource:'ref',maxAge:5,minBlock:99,maxPriceMinor:10,feed:'HSK/USD',chain:177,block:100};
 const ref={source:'ref',at:99,block:100,feed:o.feed,chain:177,answer:'1000'};
 const r={orderId:o.id,source:o.source,payee:o.payee,currency:o.currency,priceMinor:2,observedAt:99,block:kind==='wrong-block'?101:100,data:dataFor(kind==='wrong-feed-same-value'?'USDC/USD':o.feed,177,kind==='wrong-block'?101:100,kind==='false-value'?'1001':'1000')};
 r.signature=sign(null,Buffer.from(payload(r)),privateKey).toString('base64');
 const baseline=verify(null,Buffer.from(payload(r)),publicKey,Buffer.from(r.signature,'base64'))&&100-r.observedAt<=o.maxAge;
 return {kind,baseline,decision:reserveFeed(b,r,o,ref,publicKey,100,10),order:o,report:r,reference:ref,publicKey:publicKey.export({type:'spki',format:'pem'})};
 })}finally{b.close()}
}
