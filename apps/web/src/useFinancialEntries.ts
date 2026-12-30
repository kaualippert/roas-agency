import {useEffect,useState} from 'react';
import {useStoreData} from './app/useStoreData';
import {monthKey} from './finance-helpers';
import {syncClientMonthlyEntries,type FinancialEntry} from './financial-entries';
import {store} from './storage';
import type {Client} from './types';

export function useFinancialEntries(clients:Client[]){
 const result=useStoreData<FinancialEntry[]>('financial_entries',[]);
 const [month,setMonth]=useState(()=>monthKey());
 useEffect(()=>{
  const refresh=()=>setMonth(monthKey());
  const timer=window.setInterval(refresh,60000);
  window.addEventListener('focus',refresh);
  return ()=>{window.clearInterval(timer);window.removeEventListener('focus',refresh)};
 },[]);
 useEffect(()=>{
  const sync=()=>{
   if(store.saveStatus().recoverable)return;
   const current=store.get<FinancialEntry[]>('financial_entries',[]);
   const next=syncClientMonthlyEntries(current,store.get<Client[]>('clients',[]));
   if(next!==current)store.set('financial_entries',next);
  };
  if(!store.saveStatus().recoverable){sync();return}
  window.addEventListener('roas-save-status',sync);
  return ()=>window.removeEventListener('roas-save-status',sync);
 },[clients,month]);
 return result;
}
