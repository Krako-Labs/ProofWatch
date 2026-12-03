import {generateKeyPairSync,sign} from 'node:crypto';
import {fixtureGateway} from './hsp-purchase.mjs';
import {payload} from './workflow.mjs';
import {dataFor} from './feed-order.mjs';

export const fixtureConfig={networks:[{chain_id:133,is_testnet:true,name:'hashkey-testnet'}],tokens:[{chain_id:133,symbol:'USDC',name:'USD Coin',version:'2',address:'0x8FE3cB719Ee4410E236Cd6b72ab1fCDC06eF53c6',decimals:6,is_stablecoin:true,payment_protocol:'eip3009'}]};
const copy=x=>JSON.parse(JSON.stringify(x));
export function signedPurchase(now=Date.now()){
 const {publicKey,privateKey}=generateKeyPairSync('ed25519');
 const payTo='0x'+'1'.repeat(40),payer='0x'+'2'.repeat(40),at=Math.floor(now/1000),feed='HSK/USD';
 const order={id:'signed-data-order',source:'seller',referenceSource:'reference',payee:payTo,currency:'USD',maxAge:3600,minBlock:100,maxPriceMinor:2,feed,chain:177,block:100};
 const reference={source:'reference',at,block:100,feed,chain:177,answer:'1000'};
 const report={orderId:order.id,source:'seller',payee:payTo,currency:'USD',priceMinor:2,observedAt:at,block:100,data:dataFor(feed,177,100,'1000')};
 report.signature=sign(null,Buffer.from(payload(report)),privateKey).toString('base64');
 return {report,order,reference,sellerKey:publicKey.export({type:'spki',format:'pem'}),payTo,payer,maxTokenRaw:'25000'};
}
export function fixture(now=Date.now()){
 const seen=[],state={status:'payment-required',cart:null,prepared:null,mandate:null,submitError:false,createError:false,mutate:null,balanceRaw:'30000',balanceMutate:null,balanceError:false,balanceRead:null,gasFeeAdvanced:false,preparations:0};
 const call=async(name,args)=>{
  seen.push({name,args:copy(args)});
  let v;
  const c=state.cart?.contents,pid=c?.payment_request.details.id,method=c?.payment_request.method_data[0].data;
  if(name==='get_chain_config'){v=copy(fixtureConfig);}else if(name==='create_order'){
   state.cart=copy(args.cart_mandate);
   if(state.createError)throw Error('fixture lost create response');
   v={merchant_name:'Krako',payment_request_id:state.cart.contents.payment_request.details.id,flow_id:'fixture-flow',payment_url:'https://example.invalid/fixture'};
  }else if(name==='get_order'){
   v={payment_request_id:pid,cart_mandate_id:c.id,merchant_name:'Krako',method_data:[copy(method)],payment_amount:copy(c.payment_request.details.total.amount),status:state.status,base_fee:'0',gas_fee_configs:[{network:'hashkey-testnet',gas_fee_advanced:state.gasFeeAdvanced}],cartmandate:{...copy(state.cart),merchant_authorization:'fixture-merchant-authorization'}};
  }else if(name==='prepare_payment'){
   const detailsId='fixture-details-'+(++state.preparations);
   const authorization={from:args.payer,to:method.pay_to,value:'20001',validAfter:String(Math.floor(now/1000)-1),validBefore:String(Math.floor(now/1000)+600),nonce:'0x'+String(state.preparations).padStart(64,'0')};
   const payment_payload={x402Version:2,accepted:{scheme:'exact',network:'eip155:133',asset:method.contract_address,payTo:method.pay_to,amount:'20001',maxTimeoutSeconds:300,extra:{protocol:'eip3009'}},payload:{signature:'',authorization}};
   const fields=[['from','address'],['to','address'],['value','uint256'],['validAfter','uint256'],['validBefore','uint256'],['nonce','bytes32']];
   const payment_mandate_contents={payment_mandate_id:pid,payment_details_id:detailsId,payment_details_total:{label:'Total',amount:{currency:'USD',value:'0.020001'}},payment_response:{request_id:pid,method_name:'https://www.x402.org',details:{payment_payload:Buffer.from(JSON.stringify(payment_payload)).toString('base64')}},merchant_agent:'ProofWatch',timestamp:new Date(now).toISOString()};
   v={eip712:{domain:{name:'USD Coin',version:'2',chainId:133,verifyingContract:method.contract_address},types:{TransferWithAuthorization:fields.map(([name,type])=>({name,type}))},primaryType:'TransferWithAuthorization',message:copy(authorization)},cart_hash:'a'.repeat(64),token_total_raw:'20001',quote_expires_at:new Date(now+300000).toISOString(),pay_to:method.pay_to,payer:args.payer,payment_request_id:pid,payment_details_id:detailsId,payment_details_total:'0.020001',payment_payload,payment_mandate_contents};
   state.prepared=copy(v);
  }else if(name==='finalize_payment'){
   const x=copy(args.payment_payload);x.payload.signature=args.signature;
   const contents=copy(args.payment_mandate_contents);contents.payment_response.details.payment_payload=Buffer.from(JSON.stringify(x)).toString('base64');
   state.mandate=JSON.stringify({payment_mandate:{payment_mandate_contents:contents,user_authorization:'fixture.user.authorization'}},null,2);
   v={payment_mandate_json:state.mandate,payment_hash:'b'.repeat(64),cart_hash:args.cart_hash};
  }else if(name==='submit_payment'){
   state.status='payment-submitted';
   if(state.submitError)throw Error('fixture lost submission response');
   v={data:{accepted:true}};
  }else if(name==='query_payment'){
   v={merchant_name:'Krako',expected_merchant_name:'Krako',payment_request_id:pid,flow_id:'fixture-flow',status:state.status,attribution_verified:true,payment:{gas_fee_advanced:state.gasFeeAdvanced}};
   if(state.prepared)Object.assign(v.payment,{status:state.status,flow_id:'fixture-flow',payment_request_id:pid,content_id:c.id,request_id:state.prepared.payment_details_id,chain:'eip155:133',network:'hashkey-testnet',extra_protocol:'eip3009',token:'USDC',token_address:method.contract_address,to_pay_address:method.pay_to,payer_address:state.prepared.payer,amount:'0.020001',pay_amount:'0.020001',tx_signature:['payment-required','payment-submitted','payment-verified'].includes(state.status)?'':'0x'+'4'.repeat(64),completed_at:new Date(now+30000).toISOString()});
  }else throw Error('Unexpected fixture tool '+name);
  return state.mutate?state.mutate(name,copy(v)):copy(v);
 };
 const balanceSeen=[];
 const readBalance=async request=>{
  balanceSeen.push(copy(request));if(state.balanceError)throw Error('fixture balance unavailable');
  if(state.balanceRead)await state.balanceRead();
  const value={...request,source:'FIXTURE_ONLY',balanceRaw:state.balanceRaw,blockNumber:'0x64',blockHash:'0x'+'6'.repeat(64),blockTimestamp:new Date(now).toISOString(),observedAt:new Date(now).toISOString()};
  return state.balanceMutate?state.balanceMutate(value):value;
 };
 return {gateway:fixtureGateway(call,fixtureConfig,{readBalance}),seen,balanceSeen,state,now,input:signedPurchase(now)};
}
export function approve(ledger,id,stage,now){return ledger.confirm(id,stage,ledger.review(id,stage).approvalDigest,now);}
export async function toPrepared(ledger,f){
 const p=ledger.create(f.input,f.now),id=p.id;
 approve(ledger,id,'RECIPIENT',f.now);await ledger.createOrder(id,f.now);await ledger.readOrder(id,f.now);
 approve(ledger,id,'PAYER',f.now);await ledger.prepare(id,f.now);return id;
}
export async function toFinalizedMandate(ledger,f){
 const id=await toPrepared(ledger,f);approve(ledger,id,'SIGN',f.now);await ledger.signingRequest(id,f.now);await ledger.finalize(id,'0x'+'5'.repeat(130),f.now);return id;
}
