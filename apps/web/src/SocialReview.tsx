import {useEffect,useState} from 'react';
import './social.css';
const token=location.hash.slice(1);
async function review(decision?:string,note?:string){
 const response=await fetch((import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')+'/social/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,decision,note})});
 if(!response.ok)throw Error(response.status===410?'Link expirado, cancelado ou já respondido.':'Não foi possível consultar a publicação. Tente novamente.');
 return response.json();
}
export default function SocialReview(){
 const [post,setPost]=useState<Record<string,string>>(),[note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{void review().then(setPost).catch(e=>setError(e.message))},[]);
 async function decide(decision:string){
  if(!confirm(decision==='scheduled'?'Aprovar e autorizar a publicação no horário indicado?':'Enviar pedido de ajustes?'))return;
  setBusy(true);setError('');
  try{setPost(await review(decision,note))}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <main className="social socialReview"><small>ROAS SOCIAL · PORTAL DO CLIENTE</small>
 {error&&<p role="alert">{error}</p>}
 {!post?!error&&'Carregando…':post.status==='pending'?<>
 <h1>{post.client}</h1><strong>{post.network} · {post.profile}</strong>
 <span>{new Date(post.date).toLocaleString('pt-BR',{dateStyle:'full',timeStyle:'short'})} · {Intl.DateTimeFormat().resolvedOptions().timeZone}</span>
 <img alt="Imagem a publicar" src={post.image}/><p>{post.caption}</p>
 <button disabled={busy||!!note.trim()} onClick={()=>void decide('scheduled')}>Aprovar e agendar</button>
 <label>O que precisa mudar?<textarea maxLength={800} rows={3} value={note} onChange={e=>setNote(e.target.value)}/></label>
 <button disabled={busy||!note.trim()} onClick={()=>void decide('changes')}>Solicitar ajustes</button>
 </>:<h2>{post.status==='scheduled'?'Publicação aprovada e agendada.':'Ajustes enviados à agência. A publicação não será enviada.'}</h2>}
 </main>;
}
