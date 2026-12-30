import {useEffect,useState} from 'react';
import {Clapperboard,Image as ImageIcon,Play,RefreshCw} from 'lucide-react';
import {formatMarketingMetric} from './marketing-dashboard-config';
import {Modal} from './components/ui';
import {defaultWinningMetrics,marketingMetricCatalog,metricValue,type MarketingMetricKey} from './marketing-dashboard-config';
import {lowerWins,winningLabel,type rankWinningAds} from './winning-ads';
import {Settings2} from 'lucide-react';
import './winning-ads.css';
import {loadMetaAdCreatives,type MarketingAdCreativeMedia} from './marketing-oauth-client';

type Props={ads:ReturnType<typeof rankWinningAds>;metrics?:MarketingMetricKey[];resultsOnly:boolean;onSave:(metrics:MarketingMetricKey[],only:boolean)=>void};

export default function MarketingWinningAds({ads,metrics:chosen,resultsOnly,onSave}:Props){
 const metrics=chosen||defaultWinningMetrics;
 const [editing,setEditing]=useState(false);
 const [media,setMedia]=useState<Record<string,MarketingAdCreativeMedia>>({}),[loading,setLoading]=useState(false),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const requestKey=JSON.stringify(ads.map(item=>({integrationId:item.integrationId,clientId:item.clientId,adId:item.ad.id}))
  .sort((a,b)=>a.integrationId.localeCompare(b.integrationId)||a.adId.localeCompare(b.adId)));
 useEffect(()=>{
  const controller=new AbortController();
  const requestedAds=JSON.parse(requestKey) as Array<{integrationId:string;clientId:string;adId:string}>;
  if(!requestedAds.length){setMedia({});setError(false);setLoading(false);return()=>controller.abort()}
  const groups=new Map<string,Array<{clientId:string;adId:string}>>();
  for(const item of requestedAds)groups.set(item.integrationId,[...(groups.get(item.integrationId)||[]),item]);
  setLoading(true);setError(false);
  // Só dispare a consulta se este efeito continuar ativo após a montagem.
  const timer=window.setTimeout(()=>void Promise.all([...groups].map(async([integrationId,items])=>{
   try{
    const result=await loadMetaAdCreatives({integrationId,clientId:items[0].clientId,adIds:items.map(item=>item.adId)},controller.signal);
    return {items:result.media.map(item=>[`${integrationId}:${item.adId}`,item] as const),failed:false};
   }catch{return {items:[] as Array<readonly [string,MarketingAdCreativeMedia]>,failed:true}}
  })).then(results=>{
   if(controller.signal.aborted)return;
   setMedia(Object.fromEntries(results.flatMap(result=>result.items)));
   setError(results.some(result=>result.failed));
  }).finally(()=>{if(!controller.signal.aborted)setLoading(false)}),0);
  return()=>{window.clearTimeout(timer);controller.abort()};
 },[requestKey,attempt]);

 return <section className="card marketingWinningAds" aria-labelledby="marketing-winning-ads-title" aria-busy={loading}>
  <header><div><span><Clapperboard aria-hidden="true"/> CRIATIVOS DE DESTAQUE</span><h3 id="marketing-winning-ads-title">Anúncios vencedores</h3><p>{lowerWins(metrics[0])?'Menor':'Maior'} {winningLabel(metrics[0])} primeiro · {ads.length} de até 6 anúncios</p></div>
   <button type="button" className="marketingTableSettings" onClick={()=>setEditing(true)}><Settings2/> Definir métricas</button>
  </header>
  {editing&&<WinningEditor metrics={chosen} resultsOnly={resultsOnly} onSave={onSave} close={()=>setEditing(false)}/>}
  {error&&<div className="marketingWinningAdsError" role="alert"><span>Não foi possível carregar as artes da Meta.</span><button type="button" onClick={()=>{setError(false);setAttempt(value=>value+1)}}><RefreshCw/> Tentar novamente</button></div>}
  {!ads.length?<div className="marketingWinningAdsEmpty"><ImageIcon/><span>Nenhum anúncio com os critérios atuais neste período. Altere as métricas ou o período.</span></div>:<div className="marketingWinningAdsGrid">{ads.map(({ad,integrationId})=>{
   const creative=media[`${integrationId}:${ad.id}`];
   return <article key={`${integrationId}:${ad.id}`}>
    <div className="marketingWinningAdMedia">
     {creative?.videoUrl?<video aria-label={`Vídeo do anúncio ${ad.name}`} controls playsInline preload="none" poster={creative.imageUrl||undefined} src={creative.videoUrl}/>:creative?.imageUrl?<img src={creative.imageUrl} alt={`Arte do anúncio ${ad.name}`} loading="lazy" referrerPolicy="no-referrer"/>:<div className="marketingWinningAdPlaceholder"><ImageIcon/><span>{creative?.mediaType==='video'?'Prévia do vídeo indisponível':'Arte indisponível'}</span></div>}
     {creative?.mediaType==='video'&&!creative.videoUrl&&<span className="marketingWinningAdType"><Play aria-hidden="true"/> Vídeo</span>}
     {creative?.videoUrl&&<span className="marketingWinningAdType"><Play aria-hidden="true"/> Vídeo</span>}
    </div>
    <div className="marketingWinningAdInfo"><div><b title={ad.name}>{ad.name}</b><small title={ad.campaignName}>{ad.campaignName}</small></div><dl data-size={metrics.length}>{metrics.map(id=>{
     const value=metricValue(ad,id);
     return <div key={id}><dt>{winningLabel(id)}</dt><dd>{lowerWins(id)&&!value?'—':formatMarketingMetric(id,value)}</dd></div>;
    })}</dl></div>
   </article>;
  })}</div>}
  {loading&&<p className="marketingWinningAdsLoading" role="status">Carregando artes e vídeos da Meta…</p>}
 </section>;
}

function WinningEditor({metrics,resultsOnly,onSave,close}:Omit<Props,'ads'>&{close:()=>void}){
 const [ids,setIds]=useState(metrics||[]),[only,setOnly]=useState(resultsOnly);
 const categories=[...new Set(marketingMetricCatalog.map(item=>item.category))];
 return <Modal title="Métricas dos anúncios vencedores" onClose={close}>
  <div className="winningEditor">
   <p>A primeira métrica classifica os anúncios deste cliente. As demais aparecem nos cards e desempatam na ordem escolhida.</p>
   {Array.from({length:Math.min(4,ids.length+1)},(_,index)=>{
    const id=ids[index];
    return <div className="winningField" key={index}>
     <label htmlFor={`winner-${index}`}>{!index?'Métrica principal':id?`Desempate ${index}`:'Adicionar métrica'}</label>
     {id&&<small>{lowerWins(id)?'↓ Menor custo':'↑ Maior valor'}</small>}
     <select id={`winner-${index}`} value={id||''} onChange={event=>{
      const next=event.target.value as MarketingMetricKey;
      if(!next){setIds(ids.filter((_,i)=>i!==index));return}
      const updated=[...ids],previous=ids.indexOf(next);
      if(previous>=0)updated[previous]=id;
      updated[index]=next;
      setIds(updated);
     }}>
      {(!id||index>0)&&<option value="">{id?'Remover métrica':'Escolha uma métrica…'}</option>}
      {categories.map(category=><optgroup key={category} label={category}>
       {marketingMetricCatalog.filter(item=>item.category===category).map(item=><option key={item.id} value={item.id} disabled={!id&&ids.includes(item.id)}>{item.label}</option>)}
      </optgroup>)}
     </select>
    </div>;
   })}
   {!ids.length?null:ids[0]==='results'?<label className="marketingWinningAdsPreference"><input type="checkbox" checked={only} onChange={event=>setOnly(event.target.checked)}/> Somente anúncios com resultados</label>:
    <p>Entram anúncios com {winningLabel(ids[0])} acima de zero, mesmo sem leads ou conversas.</p>}
   <div className="formActions"><button type="button" className="btn secondary" onClick={close}>Cancelar</button><button type="button" className="btn" disabled={!ids.length} onClick={()=>{onSave(ids,only);close()}}>Salvar critérios</button></div>
  </div>
 </Modal>;
}
