import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import {createHash} from 'node:crypto';
import {socialRouter,dueFilter} from './social.js';

test('somente posts aprovados, vencidos há menos de uma hora, entram na fila',()=>{
 const filter=dueFilter(new Date('2026-01-10T14:00:00Z'));
 assert.deepEqual(filter,{status:'scheduled',date:{$lte:'2026-01-10T14:00:00.000Z',$gt:'2026-01-10T13:00:00.000Z'}});
});

test('portal limita campos, exige link válido e permite uma única decisão',async()=>{
 const token='a'.repeat(64),hash=createHash('sha256').update(token).digest('hex');
 let status='pending';
 const item=()=>({status,hash,caption:'Teste',profile:'@teste',connection:'privada'});
 const matches=(q:any)=>q.hash===hash&&q.status===status&&q.expires.$gt instanceof Date&&q.date.$gt;
 const collection={findOne:(q:any)=>matches(q)?item():null,findOneAndUpdate:(q:any,u:any)=>{if(!matches(q))return null;status=u.$set.status;return item()}};
 const old=mongoose.connection.db;
 Object.assign(mongoose.connection,{db:{collection:()=>collection}});
 const app=express();app.use(express.json(),socialRouter());
 const server=app.listen(0,'127.0.0.1');
 try{
  await new Promise(resolve=>server.once('listening',()=>resolve(true)));
  const address=server.address();assert.ok(address&&typeof address!=='string');
  const url='http://127.0.0.1:'+address.port;
  const send=(body:object)=>fetch(url+'/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await fetch(url+'/posts')).status,401);
  assert.equal((await fetch(url+'/run')).status,403);
  assert.equal((await send({token:'b'.repeat(64)})).status,410);
  const preview=await (await send({token})).json();
  assert.deepEqual(preview,{caption:'Teste',profile:'@teste',status:'pending'});
  assert.equal((await send({token,decision:'scheduled'})).status,200);
  assert.equal((await send({token,decision:'changes',note:'Alterar'})).status,410);
  assert.equal(status,'scheduled');
  status='pending';
  assert.equal((await send({token,decision:'changes',note:'Alterar'})).status,200);
  assert.equal(status,'changes');
 }finally{server.close();Object.assign(mongoose.connection,{db:old})}
});
