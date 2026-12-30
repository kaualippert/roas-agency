import {marketingMetricCatalog,metricValue,type MarketingMetricKey} from './marketing-dashboard-config';
import type {MarketingMetricsSnapshot,MarketingPerformanceRow} from './marketing-metrics';

export const lowerWins=(id:MarketingMetricKey)=>id.startsWith('costPer')||['cpm','cpc','cpp'].includes(id);
const shortLabels:Partial<Record<MarketingMetricKey,string>>={cpc:'CPC',cpm:'CPM',clicks:'Cliques',costPerResult:'Custo/resultado'};
export const winningLabel=(id:MarketingMetricKey)=>shortLabels[id]||marketingMetricCatalog.find(metric=>metric.id===id)?.label||id;

export function rankWinningAds(snapshots:MarketingMetricsSnapshot[],ids:MarketingMetricKey[],resultsOnly:boolean){
 const primary=ids[0];
 const compare=(a:MarketingPerformanceRow,b:MarketingPerformanceRow)=>{
  for(const id of ids){
   const left=metricValue(a,id),right=metricValue(b,id);
   if(left===right)continue;
   // Um custo sem denominador vem como zero e não representa um custo melhor.
   if(lowerWins(id))return !left?1:!right?-1:left-right;
   return right-left;
  }
  return a.id.localeCompare(b.id);
 };
 return snapshots.filter(snapshot=>snapshot.provider==='meta_ads')
  .flatMap(({integrationId,clientId,performanceRows})=>performanceRows
   .filter(ad=>ad.level==='ad'&&/^\d{1,32}$/.test(ad.id)&&
    (primary==='results'&&!resultsOnly||metricValue(ad,primary)>0))
   .map(ad=>({ad,integrationId,clientId})))
  .sort((a,b)=>compare(a.ad,b.ad)).slice(0,6);
}
