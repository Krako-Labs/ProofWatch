import {createHash,randomUUID} from 'node:crypto';
import {check} from './hsp-readiness.mjs';
import {run} from './intent-purchase.mjs';
import {pathToFileURL} from 'node:url';
// A local preview, deliberately not a create_order payload. Recipient and amount are not approved.
export function preview(workflow,config,now=Date.now()){
 const hold=reason=>({mode:'LOCAL_CART_PREVIEW_ONLY',status:'HOLD',reason,payment:'NOT_EXECUTED'});
 if(config?.chainId!==133||config.network!=='hashkey-testnet'||config.paymentStatus!=='NOT_EXECUTED'||!Number.isSafeInteger(now)||Date.parse(config.at)>now||now-Date.parse(config.at)>60000||!Number.isFinite(Date.parse(config.at)))return hold('QA config unavailable or stale');
 const tokens=Array.isArray(config.tokens)?config.tokens.filter(t=>t?.symbol==='USDC'&&t.protocol==='eip3009'&&t.decimals===6&&typeof t.address==='string'&&/^0x[0-9a-f]{40}$/i.test(t.address)):[];
 const token=tokens.length===1?tokens[0]:null;
 const p=workflow?.results?.find(r=>r.kind==='correct'&&r.decision?.action==='RESERVED_MOCK');
 if(!token||!p||!/^0x[0-9a-f]{64}$/i.test(workflow.hash||'')||p.report?.data!==JSON.stringify([p.order?.feed,177,p.order?.block,p.reference?.answer])||p.report.block!==p.order.block||!Number.isSafeInteger(p.report.observedAt)||!Number.isSafeInteger(p.order.maxAge)||p.report.observedAt>Math.floor(now/1000)||Math.floor(now/1000)-p.report.observedAt>p.order.maxAge)return hold('verified local proof absent or stale');
 const digest=createHash('sha256').update(JSON.stringify([workflow.hash,p.report,p.reference,p.order])).digest('hex');
 const id='proofwatch-'+randomUUID();
 return {mode:'LOCAL_CART_PREVIEW_ONLY',status:'AWAITING_RECIPIENT_CONFIRMATION',merchant:'Krako',orderId:id,paymentRequestId:id+'-pay',proofDigest:digest,item:'Oracle data verification '+digest,chainId:133,network:config.network,token:token.symbol,contract:token.address,protocol:token.protocol,recipient:null,payer:null,amountUSD:null,expiresAt:new Date(now+120000).toISOString(),payment:'NOT_EXECUTED',note:'Not a signed merchant mandate or live order. Local mock reservation is not settlement.'};
}
if(import.meta.url===pathToFileURL(process.argv[1]||'').href){const w=await run('inspect USDC/USD');const c=await check();console.log(JSON.stringify(preview(w,c),null,2))}
