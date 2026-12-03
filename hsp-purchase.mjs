import {createHash,createPublicKey,randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {chmodSync,closeSync,existsSync,lstatSync,openSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {Buyer} from './workflow.mjs';
import {reserveFeed} from './feed-order.mjs';
import {validate} from './hsp-readiness.mjs';
import {readQaTokenBalance} from './qa-token-balance.mjs';
import {hspRpcResult} from './hsp-rpc-response.mjs';
import {HSP_PAYMENT_STATUSES,publicStatusText} from './hsp-payment-poll.mjs';
import {gatewaySubmissionError} from './hsp-gateway-result.mjs';

const endpoint='https://mcp-qa.hashkeymerchant.com/';
const nativeFetch=globalThis.fetch.bind(globalThis);
const adapters=new WeakMap();
const clone=x=>JSON.parse(JSON.stringify(x));
const sorted=x=>Array.isArray(x)?x.map(sorted):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sorted(x[k])])):x;
export const canonical=x=>JSON.stringify(sorted(x));
const hash=x=>createHash('sha256').update(canonical(x)).digest('hex');
const ensure=(ok,message)=>{if(!ok)throw Error(message);};
const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0{40}$/i.test(x);
const same=(a,b)=>address(a)&&address(b)&&a.toLowerCase()===b.toLowerCase();
const identifier=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x);
const raw=x=>{ensure(typeof x==='string'&&/^[1-9]\d{0,77}$/.test(x),'Invalid raw amount');return BigInt(x);};
export function decimalRaw(x,d){
 ensure(Number.isSafeInteger(d)&&d>=0&&d<=18&&typeof x==='string'&&x.length<=100&&/^(0|[1-9]\d*)(\.\d+)?$/.test(x),'Invalid decimal amount');
 const [a,b='']=x.split('.');ensure(b.length<=d,'Excess decimal precision');return BigInt(a)*10n**BigInt(d)+BigInt(b.padEnd(d,'0')||'0');
}
function register(call,config,mode,readBalance){const gateway=Object.freeze({mode});adapters.set(gateway,{call,config:clone(config),mode,readBalance});return gateway;}
export function fixtureGateway(call,config,{readBalance}={}){ensure(typeof call==='function','Fixture callback required');return register(call,config,'FIXTURE_ONLY',readBalance);}
function body(r){ensure(r&&!r.isError,'HSP tool failed');const v=r.structuredContent??JSON.parse(r.content.find(x=>x.type==='text').text);ensure(v&&typeof v==='object'&&!Array.isArray(v),'Malformed HSP body');return v;}
export async function openQaGateway(){
 ensure(process.env.HSP_QA_READ_ONLY_CONFIRMED==='1','Verify official QA allowlist and egress first');
 let session,id=0;
 async function rpc(method,params,notification=false){
  const requestId=notification?undefined:++id,headers={'Content-Type':'application/json',Accept:'application/json, text/event-stream'};
  if(session)headers['Mcp-Session-Id']=session;if(method!=='initialize')headers['MCP-Protocol-Version']='2025-03-26';
  const r=await nativeFetch(endpoint,{method:'POST',headers,body:JSON.stringify({jsonrpc:'2.0',method,params,...(notification?{}:{id:requestId})}),redirect:'error',signal:AbortSignal.timeout(15000)});
  ensure(r.ok,'HSP HTTP '+r.status);session=r.headers.get('mcp-session-id')||session;const value=await r.text();ensure(value.length<2000000,'HSP response too large');if(notification)return;
  return hspRpcResult(value,requestId);
 }
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'proofwatch-purchase',version:'1.0'}});
 ensure(init.protocolVersion==='2025-03-26','Unreviewed MCP protocol');await rpc('notifications/initialized',{},true);
 const tools=await rpc('tools/list',{}),config=body(await rpc('tools/call',{name:'get_chain_config',arguments:{}}));validate(tools.tools,config);
 for(const name of ['create_order','get_order','prepare_payment','finalize_payment','submit_payment','query_payment'])ensure(tools.tools.filter(t=>t.name===name&&t.outputSchema?.type==='object').length===1,'Missing output schema');
 return register(async(name,args)=>body(await rpc('tools/call',{name,arguments:args})),config,'LIVE_HSP_QA',readQaTokenBalance);
}
function token(config){
 const n=config?.networks?.filter(x=>x.chain_id===133&&x.is_testnet===true&&x.name==='hashkey-testnet')||[];
 const t=config?.tokens?.filter(x=>x.chain_id===133&&x.symbol==='USDC'&&x.decimals===6&&x.payment_protocol==='eip3009'&&x.is_stablecoin===true)||[];
 ensure(n.length===1&&t.length===1&&address(t[0].address),'Single QA USDC configuration required');return {...t[0],network:n[0].name};
}
function sameToken(a,b){
 return same(a.address,b.address)&&['chain_id','symbol','name','version','decimals','payment_protocol','network'].every(k=>a[k]===b[k]);
}
function fresh(p,now){ensure(Number.isSafeInteger(now)&&now>=p.createdAt&&now<p.expiresAt,'Verified data/cart expired');}
function review(p,stage){
 const s={project:'ProofWatch',mode:p.mode,stage,id:p.id,proofDigest:p.proofDigest,merchant:p.merchant,recipient:p.payTo,payer:p.payer,usdPrice:p.usdPrice,chainId:p.token.chain_id,token:p.token.address,protocol:p.token.payment_protocol,maxTokenRaw:p.maxTokenRaw};
 if(p.orderTerms)Object.assign(s,{gasFeeAdvanced:p.orderTerms.gasFeeAdvanced,baseFeeUsd:p.orderTerms.baseFeeUsd});
 if(['SIGN','SUBMIT'].includes(stage))Object.assign(s,{paymentTotalUsd:p.prepared?.payment_details_total,flowId:p.flowId,paymentRequestId:p.paymentRequestId,tokenTotalRaw:p.prepared?.token_total_raw,quoteExpiresAt:p.prepared?.quote_expires_at,preparedDigest:p.preparedDigest});
 if(stage==='SUBMIT')s.mandateDigest=p.finalized?hash(p.finalized.payment_mandate_json):null;
 return {...s,approvalDigest:hash(s)};
}
function validateOrder(o,p){
 ensure(o?.merchant_name===p.merchant&&o.payment_request_id===p.paymentRequestId&&o.cart_mandate_id===p.id,'Order identity mismatch');
 const c=o.cartmandate?.contents;
 ensure(c&&c.id===p.id&&canonical(c.payment_request)===canonical(p.cart.contents.payment_request)&&c.cart_expiry===p.cart.contents.cart_expiry&&canonical(c)===canonical(p.cart.contents),'Stored cart differs from verified purchase');
 ensure(Array.isArray(o.method_data)&&o.method_data.length===1,'Ambiguous payment method');const m=o.method_data[0]?.data||o.method_data[0];
 ensure(m.chain_id===p.token.chain_id&&m.network===p.token.network&&same(m.contract_address,p.token.address)&&same(m.pay_to,p.payTo)&&m.coin===p.token.symbol,'Order token/recipient mismatch');
 ensure(o.payment_amount?.currency==='USD'&&decimalRaw(o.payment_amount.value,2)===decimalRaw(p.usdPrice,2),'Order price mismatch');
 const gas=o.gas_fee_configs?.filter(x=>x?.network===p.token.network);
 ensure(gas?.length===1&&typeof gas[0].gas_fee_advanced==='boolean','Exact order network gas policy required');
 decimalRaw(o.base_fee,18);
 const terms={gasFeeAdvanced:gas[0].gas_fee_advanced,baseFeeUsd:o.base_fee};
 if(p.orderTerms)ensure(canonical(terms)===canonical(p.orderTerms),'Stored order fee policy changed');
 return terms;
}
function validatePrepared(v,p,now){
 ensure(v?.payment_request_id===p.paymentRequestId&&same(v.pay_to,p.payTo)&&same(v.payer,p.payer)&&identifier(v.payment_details_id),'Prepared identity mismatch');
 ensure(raw(v.token_total_raw)<=raw(p.maxTokenRaw),'Quote exceeds token budget');const expiry=Date.parse(v.quote_expires_at);ensure(Number.isFinite(expiry)&&expiry>now&&expiry<=now+301000,'Invalid or expired quote');
 ensure(typeof v.cart_hash==='string'&&/^[a-f0-9]{64}$/i.test(v.cart_hash),'Invalid returned cart hash');
 const x=v.payment_payload,accepted=x?.accepted,a=x?.payload?.authorization,e=v.eip712;
 ensure(x?.x402Version===2&&accepted?.scheme==='exact'&&accepted.network==='eip155:'+p.token.chain_id&&same(accepted.asset,p.token.address)&&same(accepted.payTo,p.payTo)&&accepted.extra?.protocol==='eip3009'&&typeof accepted.amount==='string'&&/^(0|[1-9]\d{0,77})$/.test(accepted.amount)&&BigInt(accepted.amount)<=raw(v.token_total_raw),'Prepared x402 terms mismatch');
 ensure(x.payload.signature===''&&same(a?.from,p.payer)&&same(a?.to,p.payTo)&&String(a?.value)===v.token_total_raw,'Prepared authorization mismatch');
 ensure(/^\d+$/.test(String(a.validAfter))&&/^\d+$/.test(String(a.validBefore))&&BigInt(a.validAfter)<=BigInt(Math.floor(now/1000))&&BigInt(a.validBefore)>BigInt(Math.floor(now/1000))&&/^0x[0-9a-f]{64}$/i.test(a.nonce),'Invalid authorization window');
 ensure(e?.domain&&String(e.domain.chainId)===String(p.token.chain_id)&&same(e.domain.verifyingContract,p.token.address)&&e.domain.name===p.token.name&&e.domain.version===p.token.version,'EIP-712 domain mismatch');
 ensure(e.primaryType==='TransferWithAuthorization','Unreviewed EIP-712 type');
 const fields=[['from','address'],['to','address'],['value','uint256'],['validAfter','uint256'],['validBefore','uint256'],['nonce','bytes32']];
 ensure(canonical(e.types?.[e.primaryType]?.map(x=>[x.name,x.type]))===canonical(fields),'Unreviewed EIP-712 fields');
 ensure(Object.keys(e.message||{}).sort().join(',')==='from,nonce,to,validAfter,validBefore,value'&&canonical(e.message)===canonical(a),'EIP-712 message mismatch');
 const c=v.payment_mandate_contents;
 ensure(c?.payment_mandate_id===p.paymentRequestId&&c.payment_details_id===v.payment_details_id&&c.payment_response?.request_id===p.paymentRequestId&&c.payment_response.method_name==='https://www.x402.org','Prepared mandate identity mismatch');
 ensure(c.payment_details_total?.amount?.currency==='USD'&&c.payment_details_total.amount.value===v.payment_details_total&&decimalRaw(v.payment_details_total,6)>=decimalRaw(p.usdPrice,6),'Prepared USD total mismatch');
 ensure(canonical(JSON.parse(Buffer.from(c.payment_response.details.payment_payload,'base64').toString('utf8')))===canonical(x),'Prepared payload copies differ');
}
function quote(p,now){fresh(p,now);ensure(p.orderTerms,'Order fee policy unavailable; read-order and approve again');ensure(p.prepared&&now<Date.parse(p.prepared.quote_expires_at),'Quote expired; prepare and approve a new quote');ensure(BigInt(p.prepared.payment_payload.payload.authorization.validBefore)>BigInt(Math.floor(now/1000)),'Onchain authorization expired');}
function validateFinalized(v,p,signature){
 ensure(v?.cart_hash===p.prepared.cart_hash&&typeof v.payment_hash==='string'&&/^[a-f0-9]{64}$/i.test(v.payment_hash)&&typeof v.payment_mandate_json==='string'&&v.payment_mandate_json.length<100000,'Invalid finalizer response');
 const parsed=JSON.parse(v.payment_mandate_json);ensure(Object.keys(parsed).length===1,'Unexpected finalized envelope');const m=parsed.payment_mandate;
 ensure(m&&typeof m.user_authorization==='string'&&m.user_authorization.length>0,'Missing returned user authorization');
 const actual=clone(m.payment_mandate_contents),expected=clone(p.prepared.payment_mandate_contents),signed=JSON.parse(Buffer.from(actual.payment_response.details.payment_payload,'base64').toString('utf8'));
 ensure(signed.payload?.signature===signature,'Returned signature mismatch');signed.payload.signature='';
 ensure(canonical(signed)===canonical(p.prepared.payment_payload),'Finalizer changed unsigned payment terms');
 actual.payment_response.details.payment_payload=expected.payment_response.details.payment_payload;ensure(canonical(actual)===canonical(expected),'Finalizer changed mandate terms');
}
const paymentStates=new Set(HSP_PAYMENT_STATUSES);
function validateQuery(q,p){
 ensure(q?.merchant_name===p.merchant&&q.expected_merchant_name===p.merchant&&q.attribution_verified===true&&q.payment_request_id===p.paymentRequestId&&q.flow_id===p.flowId,'Payment attribution/identity mismatch');
 ensure(typeof q.status==='string'&&q.status.length>0&&q.status.length<=128&&!/[\u0000-\u001f\u007f]/.test(q.status),'Malformed payment status');
 ensure(q.payment&&typeof q.payment.gas_fee_advanced==='boolean','Missing payment gas policy');
 if(q.payment.status!==undefined)ensure(q.payment.status===q.status,'Inner payment status mismatch');
 if(q.payment.status_reason!==undefined)ensure(typeof q.payment.status_reason==='string','Malformed payment status reason');
 if(q.status!=='payment-finalized')return false;const r=q.payment;
 ensure(p.prepared&&r?.status===q.status&&r.flow_id===p.flowId&&r.payment_request_id===p.paymentRequestId&&r.content_id===p.id&&r.request_id===p.prepared.payment_details_id,'Finalized identifiers missing or mismatched');
 ensure(r.chain==='eip155:'+p.token.chain_id&&r.network===p.token.network&&r.extra_protocol===p.token.payment_protocol&&r.token===p.token.symbol&&same(r.token_address,p.token.address)&&same(r.to_pay_address,p.payTo)&&same(r.payer_address,p.payer),'Finalized terms mismatch');
 ensure(decimalRaw(r.amount,p.token.decimals)===raw(p.prepared.token_total_raw)&&decimalRaw(r.pay_amount,p.token.decimals)===raw(p.prepared.token_total_raw),'Finalized amount mismatch');
 ensure(p.orderTerms&&r.gas_fee_advanced===p.orderTerms.gasFeeAdvanced,'Finalized gas policy differs from approved order');
 if(r.base_fee!==undefined)ensure(decimalRaw(r.base_fee,18)===decimalRaw(p.orderTerms.baseFeeUsd,18),'Finalized base fee mismatch');
 if(r.usd_pay_amount!==undefined)ensure(decimalRaw(r.usd_pay_amount,18)===decimalRaw(p.prepared.payment_details_total,18),'Finalized USD payer total mismatch');
 ensure(typeof r.gas_fee_advanced==='boolean'&&/^0x[0-9a-f]{64}$/i.test(r.tx_signature)&&Number.isFinite(Date.parse(r.completed_at)),'Finalized chain proof incomplete');return true;
}
function privateDatabase(path){
 if(path===':memory:')return;
 ensure(typeof path==='string'&&path.length>0,'Private database path required');
 const parent=lstatSync(dirname(resolve(path)));
 ensure(parent.isDirectory()&&(parent.mode&0o077)===0,'Database parent must be a private directory (0700)');
 if(!existsSync(path))closeSync(openSync(path,'wx',0o600));
 ensure(lstatSync(path).isFile()&&!lstatSync(path).isSymbolicLink(),'Database must be a regular file');
 chmodSync(path,0o600);
 for(const suffix of ['-wal','-shm'])if(existsSync(path+suffix)){
  ensure(lstatSync(path+suffix).isFile()&&!lstatSync(path+suffix).isSymbolicLink(),'Unsafe database sidecar');
  chmodSync(path+suffix,0o600);
 }
}
function observedPayment(q,p){
 const r=q.payment,field=key=>typeof r?.[key]==='string'&&r[key].length?publicStatusText(r[key]):'unavailable';
 const tokenMatches=r?.chain==='eip155:'+p.token.chain_id&&r?.network===p.token.network&&same(r?.token_address,p.token.address)&&r?.token===p.token.symbol;
 const amount=key=>{if(!tokenMatches)return 'unavailable';try{return decimalRaw(r[key],p.token.decimals).toString();}catch{return 'unavailable';}};
 return {chain:field('chain'),network:field('network'),tokenAddress:field('token_address'),tokenSymbol:field('token'),
  tokenDecimals:tokenMatches?p.token.decimals:'unavailable',recipient:field('to_pay_address'),payer:field('payer_address'),
  amountDecimal:field('amount'),paidAmountDecimal:field('pay_amount'),tokenTotalRaw:amount('amount'),paidTokenRaw:amount('pay_amount'),
  transactionHash:field('tx_signature'),gasFeeAdvanced:typeof r?.gas_fee_advanced==='boolean'?r.gas_fee_advanced:'unavailable',
  baseFeeUsd:field('base_fee'),paymentTotalUsd:field('usd_pay_amount')};
}
function recordObservation(p,q){
 p.lastPaymentStatus=q.status;p.lastStatusReason=publicStatusText(q.payment?.status_reason);
 p.lastMerchantName=q.merchant_name;p.lastAttributionVerified=q.attribution_verified;
 p.observedPayment=observedPayment(q,p);
 p.lastPaymentObservedAt=new Date().toISOString();delete p.lastQueryError;
}
export function purchaseSummary(p){
 return {id:p.id,mode:p.mode,state:p.state,payment:p.payment,flowId:p.flowId,paymentRequestId:p.paymentRequestId,
  paymentStatus:p.lastPaymentStatus??'unavailable',statusReason:p.lastStatusReason??'unavailable',
  merchantName:p.lastMerchantName??'unavailable',expectedMerchantName:p.merchant,attributionVerified:p.lastAttributionVerified??'unavailable',
  authorizedTerms:{chainId:p.token.chain_id,network:p.token.network,tokenAddress:p.token.address,tokenSymbol:p.token.symbol,tokenDecimals:p.token.decimals,
   recipient:p.payTo,payer:p.payer,tokenTotalRaw:p.prepared?.token_total_raw??'unavailable',maxTokenRaw:p.maxTokenRaw,usdPrice:p.usdPrice,
   gasFeeAdvanced:p.orderTerms?.gasFeeAdvanced??'unavailable',baseFeeUsd:p.orderTerms?.baseFeeUsd??'unavailable',paymentTotalUsd:p.prepared?.payment_details_total??'unavailable'},
  observedPayment:p.observedPayment??observedPayment({},p),
  proofDigest:p.proofDigest,expiresAt:new Date(p.expiresAt).toISOString(),quoteExpiresAt:p.prepared?.quote_expires_at,
  lastPaymentObservedAt:p.lastPaymentObservedAt,lastQueryError:p.lastQueryError,lastSubmissionError:p.lastSubmissionError,lastOrderStatus:p.lastOrderStatus,
  nextAction:p.state==='ORDER_VERIFIED'&&p.lastQuoteRejection?.reconciledAt&&p.submissionAttempted===false&&p.lastPaymentStatus==='payment-required'?'PREPARE_NEW_QUOTE':undefined};
}
export function readSavedPurchase(path,id,{stage}={}){
 ensure(typeof id==='string'&&id.length>0,'--id is required');
 const parent=lstatSync(dirname(resolve(path)));
 ensure(parent.isDirectory()&&!parent.isSymbolicLink()&&(parent.mode&0o077)===0,'Database parent must be a private directory (0700)');
 for(const file of [path,path+'-wal',path+'-shm']){
  if(file!==path&&!existsSync(file))continue;
  const st=lstatSync(file);ensure(st.isFile()&&!st.isSymbolicLink()&&(st.mode&0o077)===0,'Saved database must be a private regular file');
 }
 const db=new DatabaseSync(path,{readOnly:true});
 try{
  const row=db.prepare('SELECT record FROM proofwatch_purchase WHERE id=?').get(id);ensure(row,'Unknown purchase');
  const p=JSON.parse(row.record);ensure(['LIVE_HSP_QA','FIXTURE_ONLY'].includes(p.mode),'Unknown saved purchase mode');
  if(stage!==undefined)ensure(['RECIPIENT','PAYER','SIGN','SUBMIT'].includes(stage),'Unknown approval stage');
  return {...(stage===undefined?purchaseSummary(p):review(p,stage)),observation:'SAVED_LOCAL_STATE'};
 }finally{db.close();}
}
// Opaque envelope member names below are documented in the official submit_payment
// description/input description in the 2026-12-03 tools/list capture, not guessed from a receipt.
export class PurchaseLedger{
 #db;#adapter;
 constructor(path,gateway){ensure(adapters.has(gateway),'Service-owned gateway required');this.#adapter=adapters.get(gateway);privateDatabase(path);this.#db=new DatabaseSync(path);this.#db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS proofwatch_purchase(id TEXT PRIMARY KEY,proof_digest TEXT UNIQUE NOT NULL,version INTEGER NOT NULL,record TEXT NOT NULL); CREATE TABLE IF NOT EXISTS proofwatch_payment_tx(tx TEXT PRIMARY KEY,purchase_id TEXT UNIQUE NOT NULL)');privateDatabase(path);}
 close(){this.#db.close();}
 get(id){const r=this.#db.prepare('SELECT record FROM proofwatch_purchase WHERE id=?').get(id);ensure(r,'Unknown purchase');const p=JSON.parse(r.record);ensure(p.mode===this.#adapter.mode,'Gateway mode differs from saved purchase');return p;}
 #save(p){const version=p.version;p.version++;const r=this.#db.prepare('UPDATE proofwatch_purchase SET record=?,version=? WHERE id=? AND version=?').run(JSON.stringify(p),p.version,p.id,version);ensure(r.changes===1,'Concurrent operation; reload state');return clone(p);}
 #call(name,args){return this.#adapter.call(name,clone(args));}
 create({report,order,reference,sellerKey,payTo,payer,maxTokenRaw},now=Date.now()){
  ensure(Number.isSafeInteger(now),'Invalid clock');ensure(address(payTo)&&address(payer),'Supply recipient and payer separately');raw(maxTokenRaw);
  ensure(report?.currency==='USD'&&order?.currency==='USD'&&same(report.payee,payTo)&&same(order.payee,payTo),'Seller must sign USD price and recipient; MOCK is not a live quote');
  const key=createPublicKey(sellerKey),b=new Buyer(':memory:');let d;try{d=reserveFeed(b,report,order,reference,key,Math.floor(now/1000),order.maxPriceMinor);}finally{b.close();}ensure(d.action==='RESERVED_MOCK','Verified data rejected: '+d.reason);
  const t=token(this.#adapter.config),id='proofwatch-'+randomUUID(),paymentRequestId=id+'-payment',proofDigest=hash({report,order,reference,sellerKey:key.export({type:'spki',format:'pem'})});
  const expiresAt=Math.min(now+120000,(report.observedAt+order.maxAge)*1000,(reference.at+order.maxAge)*1000);ensure(expiresAt>now,'Data expired');
  const usdPrice=String(Math.floor(report.priceMinor/100))+'.'+String(report.priceMinor%100).padStart(2,'0');
  const cart={contents:{
   id,user_cart_confirmation_required:true,cart_expiry:new Date(expiresAt).toISOString(),
   payment_request:{
    method_data:[{supported_methods:'https://www.x402.org/',data:{x402Version:2,network:t.network,chain_id:t.chain_id,contract_address:t.address,pay_to:payTo,coin:t.symbol}}],
    details:{
     id:paymentRequestId,
     display_items:[{label:'Verified data '+proofDigest,amount:{currency:'USD',value:usdPrice}}],
     total:{label:'Verified data purchase',amount:{currency:'USD',value:usdPrice}}
    }
   }
  }};
  const p={id,version:0,mode:this.#adapter.mode,state:'AWAITING_RECIPIENT_CONFIRMATION',merchant:'Krako',payTo,payer,maxTokenRaw,usdPrice,token:t,proofDigest,cart,paymentRequestId,createdAt:now,expiresAt,approvals:{},payment:'NOT_EXECUTED'};
  this.#db.prepare('INSERT INTO proofwatch_purchase(id,proof_digest,version,record) VALUES(?,?,?,?)').run(id,proofDigest,0,JSON.stringify(p));return clone(p);
 }
 review(id,stage){ensure(['RECIPIENT','PAYER','SIGN','SUBMIT'].includes(stage),'Unknown approval stage');return review(this.get(id),stage);}
 confirm(id,stage,approvalDigest,now=Date.now()){
  const p=this.get(id),states={RECIPIENT:'AWAITING_RECIPIENT_CONFIRMATION',PAYER:'ORDER_VERIFIED',SIGN:'AWAITING_SIGNATURE',SUBMIT:'AWAITING_SUBMISSION_APPROVAL'};
  ensure(states[stage]===p.state,'Approval unavailable in this state');fresh(p,now);if(['SIGN','SUBMIT'].includes(stage))quote(p,now);
  ensure(review(p,stage).approvalDigest===approvalDigest,'Approval does not match current purchase');p.approvals[stage]=approvalDigest;return this.#save(p);
 }
 async createOrder(id,now=Date.now()){
  let p=this.get(id);fresh(p,now);ensure(p.state==='AWAITING_RECIPIENT_CONFIRMATION'&&p.approvals.RECIPIENT===review(p,'RECIPIENT').approvalDigest,'Recipient confirmation required');ensure(sameToken(token(await this.#call('get_chain_config',{})),p.token),'Current QA token configuration changed');p.state='ORDER_CREATION_UNKNOWN';p=this.#save(p);
  try{const v=await this.#call('create_order',{merchant_name:p.merchant,pay_to:p.payTo,cart_mandate:p.cart});ensure(v?.merchant_name===p.merchant&&v.payment_request_id===p.paymentRequestId&&identifier(v.flow_id)&&typeof v.payment_url==='string'&&new URL(v.payment_url).protocol==='https:','Created order mismatch');p.flowId=v.flow_id;p.paymentUrl=v.payment_url;p.state='ORDER_CREATED';return this.#save(p);}catch(e){throw Error('Order outcome unknown; recover, never create again. '+e.message);}
 }
 async readOrder(id,now=Date.now()){
  const p=this.get(id);fresh(p,now);
  const legacy=!p.orderTerms&&p.submissionAttempted!==true&&['ORDER_VERIFIED','AWAITING_SIGNATURE','AWAITING_SUBMISSION_APPROVAL'].includes(p.state);
  ensure((p.state==='ORDER_CREATED'||legacy)&&identifier(p.flowId),'Order readback unavailable');
  p.orderTerms=validateOrder(await this.#call('get_order',{flow_id:p.flowId}),p);
  if(legacy){delete p.approvals.PAYER;delete p.approvals.SIGN;delete p.approvals.SUBMIT;delete p.prepared;delete p.preparedDigest;delete p.finalized;}
  p.state='ORDER_VERIFIED';return this.#save(p);
 }
 async prepare(id,now=Date.now()){
  const started=performance.now();let p=this.get(id);fresh(p,now);ensure(p.orderTerms,'Order fee policy unavailable; read-order and approve again');ensure(['ORDER_VERIFIED','AWAITING_SIGNATURE','AWAITING_SUBMISSION_APPROVAL'].includes(p.state)&&p.approvals.PAYER===review(p,'PAYER').approvalDigest,'Payer confirmation required');ensure(sameToken(token(await this.#call('get_chain_config',{})),p.token),'Current QA token configuration changed');const currentOrder=await this.#call('get_order',{flow_id:p.flowId});validateOrder(currentOrder,p);
  if(currentOrder.status!=='payment-required'){
   p.state='PAYMENT_PENDING';p.payment='UNCONFIRMED';p.paymentProgressObserved=true;p.lastOrderStatus=publicStatusText(currentOrder.status,128)||'unavailable';
   delete p.approvals.SIGN;delete p.approvals.SUBMIT;this.#save(p);
   throw Error('Stored order status is '+p.lastOrderStatus+'; query only, no new preparation');
  }
  delete p.approvals.SIGN;delete p.approvals.SUBMIT;delete p.finalized;p.state='PREPARATION_UNKNOWN';p=this.#save(p);
  const v=await this.#call('prepare_payment',{flow_id:p.flowId,payer:p.payer,protocol:p.token.payment_protocol});const completedAt=p.mode==='LIVE_HSP_QA'?Date.now():now+Math.ceil(performance.now()-started);fresh(p,completedAt);validatePrepared(v,p,completedAt);ensure(!(p.rejectedPaymentDetailsIds||[]).includes(v.payment_details_id),'Rejected payment_details_id must not be reused');p.prepared=clone(v);p.preparedDigest=hash(v);p.state='AWAITING_SIGNATURE';return this.#save(p);
 }
 async signingRequest(id,now=Date.now()){
  const started=performance.now(),p=this.get(id);quote(p,now);
  ensure(p.state==='AWAITING_SIGNATURE'&&p.approvals.SIGN===review(p,'SIGN').approvalDigest,'Separate signature approval required');
  ensure(typeof this.#adapter.readBalance==='function','Verified token balance reader is unavailable');
  const balance=await this.#adapter.readBalance({chainId:p.token.chain_id,tokenAddress:p.token.address,payer:p.payer});
  ensure(balance?.source===(p.mode==='LIVE_HSP_QA'?'QA_RPC_READ_ONLY':'FIXTURE_ONLY')&&balance.chainId===p.token.chain_id&&same(balance.tokenAddress,p.token.address)&&same(balance.payer,p.payer),'Token balance identity mismatch');
  ensure(typeof balance.balanceRaw==='string'&&/^(0|[1-9]\d{0,77})$/.test(balance.balanceRaw)&&BigInt(balance.balanceRaw)<2n**256n&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(balance.blockNumber)&&/^0x[0-9a-f]{64}$/i.test(balance.blockHash)&&Number.isFinite(Date.parse(balance.observedAt)),'Malformed verified token balance');
  ensure(BigInt(balance.balanceRaw)>=raw(p.prepared.token_total_raw),'Insufficient configured token balance for token_total_raw');
  const current=this.get(id);ensure(current.version===p.version,'Purchase changed during token balance read; review again');
  quote(current,now+Math.ceil(performance.now()-started));
  return {review:review(current,'SIGN'),balance:clone(balance),eip712:clone(current.prepared.eip712)};
 }
 async finalize(id,signature,now=Date.now()){
  ensure(typeof signature==='string'&&/^0x[0-9a-f]{130}$/i.test(signature),'Wallet signature required');
  const request=await this.signingRequest(id,now);let p=this.get(id);
  ensure(p.state==='AWAITING_SIGNATURE'&&request.review.approvalDigest===review(p,'SIGN').approvalDigest,'Purchase changed before finalization');
  p.state='FINALIZATION_UNKNOWN';p=this.#save(p);
  const v=await this.#call('finalize_payment',{signature,payment_payload:p.prepared.payment_payload,payment_mandate_contents:p.prepared.payment_mandate_contents,cart_hash:p.prepared.cart_hash});validateFinalized(v,p,signature);p.finalized=clone(v);p.state='AWAITING_SUBMISSION_APPROVAL';return this.#save(p);
 }
 async submit(id,now=Date.now()){
  let p=this.get(id);quote(p,now);
  ensure(p.state==='AWAITING_SUBMISSION_APPROVAL'&&p.approvals.SUBMIT===review(p,'SUBMIT').approvalDigest,'Separate submission approval required');
  p.state='SUBMISSION_UNKNOWN';p.submissionAttempted=true;p.submissionCount=(p.submissionCount||0)+1;p.payment='UNCONFIRMED';delete p.lastSubmissionError;p=this.#save(p);
  let result;
  try{result=await this.#call('submit_payment',{payment_mandate_json:p.finalized.payment_mandate_json});}
  catch(error){
   p.lastSubmissionError={source:error.source==='JSON_RPC_ERROR'?'JSON_RPC_ERROR':'UNCLASSIFIED',...(Number.isSafeInteger(error.code)?{code:error.code}:{}),message:publicStatusText(error.message)||'Submission unavailable',at:new Date().toISOString()};
   this.#save(p);
   const failure=Error('Submission outcome unknown; query only, never resubmit. '+p.lastSubmissionError.message);
   if(p.lastSubmissionError.code!==undefined)failure.code=p.lastSubmissionError.code;throw failure;
  }
  const rejection=gatewaySubmissionError(result);
  if(rejection){
   p.lastSubmissionError={...rejection,at:new Date().toISOString()};
   if(rejection.code===30043){
    p.state='QUOTE_REJECTED';
    p.lastQuoteRejection={...p.lastSubmissionError,paymentDetailsId:p.prepared.payment_details_id,preparedDigest:p.preparedDigest,mandateDigest:hash(p.finalized.payment_mandate_json)};
   }
   this.#save(p);
   const error=Error('Gateway rejected submission ('+rejection.code+'): '+rejection.message+'. Query the saved payment before any fresh preparation.');
   error.code=rejection.code;error.source=rejection.source;throw error;
  }
  p.state='AWAITING_PAYMENT_QUERY';return this.#save(p);
 }
 async recover(id){
  let p=this.get(id);if(p.state==='FINALIZED')return p;
  ensure(['ORDER_CREATION_UNKNOWN','PREPARATION_UNKNOWN','FINALIZATION_UNKNOWN','SUBMISSION_UNKNOWN','QUOTE_REJECTED','AWAITING_PAYMENT_QUERY','PAYMENT_PENDING','PAYMENT_TIMEOUT','PAYMENT_SAFE','PAYMENT_FAILED','PAYMENT_STATUS_UNKNOWN'].includes(p.state),'No pending operation to recover');
  let q;
  try{q=await this.#call('query_payment',{payment_request_id:p.paymentRequestId,expected_merchant_name:p.merchant});}
  catch(error){p.lastQueryError={at:new Date().toISOString(),message:publicStatusText(error.message)||'Query unavailable',...(Number.isSafeInteger(error.code)?{code:error.code}:{})};this.#save(p);throw error;}
  if(!p.flowId){ensure(q?.merchant_name===p.merchant&&q.expected_merchant_name===p.merchant&&q.attribution_verified===true&&q.payment_request_id===p.paymentRequestId&&identifier(q.flow_id),'Unknown order recovery mismatch');p.flowId=q.flow_id;p.orderTerms=validateOrder(await this.#call('get_order',{flow_id:p.flowId}),p);validateQuery(q,p);recordObservation(p,q);if(q.status==='payment-required'){p.state='ORDER_VERIFIED';return this.#save(p);}}
  if(p.state==='QUOTE_REJECTED'){
   validateQuery(q,p);recordObservation(p,q);
   if(q.status==='payment-required'){
    const rejection=p.lastQuoteRejection;
    ensure(rejection?.source==='SUBMIT_PAYMENT_GATEWAY_DATA'&&rejection.code===30043&&rejection.paymentDetailsId===p.prepared?.payment_details_id&&rejection.preparedDigest===p.preparedDigest,'Unverified quote rejection');
    ensure(q.payment.tx_signature===undefined||q.payment.tx_signature==='','Transaction evidence prevents quote reset');
    if(q.payment.request_id!==undefined)ensure(q.payment.request_id===rejection.paymentDetailsId,'Rejected payment record differs');
    ensure(q.payment.gas_fee_advanced===p.orderTerms?.gasFeeAdvanced,'Rejected payment gas policy differs');
    const order=await this.#call('get_order',{flow_id:p.flowId});
    ensure(order.status==='payment-required','Stored order is not ready for re-preparation');
    p.orderTerms=validateOrder(order,p);
    p.rejectedPaymentDetailsIds=[...new Set([...(p.rejectedPaymentDetailsIds||[]),rejection.paymentDetailsId])];
    p.lastQuoteRejection.reconciledAt=new Date().toISOString();
    delete p.prepared;delete p.preparedDigest;delete p.finalized;delete p.approvals.SIGN;delete p.approvals.SUBMIT;
    p.submissionAttempted=false;p.state='ORDER_VERIFIED';p.payment='NOT_EXECUTED';return this.#save(p);
   }
  }
  if(['PREPARATION_UNKNOWN','FINALIZATION_UNKNOWN'].includes(p.state)&&p.submissionAttempted!==true&&q.status==='payment-required'){
   validateQuery(q,p);
   p.orderTerms=validateOrder(await this.#call('get_order',{flow_id:p.flowId}),p);recordObservation(p,q);
   delete p.prepared;delete p.preparedDigest;delete p.finalized;delete p.approvals.SIGN;delete p.approvals.SUBMIT;
   p.state='ORDER_VERIFIED';p.payment='NOT_EXECUTED';return this.#save(p);
  }
  const finalized=validateQuery(q,p);recordObservation(p,q);
  if(finalized){
   this.#db.exec('BEGIN IMMEDIATE');
   try{this.#db.prepare('INSERT INTO proofwatch_payment_tx(tx,purchase_id) VALUES(?,?)').run(q.payment.tx_signature.toLowerCase(),p.id);
    p.state='FINALIZED';p.payment=p.mode==='LIVE_HSP_QA'?'VERIFIED_HSP_FINALIZED':'FIXTURE_FINALIZED';p.receipt=clone(q);
    const saved=this.#save(p);this.#db.exec('COMMIT');return saved;
   }catch(e){this.#db.exec('ROLLBACK');throw e;}
  }
  else{p.state=!paymentStates.has(q.status)?'PAYMENT_STATUS_UNKNOWN':q.status==='payment-safe'?'PAYMENT_SAFE':q.status==='payment-timeout'?'PAYMENT_TIMEOUT':q.status==='payment-failed'?'PAYMENT_FAILED':'PAYMENT_PENDING';p.payment='UNCONFIRMED';}return this.#save(p);
 }
}
