import {useEffect,useRef,useState} from 'react';
import {Bold,Italic,Underline,Strikethrough,List,ListOrdered,Link2,Unlink,ImagePlus,Undo2,Redo2} from 'lucide-react';
import DescriptionVisualEditor,{type DescriptionVisualHandle} from './DescriptionVisualEditor';
import {compactDocImage} from './doc-images';
import {loadClientFile,uploadClientFile} from './client-files';
import {descriptionToHtml} from './description-document';
import {validTaskLink} from './task-description';
import './description-document.css';

export default function ClientDocEditor({value,onChange,clientId,onBusyChange}:{value:string;onChange:(value:string)=>void;clientId:string;onBusyChange:(busy:boolean)=>void}){
 const visual=useRef<DescriptionVisualHandle>(null),host=useRef<HTMLDivElement>(null),input=useRef<HTMLInputElement>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[showLink,setShowLink]=useState(false),[url,setUrl]=useState(''),[label,setLabel]=useState('');
 const uploadLock=useRef(false);
 const [activeLink,setActiveLink]=useState('');
 useEffect(()=>{
  const element=host.current;if(!element)return;
  const controller=new AbortController(),seen=new WeakSet<HTMLImageElement>(),urls:string[]=[];
  const hydrate=()=>{for(const image of element.querySelectorAll<HTMLImageElement>('img[data-doc-image]')){
   if(seen.has(image))continue;seen.add(image);
   void loadClientFile(image.dataset.docImage!,controller.signal).then(blob=>{if(controller.signal.aborted)return;const src=URL.createObjectURL(blob);urls.push(src);image.src=src}).catch(()=>{if(!controller.signal.aborted)setError('Uma imagem não pôde ser carregada. Confira sua conexão e reabra o documento.');});
  }};
  hydrate();const observer=new MutationObserver(hydrate);observer.observe(element,{childList:true,subtree:true});
  return()=>{observer.disconnect();controller.abort();urls.forEach(src=>URL.revokeObjectURL(src))};
 },[]);
 const command=(name:string,value?:string)=>visual.current?.command(name,value);
 const addLink=()=>{
  const normalized=/^https?:\/\//i.test(url.trim())?url.trim():'https://'+url.trim();
  if(!url.trim()||!validTaskLink(normalized)){setError('Informe um link válido, como https://exemplo.com.');return}
  const name=(label.trim()||normalized).replace(/[\[\]\\\n]/g,' ');
  command('insertHTML',descriptionToHtml('['+name+']('+normalized.replace(/\(/g,'%28').replace(/\)/g,'%29')+')'));
  setUrl('');setLabel('');setShowLink(false);setError('');
  setActiveLink(normalized);
 };
 const upload=async(file?:File)=>{
  if(!file||uploadLock.current)return;
  uploadLock.current=true;setBusy(true);onBusyChange(true);setError('');
  try{
   const small=await compactDocImage(file),result=await uploadClientFile(clientId,small);
   const alt=file.name.replace(/[\[\]\\\n]/g,' ');
   command('insertHTML',descriptionToHtml('!['+alt+'](roas-file:'+result.fileId+')')+'<p><br></p>');
  }catch(reason){setError(reason instanceof Error?reason.message:'Não foi possível adicionar a imagem.')}
  finally{uploadLock.current=false;setBusy(false);onBusyChange(false);if(input.current)input.current.value=''}
 };
 const tools=[['bold','Negrito',Bold],['italic','Itálico',Italic],['underline','Sublinhado',Underline],['strikeThrough','Tachado',Strikethrough],['insertUnorderedList','Lista com marcadores',List],['insertOrderedList','Lista numerada',ListOrdered],['undo','Desfazer',Undo2],['redo','Refazer',Redo2]] as const;
 return <div className="clientDocEditor" ref={host} onClick={event=>{const anchor=(event.target as Element).closest('.taskRichEditor a') as HTMLAnchorElement|null;if(anchor&&validTaskLink(anchor.href))setActiveLink(anchor.href)}} onPasteCapture={event=>{const file=event.clipboardData.files[0];if(file){event.preventDefault();event.stopPropagation();void upload(file)}}} onDragOver={event=>{if(event.dataTransfer.types.includes('Files'))event.preventDefault()}} onDrop={event=>{event.preventDefault();event.stopPropagation();if(event.dataTransfer.files[0])void upload(event.dataTransfer.files[0])}}>
  <div className="clientDocToolbar" role="toolbar" aria-label="Formatação do documento">
   {tools.map(([name,title,Icon])=><button key={name} type="button" aria-label={title} title={title} onMouseDown={event=>event.preventDefault()} onClick={()=>command(name)}><Icon size={16}/></button>)}
   <select aria-label="Estilo do texto" defaultValue="p" onChange={event=>command('formatBlock',event.target.value)}><option value="p">Texto</option><option value="h2">Título</option><option value="h3">Subtítulo</option><option value="blockquote">Citação</option></select>
   <label className="clientDocColor" title="Cor do texto"><span className="sr-only">Cor do texto</span><input type="color" aria-label="Cor do texto" defaultValue="#5b36f2" onChange={event=>command('foreColor',event.target.value)}/></label>
   <button type="button" aria-label="Adicionar link" aria-expanded={showLink} title="Adicionar link" onClick={()=>setShowLink(current=>!current)}><Link2 size={16}/></button>
   <button type="button" aria-label="Remover link" title="Remover link do texto selecionado" onMouseDown={event=>event.preventDefault()} onClick={()=>{command('unlink');setActiveLink('')}}><Unlink size={16}/></button>
   <button type="button" aria-label="Adicionar imagem pequena" title="Adicionar imagem pequena" disabled={busy} onClick={()=>input.current?.click()}><ImagePlus size={16}/></button>
  </div>
  {showLink&&<div className="clientDocLink" onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();addLink()}if(event.key==='Escape'){event.preventDefault();setShowLink(false)}}}><input aria-label="Texto do link" placeholder="Texto do link (opcional)" value={label} onChange={event=>setLabel(event.target.value)}/><input aria-label="Endereço do link" placeholder="https://..." value={url} onChange={event=>setUrl(event.target.value)}/><button type="button" className="btn secondary" onClick={addLink}>Inserir link</button></div>}
  <DescriptionVisualEditor ref={visual} value={value} onChange={onChange} ariaLabel="Texto do documento"/>
  {activeLink&&<div className="clientDocOpenLink"><a href={activeLink} target="_blank" rel="noopener noreferrer">Abrir link ↗</a><span>{activeLink}</span></div>}
  <input ref={input} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={event=>void upload(event.target.files?.[0])}/>
  <small className="clientDocHint">{busy?'Preparando imagem…':'Imagens JPG, PNG e WebP: até 4 MB, reduzidas para até 640 px e 512 KB. Use Backspace para remover uma imagem. Ctrl/Cmd + clique abre os links.'}</small>
  {error&&<p className="clientDocError" role="alert">{error}</p>}
 </div>;
}
