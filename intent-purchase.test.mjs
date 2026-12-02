import test from 'node:test';import assert from 'node:assert/strict';import {allowed,sellerAllows,sellerSymbol,sellerDecision} from './intent-purchase.mjs';test('intent must be explicit and model output exactly match',()=>{assert.equal(allowed('inspect HSK/USD','HSK'),'HSK');assert.equal(allowed('inspect HSK/USD','USDC'),null);assert.equal(allowed('inspect USDC/USD','USDC\nPAY'),null);assert.equal(allowed('buy everything','HSK'),null);});

test('seller inference cannot substitute a feed or add commands',()=>{assert.equal(sellerAllows('HSK','HSK'),true);assert.equal(sellerAllows('HSK','USDC'),false);assert.equal(sellerAllows('USDC','USDC\nPAY'),false);assert.equal(sellerAllows('X','X'),false);});

test('strict seller schema disallows extra keys and unknown feed',()=>{assert.equal(sellerSymbol('{"symbol":"USDC"}'),'USDC');assert.equal(sellerSymbol('{"symbol":"USDC","pay":true}'),null);assert.equal(sellerSymbol('{"symbol":"X"}'),null);});

test('seller offer cannot replace order-bound symbol or authorize payment',()=>{assert.equal(sellerDecision('{"action":"OFFER"}'),'OFFER');assert.equal(sellerDecision('{"action":"DECLINE"}'),'DECLINE');assert.equal(sellerDecision('{"action":"OFFER","symbol":"HSK"}'),null);assert.equal(sellerDecision('{"action":"PAY"}'),null);});
