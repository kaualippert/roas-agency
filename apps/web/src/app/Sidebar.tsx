import {NavLink} from 'react-router-dom';
import {X} from 'lucide-react';
import type {AccessArea,TeamMember} from '../types';
import {useAccessibleDialog} from '../useAccessibleDialog';
import AgencyLogo from './AgencyLogo';
import {canAccessPath} from './access-control';
import {navGroups} from './navigation';

export default function Sidebar({open,mobile,member,accessAreas,onClose}:{open:boolean;mobile:boolean;member?:TeamMember;accessAreas?:AccessArea[];onClose:()=>void}){
 const dialog=mobile&&open;
 const sidebar=useAccessibleDialog<HTMLElement>({open:dialog,onClose});
 return <aside ref={sidebar} id="app-sidebar" className={`sidebar ${open?'open':'closed'}`} inert={mobile&&!open} role={dialog?'dialog':undefined} aria-modal={dialog||undefined} aria-label={dialog?'Menu do aplicativo':undefined} tabIndex={dialog?-1:undefined}>
  <div className="sideTop"><AgencyLogo/>{dialog&&<button type="button" className="iconBtn sidebarClose" aria-label="Fechar menu" onClick={onClose}><X aria-hidden="true"/></button>}</div>
  <nav aria-label="Navegação principal">{navGroups.map(group=>{
   const items=group.items.filter(item=>canAccessPath(member,`/${item.path}`,accessAreas));
   if(!items.length)return null;
   return <div className="navGroup" key={group.label} role="group" aria-label={group.label||undefined}>
    {group.label&&<span aria-hidden={!open}>{group.label}</span>}
    {items.map(({path,label,icon:Icon})=><NavLink key={path} title={!open?label:undefined} aria-label={label} to={`/${path}`} onClick={mobile?onClose:undefined}><Icon aria-hidden="true"/>{open&&<em>{label}</em>}</NavLink>)}
   </div>
  })}</nav>
 </aside>
}
