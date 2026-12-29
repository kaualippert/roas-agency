import {Router} from 'express';
import {randomBytes,createHash,randomUUID} from 'node:crypto';
import mongoose from 'mongoose';
import {z} from 'zod';
import {requireFirebaseAuth} from './auth.js';
import {requireAgencyAccess} from './access.js';
import {getState} from './state.js';

type Invite={clientId:string;name:string;hash?:string;answeredAt?:Date;nps?:number;csat?:number};
type Round={_id:string;createdAt:Date;expires:Date;createdBy:string;invites:Invite[]};
const rounds=()=>mongoose.connection.db!.collection<Round>('satisfaction_rounds');
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export const answerSchema=z.object({token:z.string().regex(/^[a-f0-9]{64}$/),nps:z.number().int().min(0).max(10),csat:z.number().int().min(1).max(5)});
export function summarize(invites:Invite[]){
 const answers=invites.filter(i=>i.answeredAt),count=answers.length;
 const promoters=answers.filter(i=>i.nps!>=9).length,detractors=answers.filter(i=>i.nps!<=6).length;
 return {count,total:invites.length,promoters,detractors,passives:count-promoters-detractors,
  nps:count?Math.round(100*(promoters-detractors)/count):null,
  csat:count?Math.round(100*answers.filter(i=>i.csat!>=4).length/count):null};
}
export function surveyRouter(){
 const router=Router();
 router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()});
 router.post('/answer',async(req,res)=>{
  const data=answerSchema.safeParse(req.body);
  if(!data.success){res.status(400).json({error:'Confira o link e as duas notas.'});return}
  const {token,nps,csat}=data.data,now=new Date();
  const result=await rounds().updateOne({expires:{$gt:now},invites:{$elemMatch:{hash:hash(token),answeredAt:{$exists:false}}}},
   {$set:{'invites.$.answeredAt':now,'invites.$.nps':nps,'invites.$.csat':csat},$unset:{'invites.$.hash':''}});
  if(!result.modifiedCount){res.status(410).json({error:'Link expirado, substituído ou já respondido.'});return}
  res.json({ok:true});
 });
 router.use(requireFirebaseAuth,requireAgencyAccess,(_req,res,next)=>{if(!res.locals.access.isAdministrator){res.sendStatus(403);return}next()});
 router.get('/',async(_req,res)=>{
  const list=await rounds().find({}).sort({createdAt:-1}).limit(24).toArray();
  res.json(list.map(r=>({id:r._id,createdAt:r.createdAt,expires:r.expires,...summarize(r.invites),
   clients:r.invites.map(i=>({id:i.clientId,name:i.name,answered:Boolean(i.answeredAt),issued:Boolean(i.hash)}))})));
 });
 router.post('/',async(_req,res)=>{
  const clients=await getState('clients') as {id:string;companyName:string;status:string}[];
  const invites=(clients||[]).filter(c=>c.status==='active').map(c=>({clientId:c.id,name:c.companyName}));
  if(!invites.length){res.status(400).json({error:'Cadastre clientes ativos primeiro.'});return}
  const id=randomUUID();
  await rounds().insertOne({_id:id,invites,createdAt:new Date(),expires:new Date(Date.now()+30*86400000),createdBy:res.locals.access.uid});
  res.json({id});
 });
 router.post('/link',async(req,res)=>{
  const {id,clientId}=z.object({id:z.string().uuid(),clientId:z.string().min(1)}).parse(req.body);
  const token=randomBytes(32).toString('hex');
  const result=await rounds().updateOne({_id:id,expires:{$gt:new Date()},invites:{$elemMatch:{clientId,answeredAt:{$exists:false}}}},{$set:{'invites.$.hash':hash(token)}});
  if(!result.modifiedCount){res.status(410).json({error:'Pesquisa encerrada ou cliente já respondeu.'});return}
  res.json({token});
 });
 return router;
}
