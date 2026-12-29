import test from 'node:test';
import assert from 'node:assert/strict';
import {historicalLtv} from '../apps/web/src/dashboard-metrics';
test('LTV observado agrupa recebimentos por cliente inativo sem contar pendências',()=>{
 const clients=['inactive','inactive','active','inactive'].map((status,i)=>({status,id:String(i)}));
 const entries=['0','0','1','2','3'].map((clientId,i)=>({clientId,value:100,status:i===4?'pending':'received'}));
 assert.deepEqual(historicalLtv(clients,entries),{count:2,value:150});
 assert.equal(historicalLtv(clients,[]).value,null);
});
