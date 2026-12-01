import {verify} from 'node:crypto';import {DatabaseSync} from 'node:sqlite';
export const payload=r=>JSON.stringify(['proofwatch-local-v2',r.orderId,r.source,r.payee,r.currency,r.priceMinor,r.observedAt,r.block,r.data]);
const reject=reason=>({action:'REJECT',reason,mode:'SIMULATION'});
export class Buyer{
 constructor(path){this.db=new DatabaseSync(path);this.db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS reservation(id TEXT PRIMARY KEY,amount INTEGER NOT NULL CHECK(amount>0),payee TEXT NOT NULL)');}
 close(){this.db.close()}
 reserve(r,o,reference,sellerKey,now,budget){
 if(!r||!o||!reference||![now,budget,r.observedAt,r.block,r.priceMinor,o.maxAge,o.minBlock,o.maxPriceMinor,reference.at,reference.block].every(v=>Number.isSafeInteger(v)&&v>=0)||budget>1000000000||r.priceMinor<=0||!o.id||!o.source||!o.payee||!o.currency||!o.referenceSource)return reject('shape');
 if(r.orderId!==o.id||r.source!==o.source||r.payee!==o.payee||r.currency!==o.currency||r.priceMinor>o.maxPriceMinor||typeof r.data!=='string'||!r.data.length||r.data.length>4096)return reject('terms');
 if(r.observedAt>now||now-r.observedAt>o.maxAge||r.block<o.minBlock||reference.at>now||now-reference.at>o.maxAge||reference.block!==r.block||reference.source!==o.referenceSource||reference.source===r.source||reference.data!==r.data)return reject('independent-check');
 try{if(!verify(null,Buffer.from(payload(r)),sellerKey,Buffer.from(r.signature,'base64')))return reject('signature')}catch{return reject('signature')}
 this.db.exec('BEGIN IMMEDIATE');
 try{const spent=this.db.prepare('SELECT COALESCE(SUM(amount),0) AS spent FROM reservation').get().spent;if(this.db.prepare('SELECT id FROM reservation WHERE id=?').get(o.id)){this.db.exec('ROLLBACK');return reject('replay')}if(spent>budget-r.priceMinor){this.db.exec('ROLLBACK');return reject('budget')}this.db.prepare('INSERT INTO reservation(id,amount,payee) VALUES(?,?,?)').run(o.id,r.priceMinor,o.payee);this.db.exec('COMMIT');return {action:'RESERVED_MOCK',mode:'SIMULATION',orderId:o.id,priceMinor:r.priceMinor,execution:'NO_HSP_CALL'};}catch(e){this.db.exec('ROLLBACK');throw e}
 }
}
