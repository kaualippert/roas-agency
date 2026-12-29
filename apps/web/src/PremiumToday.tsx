import {useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,Camera,Newspaper} from 'lucide-react';
import {apiRequest,store} from './storage';
import {localDateKey} from './task-rules';
import type {Task} from './types';

type Approval={_id:string;status:string;expires:string;client:string;profile:string;network:string;date:string};
function PendingApprovals(){
 const [items,setItems]=useState<Approval[]>(),[failed,setFailed]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  apiRequest('/social/posts',{signal:controller.signal}).then((posts:Approval[])=>{
   if(!controller.signal.aborted)setItems(posts.filter(p=>p.status==='pending'&&Date.parse(p.expires)>Date.now()).sort((a,b)=>a.date.localeCompare(b.date)));
  }).catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return()=>controller.abort();
 },[]);
 return <section className="card"><h3>Aprovações <Link to="/marketing/social">ROAS Social <ArrowRight/></Link></h3>
 {failed?<p>Não foi possível consultar as aprovações.</p>:!items?<p>Consultando…</p>:!items.length?<p>Nenhuma aprovação pendente nas últimas publicações.</p>:items.slice(0,4).map(p=>
 <Link className="dailyItem" key={p._id} to="/marketing/social">{p.network==='Instagram'?<Camera/>:<Newspaper/>}<span>{p.client}<small>{p.network} · {p.profile}</small></span><ArrowRight/></Link>)}
 </section>;
}
export default function PremiumToday({tasks}:{tasks:Task[]}){
 const access=store.access(),member=access?.member?.id;
 const today=tasks.filter(t=>t.dueDate===localDateKey()&&(!member||(t.responsibleIds?.length?t.responsibleIds.includes(member):t.responsibleId===member))).sort((a,b)=>(a.dueTime||'99').localeCompare(b.dueTime||'99'));
 return <div className="premiumToday"><section className="card"><h3>Meu dia <Link to="/tasks">Ver tarefas <ArrowRight/></Link></h3>
 {!today.length&&<p>Você não tem tarefas abertas com prazo para hoje.</p>}
 {today.slice(0,4).map(t=><Link key={t.id} className="dailyItem" to={'/tasks?task='+encodeURIComponent(t.id)}><time>{t.dueTime||'Hoje'}</time><span>{t.title}</span><ArrowRight/></Link>)}
 </section>{access?.isAdministrator&&<PendingApprovals/>}</div>;
}
