import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {AlertTriangle,ArrowRight,BriefcaseBusiness,CheckCircle2,CircleDollarSign,Clock3,Funnel,Target,TrendingUp,Users,WalletCards} from 'lucide-react';
import {Link} from 'react-router-dom';
import PremiumToday from './PremiumToday';
import PortfolioMetrics from './PortfolioMetrics';
import {store} from './storage';
import {effectiveTaskStatus,isTaskOverdue} from './task-rules';
import type {Client,Project,Task} from './types';
import {dashboardDateInRange,dashboardPeriodRange,dashboardPeriods as periods,type DashboardPeriod as Period,type DashboardPeriodRange} from './dashboard-period';
import {calculateCRMGoalProgress,emptyCRMGoal,normalizeCRMGoal,type CRMGoal} from './crm-goal';
import {usePersistentState} from './persistent-ui';
import type {CRMLead as Lead} from './crm-leads';
import SalesGoalGauge from './SalesGoalGauge';
import {dueEntriesInRange,receivedEntriesInRange} from './dashboard-metrics';
import {MetricHelp,MetricScope} from './DashboardReading';

type FinancialEntry={id:string;clientId:string;kind:'recurring'|'variable'|'one_off';value:number;dueDate:string;status:'pending'|'received';receivedAt?:string;createdAt?:string;updatedAt?:string};
const DashboardCharts=lazy(()=>import('./DashboardCharts'));
const stages=['Leads captados','Primeiro contato','Em andamento','Reunião','Ciclo de acompanhamento','Em espera','Negócio fechado','Negócio perdido'];
const stageColors=['#6d4bf2','#3b82f6','#16a269','#e99a18','#e8547c','#7c8aa2','#17a66a','#e04a52'];
const money=(value=0)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const parseDate=(value?:string)=>value?new Date(value.length===10?`${value}T12:00:00`:value):null;
export default function DashboardPage(){
 const [clients,setClients]=useState<Client[]>(()=>store.get('clients',[]));
 const [projects,setProjects]=useState<Project[]>(()=>store.get('projects',[]));
 const [tasks,setTasks]=useState<Task[]>(()=>store.get('tasks',[]));
 const [leads,setLeads]=useState<Lead[]>(()=>store.get('prospects',[]));
 const [entries,setEntries]=useState<FinancialEntry[]>(()=>store.get('financial_entries',[]));
 const [goal,setGoal]=useState<CRMGoal>(()=>normalizeCRMGoal(store.get('crm_goal',emptyCRMGoal)));
 const [period,setPeriod]=usePersistentState<Period>('roas_filter_dashboard_period','6m');
 useEffect(()=>{const update=()=>{setClients(store.get('clients',[]));setProjects(store.get('projects',[]));setTasks(store.get('tasks',[]));setLeads(store.get('prospects',[]));setEntries(store.get('financial_entries',[]));setGoal(normalizeCRMGoal(store.get('crm_goal',emptyCRMGoal)))};window.addEventListener('roas-change',update);update();return()=>window.removeEventListener('roas-change',update)},[]);
 const range=useMemo(()=>dashboardPeriodRange(period),[period]);
 const activeClients=clients.filter(client=>client.status==='active');
 const activeProjects=projects.filter(project=>project.status==='active');
 const openTasks=tasks.filter(task=>effectiveTaskStatus(task)!=='completed');
 const mrr=activeClients.reduce((sum,client)=>sum+client.monthlyRevenue,0);
 const activeLeads=leads.filter(lead=>!['Negócio fechado','Negócio perdido'].includes(lead.stage));
 const pipeline=activeLeads.reduce((sum,lead)=>sum+lead.value,0);
 const periodEntries=dueEntriesInRange(entries,range);
 const receivedEntries=receivedEntriesInRange(entries,range);
 const received=receivedEntries.reduce((sum,entry)=>sum+entry.value,0);
 const variable=periodEntries.filter(entry=>entry.kind==='variable').reduce((sum,entry)=>sum+entry.value,0);
 const periodTasks=tasks.filter(task=>dashboardDateInRange(task.createdAt,range)||dashboardDateInRange(task.dueDate,range)||dashboardDateInRange(task.updatedAt,range));
 const completedTasks=periodTasks.filter(task=>effectiveTaskStatus(task)==='completed');
 const taskRate=periodTasks.length?Math.round(completedTasks.length/periodTasks.length*100):0;
 const overdueTasks=openTasks.filter(task=>isTaskOverdue(task));
 const conversion=leads.length?Math.round(leads.filter(lead=>lead.stage==='Negócio fechado').length/leads.length*100):0;
 const projectAverage=Math.round(activeProjects.reduce((sum,project)=>sum+project.progress,0)/Math.max(1,activeProjects.length));
 const goalResult=useMemo(()=>calculateCRMGoalProgress(goal,leads),[goal,leads]);
 const revenueData=useMemo(()=>buildRevenueData(period,entries,mrr,range),[period,entries,mrr,range]);
 const funnelData=stages.map((stage,index)=>({stage:stage==='Negócio fechado'?'Fechado':stage==='Negócio perdido'?'Perdido':stage.length>13?stage.split(' ')[0]:stage,total:leads.filter(lead=>lead.stage===stage&&dashboardDateInRange(lead.createdAt||lead.updatedAt,range)).length,color:stageColors[index]}));
 const taskData=[
  {name:'A fazer',value:periodTasks.filter(task=>effectiveTaskStatus(task)==='todo').length,color:'#6d4bf2'},
  {name:'Pendentes',value:periodTasks.filter(task=>effectiveTaskStatus(task)==='pending').length,color:'#e99a18'},
  {name:'Em andamento',value:periodTasks.filter(task=>effectiveTaskStatus(task)==='in_progress').length,color:'#3b82f6'},
  {name:'Concluídas',value:completedTasks.length,color:'#16a269'},
  {name:'Atrasadas',value:periodTasks.filter(task=>effectiveTaskStatus(task)==='overdue').length,color:'#e04a52'},
 ];
 const projectData=activeProjects.slice(0,7).map(project=>({name:project.name.length>16?`${project.name.slice(0,15)}…`:project.name,progresso:project.progress}));
 const priorities=[...openTasks].sort((a,b)=>priorityValue(b.priority)-priorityValue(a.priority)||a.dueDate.localeCompare(b.dueDate)).slice(0,5);
 const activity=useMemo(()=>[
  ...clients.filter(client=>dashboardDateInRange(client.updatedAt,range)).map(client=>({type:'client',title:client.sourceLeadId?'Lead convertido em cliente':'Cliente atualizado',detail:client.companyName,date:client.updatedAt})),
  ...tasks.filter(task=>task.status==='completed'&&dashboardDateInRange(task.updatedAt,range)).map(task=>({type:'task',title:'Tarefa concluída',detail:task.title,date:task.updatedAt})),
  ...receivedEntries.map(entry=>({type:'finance',title:'Pagamento recebido',detail:clients.find(client=>client.id===entry.clientId)?.companyName||'Cliente',date:entry.receivedAt})),
 ].sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,6),[clients,tasks,receivedEntries,range]);
 const premium=document.documentElement.dataset.themeVariant==='premium';
 const revenuePanel=<section className="card dashboardRevenue"><DashboardTitle title="Receita e previsão" subtitle={`Movimentações financeiras — ${periods[period].label.toLowerCase()}`} action={<a href="/finance">Abrir financeiro <ArrowRight/></a>}/><div className="revenueHighlights"><span><i className="received"/><small>Recebido no período</small><b>{money(received)}</b></span><span><i className="forecast"/><small>Previsão recorrente atual</small><b>{money(mrr)}</b></span><span><i className="variable"/><small>Variáveis previstas no período</small><b>{money(variable)}</b></span></div><DeferredChart kind="revenue" data={revenueData}/></section>;
 const goalPanel=<SalesGoalGauge goal={goal} result={goalResult} dashboard/>;
 return <main className="connectedDashboard">
  <div className="dashboardToolbar"><div><h2>Visão geral da agência</h2><p>Indicadores atualizados com os dados reais de cada área.</p></div><label>Período<select value={period} onChange={event=>setPeriod(event.target.value as Period)}>{Object.entries(periods).map(([value,item])=><option key={value} value={value}>{item.label}</option>)}</select></label>{premium&&<Link className="btn" to="/tasks?new=1">+ Nova tarefa</Link>}</div>
  <p className="dashboardReadingNote">O filtro altera os indicadores “Neste período”. Indicadores de “Estado atual” mostram a situação de hoje, independentemente do filtro.</p>
  {premium&&<div className="premiumHero">{revenuePanel}{goalPanel}</div>}
  <PortfolioMetrics clients={clients} entries={entries} mrr={mrr}/>
  <div className="dashboardMetricGroups">
   <section className="dashboardKpiGroup" aria-label="Resultados"><h3>Resultados</h3><div className="dashboardKpis">
    <DashboardKpi icon={<Funnel/>} label="Pipeline comercial" value={money(pipeline)} note={`${activeLeads.length} oportunidades`} scope="current" tone="purple" description="Soma do valor estimado das oportunidades que ainda não foram ganhas ou perdidas. Potencial comercial atual, não receita recebida."/>
    <DashboardKpi icon={<Target/>} label="Conversão comercial" value={`${conversion}%`} note="Conversão acumulada da carteira" scope="current" description="Negócios atualmente fechados divididos por todos os leads cadastrados, incluindo perdidos. Acumulado da carteira; não é a conversão do período selecionado."/>
   </div></section>
   <section className="dashboardKpiGroup" aria-label="Operação"><h3>Operação</h3><div className="dashboardKpis">
    <DashboardKpi icon={<BriefcaseBusiness/>} label="Projetos ativos" value={String(activeProjects.length)} note={`${projectAverage}% de progresso médio`} scope="current" tone="green" description="Quantidade de projetos atualmente ativos. O progresso médio considera apenas esses projetos."/>
    <DashboardKpi icon={<Clock3/>} label="Tarefas em aberto" value={String(openTasks.length)} note={`${overdueTasks.length} precisam de atenção`} scope="current" tone={overdueTasks.length?'orange':'green'} description="Todas as tarefas ainda não concluídas, independentemente da data de criação. Tarefas atrasadas são identificadas pelo prazo atual."/>
   </div></section>
   <section className="dashboardKpiGroup" aria-label="Financeiro"><h3>Financeiro</h3><div className="dashboardKpis">
    <DashboardKpi icon={<CircleDollarSign/>} label="Receita recebida" value={money(received)} note={`${receivedEntries.length} pagamentos no período`} scope="period" description="Soma dos pagamentos recebidos cuja data de recebimento (receivedAt) está no intervalo selecionado. O vencimento não determina este indicador."/>
    <DashboardKpi icon={<TrendingUp/>} label="Receita recorrente" value={money(mrr)} note={`${activeClients.length} contratos ativos`} scope="current" tone="blue" description="Soma das receitas mensais cadastradas dos clientes ativos. Previsão recorrente atual; não representa dinheiro recebido no período."/>
   </div></section>
  </div>
  {premium?<PremiumToday tasks={openTasks}/>:<p className="dashboardReadingNote">A meta comercial abaixo acompanha o mês atual e não muda com o filtro de período.</p>}
  {!premium&&goalPanel}
  <div className="dashboardMainGrid">
   {!premium&&revenuePanel}
   <section className="card agencyPulse"><DashboardTitle title="Saúde da operação" subtitle="Tarefas no período · projetos e conversão no estado atual"/><Pulse label="Conclusão de tarefas no período" value={taskRate} icon={<CheckCircle2/>} tone="green"/><Pulse label="Progresso atual dos projetos" value={projectAverage} icon={<Target/>} tone="blue"/><Pulse label="Conversão comercial acumulada" value={conversion} icon={<Funnel/>} tone="purple"/><div className="attentionBox"><AlertTriangle/><div><b>{overdueTasks.length} tarefas atrasadas agora</b><span>Revise responsáveis e prazos prioritários.</span></div><a href="/tasks">Ver tarefas</a></div></section>
  </div>
  <div className="dashboardCharts">
   <section className="card funnelChart"><DashboardTitle title="Funil comercial" subtitle="Oportunidades por etapa no período" action={<a href="/crm">Abrir CRM <ArrowRight/></a>}/><DeferredChart kind="funnel" data={funnelData}/></section>
   <section className="card taskDistribution"><DashboardTitle title="Distribuição de tarefas" subtitle={`${periodTasks.length} tarefas consideradas no período`}/><div className="taskBars">{taskData.map(item=><div key={item.name}><span><b>{item.name}</b><em>{item.value}</em></span><i><strong style={{width:`${periodTasks.length?item.value/periodTasks.length*100:0}%`,background:item.color}}/></i></div>)}</div><a className="dashboardTextLink" href="/tasks">Gerenciar tarefas <ArrowRight/></a></section>
   <section className="card projectProgress"><DashboardTitle title="Progresso dos projetos" subtitle="Projetos ativos por evolução"/><DeferredChart kind="projects" data={projectData}/></section>
  </div>
  <div className="dashboardBottom">
   <section className="card priorityTasks"><DashboardTitle title="Prioridades da equipe" subtitle="Tarefas abertas com maior urgência" action={<a href="/tasks">Ver todas <ArrowRight/></a>}/>{priorities.map(task=><PriorityTask key={task.id} task={task} client={clients.find(client=>client.id===task.clientId)}/>)}</section>
   <section className="card dashboardActivity"><DashboardTitle title="Atividade recente" subtitle={`Atualizações encontradas — ${periods[period].label.toLowerCase()}`}/>{activity.map((item,index)=><Activity key={`${item.type}-${index}`} item={item}/>)}{!activity.length&&<div className="dashboardEmpty"><Clock3/><span>Nenhuma atividade registrada neste período.</span></div>}</section>
  </div>
 </main>
}

function DeferredChart({kind,data}:{kind:'revenue'|'funnel'|'projects';data:any[]}){
 const host=useRef<HTMLDivElement>(null),[nearViewport,setNearViewport]=useState(false);
 useEffect(()=>{const element=host.current;if(!element)return;const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){setNearViewport(true);observer.disconnect()}},{rootMargin:'160px'});observer.observe(element);return()=>observer.disconnect()},[]);
 const className=`dashboardChartPlaceholder ${nearViewport?'loading':''}`;
 return <div ref={host} className={className} aria-label="Gráfico">
  {nearViewport?<Suspense fallback={<div className="chartLoadingLines"/>}><DashboardCharts kind={kind} data={data}/></Suspense>:<div className="chartLoadingLines"/>}
 </div>
}

function PriorityTask({task,client}:{task:Task;client?:Client}){return <article><span className={`priorityDot ${task.priority}`}/><div><b>{task.title}</b><small>{client?.companyName||'Todos os clientes'}</small></div><span className={`dueDate ${isTaskOverdue(task)?'late':''}`}>{new Date(`${task.dueDate}T12:00:00`).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'})}</span></article>}
function Activity({item}:{item:{type:string;title:string;detail:string;date?:string}}){return <article><span className={`activityIcon ${item.type}`}>{item.type==='finance'?<WalletCards/>:item.type==='task'?<CheckCircle2/>:<Users/>}</span><div><b>{item.title}</b><small>{item.detail}</small></div><time>{relativeDate(item.date)}</time></article>}
function buildRevenueData(period:Period,entries:FinancialEntry[],mrr:number,range:DashboardPeriodRange){const now=new Date(),total=period==='month'?Math.max(1,Math.ceil(now.getDate()/7)):period==='30d'?5:period==='90d'?3:period==='6m'?6:12,isWeeks=period==='30d'||period==='month';return Array.from({length:total},(_,index)=>{let end=new Date(),start=new Date();if(period==='month'){start.setFullYear(now.getFullYear(),now.getMonth(),1+index*7);start.setHours(0,0,0,0);end.setTime(start.getTime());end.setDate(Math.min(start.getDate()+6,new Date(now.getFullYear(),now.getMonth()+1,0).getDate()));end.setHours(23,59,59,999)}else if(isWeeks){end.setDate(end.getDate()-(total-1-index)*7);end.setHours(23,59,59,999);start.setTime(end.getTime());start.setDate(start.getDate()-6);start.setHours(0,0,0,0)}else{end.setMonth(end.getMonth()-(total-1-index),1);end.setMonth(end.getMonth()+1,0);end.setHours(23,59,59,999);start.setFullYear(end.getFullYear(),end.getMonth(),1);start.setHours(0,0,0,0)}if(start<range.from)start=new Date(range.from);if(end>range.to)end=new Date(range.to);const dueItems=entries.filter(entry=>dateBetween(entry.dueDate,start,end)),receivedItems=entries.filter(entry=>entry.status==='received'&&dateBetween(entry.receivedAt,start,end)),extra=dueItems.filter(entry=>entry.kind!=='recurring').reduce((sum,entry)=>sum+entry.value,0);return {label:isWeeks?`${start.getDate()}/${start.getMonth()+1}`:start.toLocaleDateString('pt-BR',{month:'short'}).replace('.',''),previsto:(period==='month'?mrr/total:isWeeks?mrr/4:mrr)+extra,recebido:receivedItems.reduce((sum,entry)=>sum+entry.value,0)}})}
function dateBetween(value:string|undefined,from:Date,to:Date){const date=parseDate(value);return Boolean(date&&date>=from&&date<=to)}
function priorityValue(priority:Task['priority']){return {low:1,medium:2,high:3,urgent:4}[priority]}
function relativeDate(value?:string){const date=parseDate(value);if(!date)return 'Agora';const days=Math.max(0,Math.floor((Date.now()-date.getTime())/86400000));return days===0?'Hoje':days===1?'Ontem':`${days} dias`}
function DashboardKpi({icon,label,value,note,tone='',scope,description}:{icon:React.ReactNode;label:string;value:string;note:string;tone?:string;scope:'period'|'current';description:string}){return <article><span className={`dashboardKpiIcon ${tone}`}>{icon}</span><div><small>{label} <MetricHelp label={label} description={description}/></small><strong>{value}</strong><em>{note}</em><MetricScope scope={scope}/></div></article>}
const chartExplanations:Record<string,string>={
 'Receita e previsão':'Recebido usa a data de recebimento no período. A previsão distribui a receita mensal atual e adiciona lançamentos não recorrentes pelo vencimento; não é receita histórica realizada.',
 'Saúde da operação':'Combina o estado atual de projetos e leads com o status atual das tarefas relacionadas ao período. Consulte a identificação de cada indicador.',
 'Funil comercial':'Etapa atual dos leads criados no período (ou atualizados, quando não há data de criação). Não representa o histórico de transições entre etapas.',
 'Distribuição de tarefas':'Status atual das tarefas criadas, atualizadas ou com prazo no intervalo selecionado. Não representa apenas tarefas concluídas dentro do período.',
 'Progresso dos projetos':'Progresso atual dos primeiros sete projetos ativos, sem restrição pelo período selecionado.',
 'Prioridades da equipe':'Até cinco tarefas abertas, ordenadas por prioridade e prazo, independentemente do período.',
 'Atividade recente':'Clientes e tarefas concluídas pela última atualização no período; pagamentos pela data de recebimento.'
};
function DashboardTitle({title,subtitle,action}:{title:string;subtitle:string;action?:React.ReactNode}){const scope=title==='Progresso dos projetos'||title==='Prioridades da equipe'?'current':'period';return <div className="connectedTitle"><div><h3>{title}<MetricHelp label={title} description={chartExplanations[title]||subtitle}/></h3><p>{subtitle}</p>{!['Receita e previsão','Saúde da operação'].includes(title)&&<MetricScope scope={scope}/>}</div>{action}</div>}
function Pulse({label,value,icon,tone}:{label:string;value:number;icon:React.ReactNode;tone:string}){const period=label==='Conclusão de tarefas no período';const description=period?'Percentual atualmente concluído entre tarefas criadas, atualizadas ou com prazo no período. Não é um histórico de conclusões.':label==='Progresso atual dos projetos'?'Média do progresso dos projetos atualmente ativos.':'Negócios atualmente fechados divididos pelo total de leads cadastrados, sem filtro de período.';return <div className="pulseRow"><span className={`pulseIcon ${tone}`}>{icon}</span><div><p><b>{label}<MetricHelp label={label} description={description}/></b><strong>{value}%</strong></p><i><em style={{width:`${Math.min(100,value)}%`}}/></i><MetricScope scope={period?'period':'current'}/></div></div>}
