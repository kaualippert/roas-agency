import {useEffect,useState} from 'react';
import {apiRequest,store} from './storage';
import type {Client} from './types';
import './social.css';

type Page={id:string;name:string;instagram?:string};
type Post={_id:string;client:string;network:string;profile:string;date:string;status:string;caption:string;note?:string;expires:string};
const labels:Record<string,string>={pending:'Aguardando aprovação',scheduled:'Agendado',changes:'Ajustes solicitados',published:'Publicado',cancelled:'Cancelado',expired:'Expirado',failed:'Falha antes do envio',publishing:'Publicando',unknown:'Confira na Meta antes de reenviar'};
const send=(path:string,data:unknown)=>apiRequest(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
export default function SocialPage(){
 const admin=store.access()?.isAdministrator;
 const [connections,setConnections]=useState<{id:string;accountName:string}[]>([]),[connection,setConnection]=useState(''),[pages,setPages]=useState<Page[]>([]),[posts,setPosts]=useState<Post[]>([]);
 const [image,setImage]=useState(''),[link,setLink]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const refresh=()=>apiRequest('/social/posts').then(setPosts).catch(e=>setError(e.message));
 useEffect(()=>{if(!admin)return;void refresh();void apiRequest('/marketing/connections').then(data=>setConnections(data.connections.filter((c:{provider:string})=>c.provider==='meta'))).catch(e=>setError(e.message))},[admin]);
 useEffect(()=>{
  if(!connection)return;
  let live=true;
  void apiRequest('/social/pages?connection='+encodeURIComponent(connection)).then(list=>{if(live){setPages(list);if(!list.length)setError('Nenhuma página encontrada. Confira a autorização da Meta.')}}).catch(e=>{if(live)setError(e.message)});
  return()=>{live=false};
 },[connection]);
 if(!admin)return <p>Somente administradores podem gerenciar publicações nesta versão.</p>;
 async function prepare(file?:File){
  setImage('');setError('');if(!file)return;
  if(file.type!=='image/jpeg'||file.size>2500000){setError('Selecione um JPEG de até 2,5 MB.');return}
  setBusy(true);
  try{
   const bitmap=await createImageBitmap(file),ratio=bitmap.width/bitmap.height;
   bitmap.close();
   if(ratio<0.8||ratio>1.91)throw Error('Use uma proporção entre 4:5 e 1,91:1.');
   const reader=new FileReader();
   setImage(await new Promise<string>((resolve,reject)=>{reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(Error('Erro de leitura.'));reader.readAsDataURL(file)}));
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <main className="social">
  <header><h2>Programar publicação</h2><button className="btn secondary" onClick={()=>send('/marketing/oauth/meta/start',{social:true}).then(data=>location.assign(data.url)).catch(e=>setError(e.message))}>Autorizar publicação na Meta</button></header>
  <form className="card" onSubmit={async event=>{
   event.preventDefault();if(!image||busy)return;
   const form=event.currentTarget,data=Object.fromEntries(new FormData(form));
   setBusy(true);setError('');
   try{
    const result=await send('/social/posts',{...data,connection,image,date:new Date(String(data.date)).toISOString()});
    setLink(location.origin+'/portal/aprovacao#'+result.token);form.reset();setConnection('');setPages([]);setImage('');await refresh();
   }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }}>
   <label>Cliente<select name="clientId" required defaultValue=""><option value="">Selecione</option>{store.get<Client[]>('clients',[]).filter(c=>c.status==='active').map(c=><option key={c.id} value={c.id}>{c.companyName}</option>)}</select></label>
   <label>Conexão Meta<select required value={connection} onChange={e=>{setConnection(e.target.value);setPages([]);setError('')}}><option value="">Selecione</option>{connections.map(c=><option key={c.id} value={c.id}>{c.accountName}</option>)}</select></label>
   <label>Página e perfil<select name="page" required defaultValue=""><option value="">Selecione</option>{pages.map(p=><option key={p.id} value={p.id}>{p.name}{p.instagram?' · @'+p.instagram:''}</option>)}</select></label>
   <label>Rede<select name="network"><option>Instagram</option><option>Facebook</option></select></label>
   <label>Data e hora · {Intl.DateTimeFormat().resolvedOptions().timeZone}<input required type="datetime-local" name="date"/></label>
   <label>Imagem JPEG · até 2,5 MB<input type="file" required disabled={busy} accept="image/jpeg" onChange={e=>void prepare(e.target.files?.[0])}/></label>
   {image&&<img src={image} alt="Prévia da publicação"/>}
   <label>Legenda<textarea required name="caption" rows={5} maxLength={2200}/></label>
   <button className="btn" disabled={busy||!image}>Gerar link de aprovação</button>
  </form>
  {error&&<p role="alert">{error}</p>}
  {link&&<section className="card"><strong>Compartilhe somente com o cliente</strong><p>Qualquer pessoa com o link pode responder uma vez. Copie antes de sair. Válido por até 7 dias ou até o horário do post.</p><input aria-label="Link de aprovação" readOnly value={link} onFocus={e=>e.target.select()}/><button className="btn" onClick={()=>navigator.clipboard.writeText(link).catch(()=>setError('Selecione e copie o link manualmente.'))}>Copiar link</button></section>}
  <header><h2>Últimas publicações</h2><button className="btn secondary" onClick={refresh}>Atualizar</button></header>
  {!posts.length&&<p>Nenhuma publicação criada.</p>}
  {posts.map(p=><article className="card" key={p._id}><strong>{p.client} · {p.network} · {p.profile}</strong><span>{new Date(p.date).toLocaleString('pt-BR')} · {p.status==='pending'&&Date.parse(p.expires)<Date.now()?'Expirado':labels[p.status]}</span><p>{p.caption}</p>{p.note&&<blockquote>{p.note}</blockquote>}{['pending','scheduled'].includes(p.status)&&<button className="btn secondary" onClick={()=>{if(confirm('Cancelar publicação e invalidar o link?'))void send('/social/cancel',{id:p._id}).then(refresh).catch(e=>setError(e.message))}}>Cancelar publicação</button>}</article>)}
 </main>;
}
