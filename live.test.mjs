import test from 'node:test';import assert from 'node:assert/strict';import {consistent} from './live.mjs';import {rpc,words} from './hsk-read.mjs';
test('identical block identity required',()=>{const a={number:'0x1',hash:'0xab',timestamp:'0x2'};assert.equal(consistent(a,{...a}),true);assert.equal(consistent(a,{...a,hash:'0xac'}),false);assert.equal(consistent(a,{...a,timestamp:'0x3'}),false)});
test('read-only and malformed response fail closed',()=>{assert.throws(()=>rpc('eth_sendTransaction'));assert.throws(()=>words('0x01',5));assert.throws(()=>rpc('eth_chainId',[],'http://localhost'))});

