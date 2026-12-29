import {dashboardDateInRange,type DashboardPeriodRange} from './dashboard-period';

export function historicalLtv(clients:{id:string;status:string}[],entries:{clientId:string;status:string;value:number}[]){
 const inactive=new Set(clients.filter(c=>c.status==='inactive').map(c=>c.id));
 const paid=new Set<string>();
 let total=0;
 for(const entry of entries){
  if(entry.status!=='received'||!inactive.has(entry.clientId)||!Number.isFinite(entry.value))continue;
  total+=entry.value;paid.add(entry.clientId);
 }
 return {count:paid.size,value:paid.size?total/paid.size:null};
}

type DatedFinancialEntry={status:'pending'|'received';dueDate:string;receivedAt?:string};

export function dueEntriesInRange<T extends DatedFinancialEntry>(entries:T[],range:DashboardPeriodRange){
 return entries.filter(entry=>dashboardDateInRange(entry.dueDate,range));
}

export function receivedEntriesInRange<T extends DatedFinancialEntry>(entries:T[],range:DashboardPeriodRange){
 return entries.filter(entry=>entry.status==='received'&&dashboardDateInRange(entry.receivedAt,range));
}
