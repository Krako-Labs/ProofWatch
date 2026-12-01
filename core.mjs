import {verify} from 'node:crypto';
export function payload(r){return JSON.stringify([r.orderId,r.source,r.observedAt,r.block,r.priceMinor,r.data]);}
export function decide(r,o,key,now){
 if(!Number.isSafeInteger(now)||!Number.isSafeInteger(o.maxAge)||o.maxAge<0||!Number.isSafeInteger(r.observedAt)||r.observedAt>now||now-r.observedAt>o.maxAge||!Number.isSafeInteger(r.block)||!Number.isSafeInteger(o.minBlock)||r.block<o.minBlock)return {action:'REJECT',reason:'freshness'};
 if(r.orderId!==o.id||r.source!==o.source||!Number.isSafeInteger(r.priceMinor)||r.priceMinor<=0||!Number.isSafeInteger(o.maxPriceMinor)||r.priceMinor>o.maxPriceMinor||typeof r.data!=='string'||!r.data.length)return {action:'REJECT',reason:'terms'};
 try{if(!verify(null,Buffer.from(payload(r)),key,Buffer.from(r.signature,'base64')))return {action:'REJECT',reason:'signature'};}catch{return {action:'REJECT',reason:'signature'};}
 return {action:'PAYMENT_PROPOSAL',orderId:o.id,priceMinor:r.priceMinor};
}
