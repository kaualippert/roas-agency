import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {Bell,ChevronDown,LogOut,Menu,PanelLeftClose,PanelLeftOpen,Settings} from 'lucide-react';
import {Link,useLocation} from 'react-router-dom';
import {signOut} from 'firebase/auth';
import type {AccessArea,TeamMember} from '../types';
import {auth} from '../firebase';
import {canAccessPath,memberRoles} from './access-control';
import {navGroups,pageMeta} from './navigation';
import SaveStatusIndicator from '../SaveStatusIndicator';

export type LayoutNotification={read:boolean};

const initials=(name:string)=>name.split(' ').slice(0,2).map(part=>part[0]).join('').toUpperCase();

export default function AppHeader({onMenu,sidebarOpen,mobile,member,accessAreas,notifications}:{onMenu:()=>void;sidebarOpen:boolean;mobile:boolean;member?:TeamMember;accessAreas?:AccessArea[];notifications:LayoutNotification[]}){
 const location=useLocation();
 const profileRef=useRef<HTMLDivElement>(null);
 const profileTrigger=useRef<HTMLButtonElement>(null),profileMenuId=useId();
 const [profileOpen,setProfileOpen]=useState(false);
 const parts=location.pathname.split('/').filter(Boolean),key=parts.slice(0,2).join('/')||'dashboard';
 const meta=pageMeta[key]||pageMeta[parts[0]]||pageMeta.dashboard;
 const group=navGroups.find(group=>group.items.some(item=>item.path===key||item.path===parts[0]))?.label;
 const name=auth.currentUser?.displayName||member?.name||auth.currentUser?.email||'Usuário';
 const email=auth.currentUser?.email||member?.email||'';
 const role=memberRoles(member)[0]||'Usuário autenticado';
 const unread=notifications.filter(item=>!item.read).length;
 useEffect(()=>{setProfileOpen(false)},[location.pathname]);
 useEffect(()=>{
  if(!profileOpen)return;
  profileRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  const close=(event:MouseEvent)=>{if(!profileRef.current?.contains(event.target as Node))setProfileOpen(false)};
  document.addEventListener('mousedown',close);
  return()=>document.removeEventListener('mousedown',close);
 },[profileOpen]);
 const handleProfileKeys=(event:KeyboardEvent<HTMLDivElement>)=>{
  if(!profileOpen)return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setProfileOpen(false);profileTrigger.current?.focus();return}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  const items=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  if(!items.length)return;
  event.preventDefault();
  const index=items.indexOf(document.activeElement as HTMLElement);
  const next=event.key==='Home'||index<0&&event.key==='ArrowDown'?0:event.key==='End'||index<0?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[next].focus();
 };
 const openNotifications=()=>window.dispatchEvent(new CustomEvent('roas-notifications-toggle'));
 const menuLabel=mobile?(sidebarOpen?'Fechar menu':'Abrir menu'):(sidebarOpen?'Recolher menu lateral':'Expandir menu lateral');
 return <header className="appHeader">
  <button className="mobileMenu appMenuToggle iconBtn" type="button" onClick={onMenu} aria-label={menuLabel} title={menuLabel} aria-expanded={sidebarOpen} aria-controls="app-sidebar">{mobile?<Menu aria-hidden="true"/>:sidebarOpen?<PanelLeftClose aria-hidden="true"/>:<PanelLeftOpen aria-hidden="true"/>}</button>
  <div className="headTitle">{group&&group.toLocaleLowerCase('pt-BR')!==meta.title.toLocaleLowerCase('pt-BR')&&<span className="appHeaderSection">{group}</span>}<h1>{meta.title}</h1><p>{meta.sub}</p></div>
  <div className="headerSpacer"/>
  <SaveStatusIndicator/>
  <button className="iconBtn notification" type="button" aria-label="Abrir notificações" title={unread?`${unread} não lida(s)`:'Notificações'} onClick={openNotifications}><Bell aria-hidden="true"/>{unread>0&&<i aria-hidden="true">{unread>99?'99+':unread}</i>}</button>
  <div className="profileSession" ref={profileRef} onKeyDown={handleProfileKeys} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))setProfileOpen(false)}}>
   <button ref={profileTrigger} type="button" className="profile" title="Abrir menu do perfil" aria-label="Abrir menu do perfil" aria-haspopup="menu" aria-controls={profileOpen?profileMenuId:undefined} aria-expanded={profileOpen} onClick={()=>setProfileOpen(value=>!value)} onKeyDown={event=>{if(!profileOpen&&event.key==='ArrowDown'){event.preventDefault();setProfileOpen(true)}}}><div className="userAvatar" aria-hidden="true">{initials(name)}</div><div><b>{name}</b><small>{role}</small></div><ChevronDown aria-hidden="true"/></button>
   {profileOpen&&<div className="profileMenu" role="menu" id={profileMenuId} aria-label="Menu do perfil">
    <div className="profileMenuIdentity"><b>{name}</b>{email&&<small>{email}</small>}</div>
    {canAccessPath(member,'/settings',accessAreas)&&<Link role="menuitem" tabIndex={-1} className="profileMenuLink" to="/settings" onClick={()=>setProfileOpen(false)}><Settings aria-hidden="true"/><span><b>Configurações</b><small>Conta e preferências</small></span></Link>}
    <button type="button" role="menuitem" tabIndex={-1} className="profileLogout" onClick={()=>void signOut(auth)}><LogOut aria-hidden="true"/><span><b>Sair da conta</b><small>Encerrar esta sessão</small></span></button>
   </div>}
  </div>
 </header>
}
