import {test} from 'node:test';import assert from 'node:assert/strict';import {generateKeyPairSync,sign} from 'node:crypto';import {payload,decide} from './core.mjs';
const {publicKey,privateKey}=generateKeyPairSync('ed25519');const o={id:'order-1',source:'fixture-feed',maxAge:5,minBlock:99,maxPriceMinor:100};const base={orderId:o.id,source:o.source,observedAt:98,block:100,priceMinor:50,data:'synthetic quote'};
const signed=(x={})=>{const r={...base,...x};return {...r,signature:sign(null,Buffer.from(payload(r)),privateKey).toString('base64')}};
test('valid signed order proposes payment only',()=>assert.equal(decide(signed(),o,publicKey,100).action,'PAYMENT_PROPOSAL'));
test('stale or future block time blocked',()=>{for(const observedAt of [90,101])assert.equal(decide(signed({observedAt}),o,publicKey,100).reason,'freshness')});
test('old block blocked',()=>assert.equal(decide(signed({block:98}),o,publicKey,100).reason,'freshness'));
test('wrong source/order or overprice blocked',()=>{for(const patch of [{source:'other'},{orderId:'other'},{priceMinor:101}])assert.equal(decide(signed(patch),o,publicKey,100).reason,'terms')});
test('tampered data blocked',()=>assert.equal(decide({...signed(),data:'tamper'},o,publicKey,100).reason,'signature'));
