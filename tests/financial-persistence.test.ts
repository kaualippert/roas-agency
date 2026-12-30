import assert from 'node:assert/strict';
import test from 'node:test';
import {currentBillingDate,duplicatesMonthlyCharge,syncClientMonthlyEntries} from '../apps/web/src/financial-entries.ts';
import type {Client} from '../apps/web/src/types.ts';

const client={id:'a',companyName:'Teste',status:'active',monthlyRevenue:250,paymentDay:31,startDate:'2026-01-05'} as Client;
const feb=new Date(2026,1,10);

test('gera uma mensalidade por competência sem alterar o histórico',()=>{
 const entries=syncClientMonthlyEntries([],[client,client],feb);
 assert.equal(entries.length,1);
 assert.equal(entries[0].dueDate,'2026-02-28');
 assert.equal(syncClientMonthlyEntries(entries,[client],feb),entries);
 const paid=[{...entries[0],status:'received' as const,receivedAt:'2026-02-14'}];
 assert.equal(syncClientMonthlyEntries(paid,[client],feb),paid);
 const next=syncClientMonthlyEntries(paid,[client],new Date(2026,2,1));
 assert.equal(next.length,2);
 assert.equal(next[1],paid[0]);
 assert.equal(next[0].dueDate,'2026-03-31');
});

test('respeita cobranças manuais e separa projetos e valores avulsos',()=>{
 const auto=syncClientMonthlyEntries([],[client],feb);
 const manual={...auto[0],source:'manual' as const,id:'manual'};
 assert.ok(duplicatesMonthlyCharge(auto,manual));
 assert.equal(syncClientMonthlyEntries([manual],[client],feb).length,1);
 assert.equal(syncClientMonthlyEntries([{...manual,source:'project'}],[client],feb).length,2);
 assert.equal(syncClientMonthlyEntries([{...manual,kind:'one_off'}],[client],feb).length,2);
});

test('ignora inativos, contratos futuros e valores zerados',()=>{
 assert.deepEqual(syncClientMonthlyEntries([],[
  {...client,status:'inactive'},{...client,startDate:'2026-03-01'},{...client,monthlyRevenue:0}
 ],feb),[]);
});

test('mantém vencimentos nos dias 29, 30 e 31 quando o mês permite',()=>{
  assert.equal(currentBillingDate(31,new Date(2026,6,10)),'2026-07-31');
  assert.equal(currentBillingDate(30,new Date(2026,8,10)),'2026-09-30');
});

test('ajusta o vencimento somente para o último dia real do mês',()=>{
  assert.equal(currentBillingDate(31,new Date(2026,1,10)),'2026-02-28');
  assert.equal(currentBillingDate(31,new Date(2028,1,10)),'2028-02-29');
});
