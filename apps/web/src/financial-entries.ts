import type {Client,Project} from './types';

export type EntryKind='recurring'|'variable'|'one_off';
export type EntryStatus='pending'|'received';
export type PaymentMethod='pix'|'boleto'|'transfer'|'card'|'other';
export type FinancialEntry={
  id:string;
  clientId:string;
  projectId?:string;
  serviceId?:string;
  source?:'manual'|'client'|'project';
  description:string;
  kind:EntryKind;
  value:number;
  dueDate:string;
  status:EntryStatus;
  receivedAt?:string;
  paymentMethod?:PaymentMethod;
  notes:string;
  createdAt:string;
  updatedAt:string;
};

const today=()=>new Date().toISOString().slice(0,10);
export const currentBillingDate=(paymentDay?:number,reference=new Date())=>{
  const now=reference,lastDay=new Date(now.getFullYear(),now.getMonth()+1,0).getDate(),day=Math.min(lastDay,Math.max(1,paymentDay||10));
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
};
function monthlyClientKey(entry:FinancialEntry){
  if(entry.kind!=='recurring'||entry.projectId||entry.source==='project')return null;
  return `client-finance-${entry.clientId}-${entry.dueDate.slice(0,7)}`;
}

export function duplicatesMonthlyCharge(entries:FinancialEntry[],candidate:FinancialEntry){
  const key=monthlyClientKey(candidate);
  return key!==null&&entries.some(entry=>monthlyClientKey(entry)===key&&(
    entry.source==='client'||(entry.serviceId||'')===(candidate.serviceId||'')
  ));
}

export function syncClientMonthlyEntries(entries:FinancialEntry[],clients:Client[],reference=new Date()){
  const month=currentBillingDate(1,reference).slice(0,7);
  // Uma recorrência manual da competência já representa o contrato, mesmo se paga.
  const covered=new Set(entries.flatMap(entry=>[entry.id,monthlyClientKey(entry)]));
  const additions:FinancialEntry[]=[],now=reference.toISOString();
  for(const client of clients){
    const id=`client-finance-${client.id}-${month}`;
    if(!client.id||covered.has(id)||client.status!=='active'||!Number.isFinite(client.monthlyRevenue)||client.monthlyRevenue<=0)continue;
    if(client.startDate&&client.startDate.slice(0,7)>month)continue;
    const dueDate=currentBillingDate(client.paymentDay,reference);
    const start=client.startDate?.slice(0,10);
    additions.push({
      id,clientId:client.id,source:'client',description:`Mensalidade · ${client.companyName}`,
      kind:'recurring',value:client.monthlyRevenue,dueDate:start&&start>dueDate?start:dueDate,
      status:'pending',notes:'',createdAt:now,updatedAt:now,
    });
    covered.add(id);
  }
  return additions.length?[...additions,...entries]:entries;
}

const pricingType=(project:Project)=>project.pricingType||'monthly';
const projectValue=(project:Project)=>pricingType(project)==='variable'?(project.variableValue??project.monthlyValue):project.monthlyValue;
const automaticId=(projectId:string)=>`project-finance-${projectId}`;

export function syncProjectFinancialEntry(entries:FinancialEntry[],project:Project,client?:Client){
  const existing=entries.find(entry=>entry.projectId===project.id&&entry.source==='project')||entries.find(entry=>entry.id===automaticId(project.id));
  const value=projectValue(project);
  if(project.status==='cancelled'||value<=0){
    return entries.filter(entry=>!(entry.projectId===project.id&&entry.source==='project'&&entry.status!=='received')&&!(entry.id===automaticId(project.id)&&entry.status!=='received'));
  }
  if(existing?.status==='received')return entries;
  const now=new Date().toISOString(),variable=pricingType(project)==='variable';
  const nextDueDate=variable?(project.dueDate||existing?.dueDate||today()):(existing?.dueDate||currentBillingDate(client?.paymentDay));
  const nextKind:EntryKind=variable?'variable':'recurring';
  const nextDescription=variable?`Projeto: ${project.name}`:`Mensalidade do projeto: ${project.name}`;
  const nextServiceId=project.serviceIds?.[0];
  if(existing&&existing.clientId===project.clientId&&existing.serviceId===nextServiceId&&existing.description===nextDescription&&existing.kind===nextKind&&existing.value===value&&existing.dueDate===nextDueDate&&existing.status==='pending'&&existing.source==='project')return entries;
  const entry:FinancialEntry={
    id:existing?.id||automaticId(project.id),
    clientId:project.clientId,
    projectId:project.id,
    serviceId:nextServiceId,
    source:'project',
    description:nextDescription,
    kind:nextKind,
    value,
    dueDate:nextDueDate,
    status:'pending',
    notes:'Movimentação gerada automaticamente a partir do projeto.',
    createdAt:existing?.createdAt||now,
    updatedAt:now,
  };
  return existing?entries.map(item=>item.id===existing.id?entry:item):[entry,...entries];
}

export function syncProjectsFinancialEntries(entries:FinancialEntry[],projects:Project[],clients:Client[]){
  return projects.reduce((current,project)=>syncProjectFinancialEntry(current,project,clients.find(client=>client.id===project.clientId)),entries);
}

export function removeProjectFinancialEntry(entries:FinancialEntry[],projectId:string){
  return entries.filter(entry=>!((entry.projectId===projectId||entry.id===automaticId(projectId))&&entry.source==='project'&&entry.status!=='received'));
}
