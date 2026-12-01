import {compare} from './feed-order.mjs';
export function proofCases(){
 return compare().map((r,i)=>({label:['Exact feed request','Wrong feed same value','Wrong block','False signed value'][i],baseline:r.baseline?'Signature and freshness: ALLOW':'REJECT',guarded:r.decision,order:r.order,report:r.report,reference:r.reference,publicKey:r.publicKey,evidenceMode:'SIGNED_LOCAL_FIXTURE_NOT_HSP'}));
}
