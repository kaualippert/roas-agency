import {useEffect,useState} from 'react';
import {useLocation} from 'react-router-dom';
import type {CurrentAccess,TeamMember} from '../types';
import {auth} from '../firebase';
import {store} from '../storage';
import AccessDenied from './AccessDenied';
import {canAccessPath} from './access-control';
import AppHeader,{type LayoutNotification} from './AppHeader';
import Sidebar from './Sidebar';
import './access-control.css';
import './interface-refinement.css';

const mobileQuery='(max-width: 800px)';
const sidebarPreference='roas_sidebar_open';
const sidebarChange='roas-sidebar-toggle';

export default function AppLayout({children}:{children:React.ReactNode}){
 const location=useLocation();
 const [mobile,setMobile]=useState(()=>window.matchMedia(mobileQuery).matches);
 const [sidebarOpen,setSidebarOpen]=useState(()=>!mobile&&localStorage.getItem(sidebarPreference)!=='false');
 const [team,setTeam]=useState<TeamMember[]>(()=>store.get('team',[]));
 const [access,setAccess]=useState<CurrentAccess|null>(()=>store.access());
 const [notifications,setNotifications]=useState<LayoutNotification[]>(()=>store.get('notifications',[]));
 const [syncConflict,setSyncConflict]=useState('');
 useEffect(()=>{
  const update=()=>{setTeam(store.get('team',[]));setAccess(store.access());setNotifications(store.get('notifications',[]))};
  window.addEventListener('roas-change',update);
  update();
  return()=>window.removeEventListener('roas-change',update);
 },[]);
 useEffect(()=>{
  const show=(event:Event)=>{const detail=(event as CustomEvent<{message?:string}>).detail;setSyncConflict(detail?.message||'Outra pessoa alterou este registro. Os dados mais recentes foram carregados.')};
  window.addEventListener('roas-state-conflict',show);
  return()=>window.removeEventListener('roas-state-conflict',show);
 },[]);
 useEffect(()=>{
  const listener=(event:Event)=>{if(!window.matchMedia(mobileQuery).matches)setSidebarOpen(Boolean((event as CustomEvent).detail))};
  window.addEventListener(sidebarChange,listener);
  return()=>window.removeEventListener(sidebarChange,listener);
 },[]);
 useEffect(()=>{
  const media=window.matchMedia(mobileQuery);
  const sync=(event:MediaQueryListEvent)=>{setMobile(event.matches);setSidebarOpen(!event.matches&&localStorage.getItem(sidebarPreference)!=='false')};
  media.addEventListener('change',sync);
  return()=>media.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{if(window.matchMedia(mobileQuery).matches)setSidebarOpen(false)},[location.pathname]);
 const mobileMenuOpen=mobile&&sidebarOpen;
 useEffect(()=>{
  document.body.classList.toggle('mobileNavOpen',mobileMenuOpen);
  return()=>document.body.classList.remove('mobileNavOpen');
 },[mobileMenuOpen]);
 const email=auth.currentUser?.email?.toLowerCase();
 const member=access?.member||team.find(item=>item.status==='active'&&item.email.toLowerCase()===email);
 const verifiedAreas=access?.accessAreas;
 const allowed=canAccessPath(member||undefined,location.pathname,verifiedAreas);
 const closeMenu=()=>setSidebarOpen(false);
 const toggleMenu=()=>{
  const next=!sidebarOpen;
  setSidebarOpen(next);
  if(!mobile){localStorage.setItem(sidebarPreference,String(next));window.dispatchEvent(new CustomEvent(sidebarChange,{detail:next}))}
 };
 return <>
  <a className="skipToAppContent" href="#app-content" hidden={mobileMenuOpen}>Pular para o conteúdo</a>
  <Sidebar open={sidebarOpen} mobile={mobile} member={member||undefined} accessAreas={verifiedAreas} onClose={closeMenu}/>
  {mobileMenuOpen&&<div className="sidebarBackdrop" aria-hidden="true" onClick={closeMenu}/>}
  <div className={`shell ${sidebarOpen?'wide':'narrow'}`} inert={mobileMenuOpen}>
   <AppHeader onMenu={toggleMenu} sidebarOpen={sidebarOpen} mobile={mobile} member={member||undefined} accessAreas={verifiedAreas} notifications={notifications}/>
   {syncConflict&&<div className="syncConflictNotice" role="alert"><span><b>Alteração concorrente</b>{syncConflict}</span><button type="button" onClick={()=>setSyncConflict('')} aria-label="Fechar aviso">×</button></div>}
   <div id="app-content" className="appContent" tabIndex={-1}>{allowed?children:<AccessDenied member={member||undefined} accessAreas={verifiedAreas}/>}</div>
  </div>
 </>
}
