import {useEffect,useRef,useState} from 'react';
import {store} from './storage';
import type {GenericItem} from './types';
import './client-docs.css';
import ClientDocEditor from './ClientDocEditor';

export default function ClientDocsPanel({clientId,documents}:{clientId:string;documents:GenericItem[]}){
 const [selected,setSelected]=useState<string|null>(null),[title,setTitle]=useState(''),[text,setText]=useState(''),[dirty,setDirty]=useState(false),[message,setMessage]=useState('');
 const baseVersion=useRef<string|undefined>(undefined);
 const [editorKey,setEditorKey]=useState(0),[uploading,setUploading]=useState(false);
 const docs=documents.filter(item=>item.clientId===clientId&&item.category==='client-text-doc');
 useEffect(()=>{
  if(!dirty)return;
  const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue=''};
  window.addEventListener('beforeunload',warn);
  return()=>window.removeEventListener('beforeunload',warn);
 },[dirty]);
 const canLeave=()=>!uploading&&(!dirty||confirm('Descartar as alterações não salvas deste documento?'));
 const open=(doc?:GenericItem)=>{if(!canLeave())return;setEditorKey(current=>current+1);baseVersion.current=doc?.updatedAt;setSelected(doc?.id||'new');setTitle(doc?.name||'');setText(doc?.description||'');setDirty(false);setMessage('')};
 const save=(event:React.FormEvent)=>{
  event.preventDefault();if(!title.trim()||uploading)return;
  const all=store.get<GenericItem[]>('documents',[]),existing=all.find(item=>item.id===selected&&item.clientId===clientId&&item.category==='client-text-doc'),now=new Date().toISOString();
  if(selected!=='new'&&!existing){setMessage('O documento foi removido. Copie seu texto antes de sair.');return}
  if(existing&&existing.updatedAt!==baseVersion.current){setMessage('Este documento foi alterado em outra sessão. Copie seu texto e reabra o documento para conferir a versão atual.');return}
  const doc:GenericItem={...existing,id:existing?.id||crypto.randomUUID(),clientId,name:title.trim(),description:text,category:'client-text-doc',status:'active',value:0,createdAt:existing?.createdAt||now,updatedAt:now};
  store.set('documents',existing?all.map(item=>item.id===doc.id?doc:item):[doc,...all]);
  baseVersion.current=now;setSelected(doc.id);setDirty(false);setMessage('Documento enviado para salvamento. Acompanhe a sincronização no indicador do topo.');
 };
 const remove=(doc:GenericItem)=>{if(!confirm('Excluir este documento de texto?'))return;store.set('documents',store.get<GenericItem[]>('documents',[]).filter(item=>item.id!==doc.id||item.clientId!==clientId));if(selected===doc.id){setSelected(null);setDirty(false)}};
 return <section className="card clientDocs"><div className="clientDocsHead"><div><h2>Docs</h2><p>Briefings, anotações, links e referências deste cliente.</p></div><button type="button" className="btn" onClick={()=>open()}>+ Novo documento</button></div><div className="clientDocsLayout"><nav aria-label="Documentos do cliente">{docs.map(doc=><div key={doc.id}><button type="button" aria-pressed={selected===doc.id} onClick={()=>open(doc)}>{doc.name}</button><button type="button" aria-label={`Excluir documento ${doc.name}`} disabled={uploading} onClick={()=>remove(doc)}>×</button></div>)}{!docs.length&&<p>Nenhum documento criado.</p>}</nav>{selected?<form onSubmit={save}><label>Título do documento<input required maxLength={180} value={title} onChange={event=>{setTitle(event.target.value);setDirty(true);setMessage('')}} placeholder="Ex.: Briefing do primeiro mês"/></label><div><p className="clientDocFieldTitle">Texto do documento</p><ClientDocEditor key={editorKey} value={text} clientId={clientId} onBusyChange={setUploading} onChange={value=>{setText(value);setDirty(true);setMessage('')}}/></div><div className="clientDocsActions"><span role="status">{message|| (dirty?'Alterações não salvas':'')}</span><button type="submit" className="btn" disabled={!title.trim()||uploading}>Salvar documento</button></div></form>:<div className="clientDocsEmpty"><h3>Um espaço simples para escrever</h3><p>Crie um documento ou selecione um dos títulos ao lado.</p></div>}</div></section>;
}
