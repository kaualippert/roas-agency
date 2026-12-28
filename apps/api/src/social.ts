import {Router} from 'express';
import {randomBytes,createHash} from 'node:crypto';
import mongoose from 'mongoose';
import {z} from 'zod';
import {config} from './config.js';
import {getState} from './state.js';
import {requireFirebaseAuth} from './auth.js';
import {requireAgencyAccess} from './access.js';
import {socialToken} from './marketing-oauth.js';

const secret=()=>randomBytes(32).toString('hex');
const digest=(key:string)=>createHash('sha256').update(key).digest('hex');
const key=z.string().regex(/^[a-f0-9]{64}$/);
const input=z.object({clientId:z.string().min(1),connection:z.string().min(1),page:z.string().regex(/^\d+$/),network:z.enum(['Instagram','Facebook']),caption:z.string().trim().min(1).max(2200),date:z.string().datetime(),image:z.string().max(3500000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/)});
type Post=z.infer<typeof input>&{_id:string;client:string;profile:string;target:string;status:string;hash:string;media?:string;note?:string;createdBy:string;createdAt:Date;expires:Date;started?:Date;remote?:string};
const posts=()=>mongoose.connection.db!.collection<Post>('social_posts');
const fail=(message:string)=>{throw Object.assign(new Error(message),{status:400})};
async function graph(path:string,token:string,params?:Record<string,string>){
 const response=await fetch('https://graph.facebook.com/'+config.metaGraphApiVersion+'/'+path,{headers:{Authorization:'Bearer '+token},method:params?'POST':'GET',body:params?new URLSearchParams(params):undefined,signal:AbortSignal.timeout(5500)});
 if(!response.ok)fail('A Meta recusou a solicitação. Confira as permissões e o perfil.');
 return response.json();
}
type Page={id:string;name:string;access_token:string;instagram_business_account?:{id:string;username:string}};
async function pages(connection:string):Promise<Page[]>{
 const token=await socialToken(connection);
 const result=await graph('me/accounts?limit=100&fields=id,name,access_token,instagram_business_account{id,username}',token);
 return result.data||[];
}
async function client(id:string){
 const clients=await getState('clients') as {id:string;companyName:string;status:string}[];
 return clients?.find(item=>item.id===id&&item.status==='active')?.companyName;
}
export function dueFilter(now:Date){
 return {status:'scheduled',date:{$lte:now.toISOString(),$gt:new Date(now.getTime()-3600000).toISOString()}};
}
async function publish(){
 const now=new Date(),table=posts();
 await table.updateMany({status:{$in:['pending','scheduled']},date:{$lte:new Date(+now-3600000).toISOString()}},{$set:{status:'expired'}});
 await table.updateMany({status:'publishing',started:{$lt:new Date(+now-120000)}},{$set:{status:'unknown'}});
 const post=await table.findOneAndUpdate(dueFilter(now),{$set:{status:'publishing',started:now,media:secret()}},{sort:{date:1},returnDocument:'after'});
 if(!post)return false;
 let sending=false;
 try{
  if(!await client(post.clientId))throw Error();
  const page=(await pages(post.connection)).find(p=>p.id===post.page);
  if(!page?.access_token)throw Error();
  const url=new URL('/api/social/media/'+post.media,config.appOrigin).href;
  let result;
  if(post.network==='Instagram'){
   if(page.instagram_business_account?.id!==post.target)throw Error();
   const container=await graph(post.target+'/media',page.access_token,{image_url:url,caption:post.caption});
   if(!container.id)throw Error();
   sending=true;
   result=await graph(post.target+'/media_publish',page.access_token,{creation_id:container.id});
  }else{
   sending=true;
   result=await graph(page.id+'/photos',page.access_token,{url,caption:post.caption});
  }
  if(!result.id)throw Error();
  await table.updateOne({_id:post._id},{$set:{status:'published',remote:result.id}});
 }catch{await table.updateOne({_id:post._id},{$set:{status:sending?'unknown':'failed'}})}
 return true;
}

export function socialRouter(){
 const router=Router();
 router.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');next()});
 router.get('/run',async(req,res)=>{
  if(!process.env.CRON_SECRET||req.headers.authorization!=='Bearer '+process.env.CRON_SECRET){res.sendStatus(403);return}
  res.json({processed:await publish()});
 });
 router.get('/media/:media',async(req,res)=>{
  const item=await posts().findOne({media:key.parse(req.params.media),started:{$gt:new Date(Date.now()-600000)}});
  if(!item){res.sendStatus(404);return}
  res.type('image/jpeg').send(Buffer.from(item.image.split(',')[1],'base64'));
 });
 router.post('/review',async(req,res)=>{
  const {token,decision,note}=z.object({token:key,decision:z.enum(['scheduled','changes']).optional(),note:z.string().trim().max(800).optional()}).parse(req.body);
  const now=new Date(),query={hash:digest(token),status:'pending',expires:{$gt:now},date:{$gt:now.toISOString()}};
  if(decision==='changes'&&!note)fail('Descreva o ajuste solicitado.');
  const item=decision?await posts().findOneAndUpdate(query,{$set:{status:decision,note:note||'',reviewedAt:now}},{returnDocument:'after'}):await posts().findOne(query);
  if(!item){res.status(410).json({error:'Link inválido, expirado ou já respondido.'});return}
  const {client,network,caption,image,profile,date,status}=item;
  res.json({client,network,caption,image,profile,date,status});
 });
 router.use(requireFirebaseAuth,requireAgencyAccess,(_req,res,next)=>{if(!res.locals.access.isAdministrator){res.sendStatus(403);return}next()});
 router.get('/pages',async(req,res)=>{
  const list=await pages(z.string().min(1).parse(req.query.connection));
  res.json(list.map(p=>({id:p.id,name:p.name,instagram:p.instagram_business_account?.username})));
 });
 router.get('/posts',async(_req,res)=>{
  res.json(await posts().find({},{projection:{hash:0,media:0,image:0}}).sort({createdAt:-1}).limit(100).toArray());
 });
 router.post('/posts',async(req,res)=>{
  const data=input.parse(req.body),date=new Date(data.date),name=await client(data.clientId);
  if(!name||+date<=Date.now())return fail('Selecione um cliente ativo e um horário futuro.');
  const page=(await pages(data.connection)).find(p=>p.id===data.page);
  if(!page?.access_token)return fail('Página indisponível.');
  const ig=data.network==='Instagram'?page.instagram_business_account:null;
  if(data.network==='Instagram'&&!ig)return fail('Instagram profissional não conectado.');
  const token=secret(),id=secret(),expires=new Date(Math.min(+date,Date.now()+7*86400000));
  await posts().insertOne({...data,_id:id,client:name,profile:ig?'@'+ig.username:page.name,target:ig?.id||page.id,hash:digest(token),status:'pending',createdBy:res.locals.access.uid,createdAt:new Date(),expires});
  res.json({token,id});
 });
 router.post('/cancel',async(req,res)=>{
  const result=await posts().updateOne({_id:key.parse(req.body.id),status:{$in:['pending','scheduled']}},{$set:{status:'cancelled'}});
  if(!result.modifiedCount)return fail('A publicação não pode mais ser cancelada.');
  res.json({ok:true});
 });
 return router;
}
