import {useEffect,useState} from 'react';
import {apiRequest,store} from './storage';
import {Modal,money} from './components/ui';
import {historicalLtv} from './dashboard-metrics';
import type {Client} from './types';
import './survey.css';

type Round={id:string;createdAt:string;expires:string;count:number;total:number;nps:number|null;csat:number|null;promoters:number;passives:number;detractors:number;clients:{id:string;name:string;answered:boolean;issued:boolean}[]};
const date=(value:string)=>new Date(value).toLocaleDateString('pt-BR');
export default function PortfolioMetrics({clients,entries,mrr}:{clients:Client[];entries:{clientId:string;status:string;value:number}[];mrr:number}){
 const access=store.access(),admin=access?.isAdministrator,finance=admin||access?.accessAreas.includes('finance');
 const [rounds,setRounds]=useState<Round[]>([]),[selected,select]=useState(''),[open,setOpen]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false),[link,setLink]=useState(''),[copied,setCopied]=useState(false);
 const current=rounds.find(r=>r.id===selected)||rounds[0],ltv=historicalLtv(clients,entries);
 async function refresh(){
  try{setRounds(await apiRequest('/surveys'));setError('')}catch{setError('Não foi possível consultar as pesquisas.')}
 }
 useEffect(()=>{if(admin){void refresh();window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh)}},[admin]);
 async function action(client?:Round['clients'][number]){
  if(busy)return;
  if(client?.issued&&!confirm('Gerar outro link invalida o anterior. Continuar?'))return;
  if(!client&&!confirm('Criar pesquisa para todos os clientes ativos? Os links serão compartilhados manualmente.'))return;
  setBusy(true);setLink('');setCopied(false);
  try{
   const result=await apiRequest(client?'/surveys/link':'/surveys',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(client?{id:current.id,clientId:client.id}:{})});
   if(client)setLink(location.origin+'/portal/satisfacao#'+result.token);else select(result.id);
   await refresh();
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 if(!finance&&!admin)return null;
 return <section className="card portfolioMetrics"><div className="surveyActions"><h3>Valor e satisfação da carteira</h3>
 {admin&&<>{rounds.length>0&&<select aria-label="Pesquisa de satisfação" value={current.id} onChange={e=>{select(e.target.value);setLink('')}}>{rounds.map((r,i)=><option key={r.id} value={r.id}>Pesquisa {rounds.length-i} · {date(r.createdAt)}</option>)}</select>}<button className="btn secondary" onClick={()=>void refresh()}>Atualizar</button><button className="btn" onClick={()=>setOpen(true)}>Gerenciar pesquisas</button></>}</div>
 <div className="surveyStats">
 <div>MRR atual<strong>{money(mrr)}</strong><small>Receita mensal dos clientes ativos</small></div>
 <div>LTV histórico<strong>{ltv.value===null?'—':money(ltv.value)}</strong><small>Receita média acumulada · {ltv.count} clientes inativos com recebimentos</small></div>
 {admin&&<><div>NPS<strong>{current?.nps??'—'}</strong><small>{current?.count?current.promoters+' promotores · '+current.passives+' neutros · '+current.detractors+' detratores':'Sem respostas'}</small></div>
 <div>Satisfação · CSAT<strong>{current?.csat==null?'—':current.csat+'%'}</strong><small>Notas 4 ou 5 de 5</small></div>
 <div>Participação<strong>{current?Math.round(100*current.count/current.total)+'%':'—'}</strong><small>{current?current.count+' de '+current.total+' clientes da rodada':'Crie a primeira pesquisa'}</small></div></>}
 </div>
 {error&&!open&&<p role="alert">{error}</p>}
 {open&&<Modal title="Pesquisa de satisfação" onClose={()=>setOpen(false)}><div className="surveyManager">
 <p>Uma resposta por cliente ativo. Compartilhe o link privado de cada empresa por e-mail ou WhatsApp. A pesquisa mede satisfação (1–5) e recomendação (0–10).</p>
 <button className="btn" disabled={busy} onClick={()=>void action()}>Nova pesquisa · 30 dias</button>
 {error&&<p role="alert">{error}</p>}
 {current&&<><h3>Rodada de {date(current.createdAt)} · até {date(current.expires)}</h3>
 {link&&<div className="surveyActions"><input aria-label="Link privado" readOnly value={link} onFocus={e=>e.target.select()}/><button className="btn secondary" onClick={()=>navigator.clipboard.writeText(link).then(()=>setCopied(true)).catch(()=>setError('Selecione o link e copie manualmente.'))}>{copied?'Copiado':'Copiar link'}</button></div>}
 {current.clients.map(c=><div className="surveyInvite" key={c.id}><b>{c.name}</b>{c.answered?'Respondido':Date.parse(current.expires)<=Date.now()?'Encerrado':<button className="btn secondary" disabled={busy} onClick={()=>void action(c)}>{c.issued?'Substituir link':'Gerar link'}</button>}</div>)}</>}
 </div></Modal>}
 </section>;
}
