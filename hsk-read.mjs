import {execFileSync} from 'node:child_process';
const RPC='https://mainnet.hsk.xyz';
const methods=new Set(['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_call']);
export function rpc(method,params=[],endpoint=RPC){
 if(!methods.has(method)||![RPC,'https://hashkey.drpc.org'].includes(endpoint))throw Error('read-only allowlist');
 const o=JSON.parse(execFileSync('/usr/bin/curl',['-fsS','--max-time','10','-H','Content-Type: application/json','--data',JSON.stringify({jsonrpc:'2.0',id:1,method,params}),endpoint],{encoding:'utf8',maxBuffer:1000000}));
 if(o.id!==1||o.error||o.result===undefined||o.result===null)throw Error('RPC unavailable or rejected');return o.result;
}
export const word=x=>{const n=BigInt(x);if(n<0n||n>=2n**256n)throw Error('word');return n.toString(16).padStart(64,'0')};
export function words(x,n){if(typeof x!=='string'||!/^0x[0-9a-f]+$/i.test(x)||x.length!==2+64*n)throw Error('ABI shape');return Array.from({length:n},(_,i)=>BigInt('0x'+x.slice(2+i*64,66+i*64)))}
export function block(endpoint=RPC){if(rpc('eth_chainId',[],endpoint)!=='0xb1')throw Error('wrong chain');const b=rpc('eth_getBlockByNumber',['latest',false],endpoint);if(!b.hash||!b.number||!b.timestamp)throw Error('block shape');return b;}
export const call=(to,data,b,endpoint=RPC)=>rpc('eth_call',[{to,data},b],endpoint);
export const WHSK='0xB210D2120d57b758EE163cFfb43e73728c471Cf1',USDC='0x054ed45810DbBAb8B27668922D110669c9D88D0a';
const QUOTER='0x603f70466fDdbE3F238220B9a74FFF419a2BbFDD';
export function quote(from,to,amount,b){if(![WHSK,USDC].includes(from)||![WHSK,USDC].includes(to)||from===to||amount<=0n)throw Error('pair/amount');const raw=call(QUOTER,'0xc6a5026a'+word(from)+word(to)+word(amount)+word(3000)+word(0),b);const [out,,,gas]=words(raw,4);if(!out)throw Error('empty quote');return {inRaw:String(amount),outRaw:String(out),gas:String(gas),raw,fee:3000,block:b,from,to};}
export const HSK_FEED='0x86CE42c1b714149Dc3A7b17169EF67b5F78A224b',USDC_FEED='0x244Ce344df8837c9d938867E2Ffbf0E4B0169B56';
export function price(feed,b,endpoint=RPC){if(![HSK_FEED,USDC_FEED].includes(feed))throw Error('feed');const [dec]=words(call(feed,'0x313ce567',b,endpoint),1);const raw=call(feed,'0xfeaf968c',b,endpoint);const [round,answer,,updated,answered]=words(raw,5);if(dec!==8n||answer<=0n||answer>=2n**255n||!round||answered<round||!updated)throw Error('oracle');return {answer:String(answer),updated:Number(updated),round:String(round),raw,decimals:8,feed};}

