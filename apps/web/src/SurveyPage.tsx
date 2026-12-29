import {useState} from 'react';
import './survey.css';

export default function SurveyPage(){
 const [busy,setBusy]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
 return <main className="surveyPage"><small>ROAS · EXPERIÊNCIA DO CLIENTE</small>
 {done?<h1>Obrigado pela sua avaliação!</h1>:<form onSubmit={async event=>{
  event.preventDefault();if(busy)return;
  const data=new FormData(event.currentTarget);
  setBusy(true);setError('');
  try{
   const response=await fetch((import.meta.env.VITE_API_URL||'/api').replace(/\/$/,'')+'/surveys/answer',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:location.hash.slice(1),csat:Number(data.get('csat')),nps:Number(data.get('nps'))})});
   if(!response.ok)throw Error((await response.json()).error);
   setDone(true);
  }catch(e){setError((e as Error).message||'Não foi possível enviar. Tente novamente.')}finally{setBusy(false)}
 }}>
 <h1>Como está sua experiência com a agência?</h1>
 <p>Uma resposta por cliente. As notas ficam vinculadas à empresa e são exibidas em conjunto no painel da agência.</p>
 {([['csat','Qual é a sua satisfação com os serviços?',1,5,'1 · Muito insatisfeito','5 · Muito satisfeito'],['nps','Qual a chance de recomendar a agência?',0,10,'0 · Nenhuma','10 · Muito alta']] as const).map(([name,title,min,max,low,high])=>
 <fieldset key={name}><legend>{title}</legend><div>{Array.from({length:max-min+1},(_,i)=><label key={i}><input required type="radio" name={name} value={min+i}/><span>{min+i}</span></label>)}</div><small>{low} — {high}</small></fieldset>)}
 {error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'Enviando…':'Enviar avaliação'}</button></form>}
 </main>;
}
