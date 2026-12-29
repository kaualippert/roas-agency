import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import mongoose from 'mongoose';
import express from 'express';
import {summarize,surveyRouter} from './surveys.js';

test('NPS zero não equivale a pesquisa sem respostas; CSAT só conta 4 e 5',()=>{
 assert.equal(summarize([]).nps,null);
 const result=summarize([6,7,8,9].map((nps,i)=>({name:'A',clientId:String(i),answeredAt:new Date(),nps,csat:i+2})));
 assert.equal(result.nps,0);assert.equal(result.csat,50);assert.equal(result.passives,2);
});
test('resposta exige token válido, nota dentro da escala e uso único',async()=>{
 const old=mongoose.connection.db,token='b'.repeat(64);
 let hash=createHash('sha256').update(token).digest('hex');
 const collection={updateOne:(q:any,u:any)=>{
  const match=q.invites.$elemMatch;
  assert.equal(match.answeredAt.$exists,false);assert.ok(q.expires.$gt instanceof Date);
  if(match.hash!==hash)return {modifiedCount:0};
  assert.equal(u.$unset['invites.$.hash'],'');hash='';return {modifiedCount:1};
 }};
 Object.assign(mongoose.connection,{db:{collection:()=>collection}});
 const app=express();app.use(express.json(),surveyRouter());
 const server=app.listen(0,'127.0.0.1');
 try{
  await new Promise(resolve=>server.once('listening',()=>resolve(true)));
  const address=server.address();assert.ok(address&&typeof address!=='string');
  const url='http://127.0.0.1:'+address.port;
  const send=(nps:number)=>fetch(url+'/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,nps,csat:5})});
  assert.equal((await fetch(url)).status,401);
  assert.equal((await send(11)).status,400);assert.equal((await send(0)).status,200);assert.equal((await send(9)).status,410);
 }finally{server.close();Object.assign(mongoose.connection,{db:old})}
});
