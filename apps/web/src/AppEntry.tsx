import {lazy,Suspense} from 'react';
import {useLocation} from 'react-router-dom';

const PublicInformationPage=lazy(()=>import('./PublicInformationPage'));
const Review=lazy(()=>import('./SocialReview'));
const ProtectedApp=lazy(()=>import('./ProtectedApp'));
const SurveyPage=lazy(()=>import('./SurveyPage'));

export default function AppEntry(){
 const pathname=useLocation().pathname.replace(/\/$/,'');
 if(pathname==='/portal/satisfacao')return <Suspense fallback={null}><SurveyPage/></Suspense>;
 if(pathname==='/portal/aprovacao')return <Suspense fallback={null}><Review/></Suspense>;
 const publicPage=pathname==='/privacidade'?'privacy':pathname==='/termos'?'terms':pathname==='/sobre'?'about':null;
 return <Suspense fallback={<main className="routeLoading" role="status">Carregando…</main>}>{publicPage?<PublicInformationPage page={publicPage}/>:<ProtectedApp/>}</Suspense>;
}
