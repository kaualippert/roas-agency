import {useEffect,useState} from 'react';
import {Download,Image,RotateCcw,Save,Trash2,Upload} from 'lucide-react';
import {notificationSoundEnabled,playNotificationSound,setNotificationSoundEnabled} from './notification-sound';
import {getNotificationPreferences,notificationPreferenceOptions,setNotificationPreferences} from './notification-preferences';
import {store} from './storage';
import ServicesManager from './ServicesManager';
import {applyThemePreference,glassEffectPreferenceKey,normalizeThemePreference,readGlassEffectPreference,resolveGlassEffect,themeChoices,type ThemePreference} from './appearance-theme';

type GeneralSettings={agencyName:string;logoDataUrl:string;logoScale:number;email:string;phone:string;website:string;currency:string;timezone:string};
type AgencyProfile={legalName:string;taxId:string;address:string};
const emptyGeneralSettings:GeneralSettings={agencyName:'',logoDataUrl:'',logoScale:100,email:'',phone:'',website:'',currency:'BRL — Real brasileiro',timezone:'America/Sao_Paulo'};
const emptyAgencyProfile:AgencyProfile={legalName:'',taxId:'',address:''};
const loadGeneralSettings=()=>{
  const legacy=store.get<Partial<GeneralSettings&AgencyProfile>>('agency_settings',{});
  const saved=store.get<Partial<GeneralSettings>>('general_settings',{});
  const settings={...emptyGeneralSettings,...legacy,...saved};
  return {...settings,logoScale:Math.min(200,Math.max(100,Number(settings.logoScale)||100))};
};
const loadAgencyProfile=()=>{
  const legacy=store.get<Partial<GeneralSettings&AgencyProfile>>('agency_settings',{});
  const saved=store.get<Partial<AgencyProfile>>('agency_profile',{});
  return {...emptyAgencyProfile,...legacy,...saved};
};

const tabs=['Geral','Agência','Serviços','Aparência','Notificações','Dados','Backup'];
export default function SettingsPage(){
  const [tab,setTab]=useState('Geral');
  const [theme,setTheme]=useState<ThemePreference>(()=>normalizeThemePreference(localStorage.getItem('roas_theme')));
  const [glassEffect,setGlassEffect]=useState(readGlassEffectPreference);
  const glassEnabled=resolveGlassEffect(theme,glassEffect);
  const [agencyGradientColors,setAgencyGradientColors]=useState<3|4>(()=>localStorage.getItem('roas_agency_gradient_colors')==='3'?3:4);
  const [sidebarOpen,setSidebarOpen]=useState(localStorage.getItem('roas_sidebar_open')!=='false');
  const [soundEnabled,setSoundEnabled]=useState(notificationSoundEnabled);
  const [notificationPreferences,setNotificationPreferenceState]=useState(getNotificationPreferences);
  const [generalSettings,setGeneralSettings]=useState<GeneralSettings>(loadGeneralSettings);
  const [agencyProfile,setAgencyProfile]=useState<AgencyProfile>(loadAgencyProfile);
  const [saved,setSaved]=useState<'general'|'agency'|null>(null);
  useEffect(()=>{
   const syncSidebar=()=>setSidebarOpen(localStorage.getItem('roas_sidebar_open')!=='false');
   window.addEventListener('roas-sidebar-toggle',syncSidebar);
   return()=>window.removeEventListener('roas-sidebar-toggle',syncSidebar);
  },[]);
  useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)');const apply=()=>applyThemePreference(theme,media.matches,agencyGradientColors,glassEffect);apply();const listener=()=>theme==='system'&&apply();media.addEventListener('change',listener);return()=>media.removeEventListener('change',listener)},[theme,agencyGradientColors,glassEffect]);
  const toggleGlassEffect=()=>{
   const next=!glassEnabled;
   localStorage.setItem(glassEffectPreferenceKey,next?'on':'off');
   setGlassEffect(next);
  };
  const showSaved=(section:'general'|'agency')=>{setSaved(section);setTimeout(()=>setSaved(current=>current===section?null:current),2200)};
  const saveGeneral=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();store.set('general_settings',generalSettings);showSaved('general')};
  const selectLogo=(event:React.ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;if(!['image/jpeg','image/png','image/webp'].includes(file.type)){alert('Escolha uma imagem JPG, PNG ou WebP.');return}if(file.size>1024*1024){alert('A logo deve ter no máximo 1 MB.');return}const reader=new FileReader();reader.onload=()=>setGeneralSettings(current=>({...current,logoDataUrl:String(reader.result||''),logoScale:100}));reader.onerror=()=>alert('Não foi possível carregar essa imagem.');reader.readAsDataURL(file)};
  const saveAgency=(e:React.FormEvent<HTMLFormElement>)=>{e.preventDefault();store.set('agency_profile',agencyProfile);showSaved('agency')};
  const download=()=>{const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(store.snapshot(),null,2)],{type:'application/json'}));link.download='backup-roas.json';link.click();URL.revokeObjectURL(link.href)};
  const importBackup=async(event:React.ChangeEvent<HTMLInputElement>)=>{const file=event.target.files?.[0];if(!file)return;try{const parsed=JSON.parse(await file.text());if(!parsed||Array.isArray(parsed)||typeof parsed!=='object')throw new Error('invalid');const entries=Object.entries(parsed);if(!entries.length)throw new Error('invalid');if(!confirm(`Importar ${entries.length} conjuntos de dados deste backup para o banco?`))return;await store.replaceAll(parsed);location.reload()}catch{alert('Este arquivo não é um backup válido do sistema ROAS.')}finally{event.target.value=''}};
  return <main><section className="card settings"><div className="settingsNav">{tabs.map(label=><button key={label} className={tab===label?'active':''} onClick={()=>setTab(label)}>{label}</button>)}</div><div className="settingsBody">
    {tab==='Geral'&&<>
      <h2>Configurações gerais</h2><p>Escolha como sua operação será apresentada no sistema.</p>
      <form className="form generalSettingsForm" onSubmit={saveGeneral}>
        <div className="agencyBrandingEditor full">
          <div className="agencyLogoPreview">{generalSettings.logoDataUrl?<img src={generalSettings.logoDataUrl} alt="Logo da agência" style={{transform:`scale(${generalSettings.logoScale/100})`}}/>:<Image/>}</div>
          <div><b>Logo da agência</b><span>Será exibida junto ao nome da agência no menu principal.</span><small>JPG, PNG ou WebP · máximo de 1 MB</small><div className="agencyLogoActions"><label className="btn secondary"><Upload/> {generalSettings.logoDataUrl?'Trocar logo':'Adicionar logo'}<input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={selectLogo}/></label>{generalSettings.logoDataUrl&&<button type="button" className="btn secondary agencyLogoRemove" onClick={()=>setGeneralSettings(current=>({...current,logoDataUrl:''}))}><Trash2/> Remover</button>}</div></div>
          {generalSettings.logoDataUrl&&<div className="agencyLogoAdjust full"><div className="logoZoomHeading"><b>Ajuste de zoom</b><span>A imagem cobre toda a área da logo e permanece centralizada.</span></div><label><span>Zoom <b>{generalSettings.logoScale}%</b></span><input type="range" min="100" max="200" value={generalSettings.logoScale} onChange={event=>setGeneralSettings(current=>({...current,logoScale:Number(event.target.value)}))}/></label><button type="button" className="resetLogoPosition" onClick={()=>setGeneralSettings(current=>({...current,logoScale:100}))}>Restaurar zoom</button></div>}
        </div>
        <label>Nome da agência<input name="agencyName" required value={generalSettings.agencyName} onChange={event=>setGeneralSettings(current=>({...current,agencyName:event.target.value}))} placeholder="Ex.: Minha Agência"/></label><label>E-mail<input name="email" type="email" value={generalSettings.email} onChange={event=>setGeneralSettings(current=>({...current,email:event.target.value}))}/></label><label>Telefone<input name="phone" value={generalSettings.phone} onChange={event=>setGeneralSettings(current=>({...current,phone:event.target.value}))}/></label><label>Site<input name="website" value={generalSettings.website} onChange={event=>setGeneralSettings(current=>({...current,website:event.target.value}))}/></label><label>Moeda<select name="currency" value={generalSettings.currency} onChange={event=>setGeneralSettings(current=>({...current,currency:event.target.value}))}><option>BRL — Real brasileiro</option><option>USD — Dólar americano</option></select></label><label>Fuso horário<select name="timezone" value={generalSettings.timezone} onChange={event=>setGeneralSettings(current=>({...current,timezone:event.target.value}))}><option>America/Sao_Paulo</option><option>UTC</option></select></label><div className="formActions full"><button className="btn"><Save/> Salvar alterações</button></div>
      </form>{saved==='general'&&<div className="inlineSuccess">✓ Identidade e configurações gerais salvas no MongoDB.</div>}
    </>}
    {tab==='Agência'&&<><h2>Perfil da agência</h2><p>Informações institucionais exibidas em relatórios e documentos.</p><form className="form" onSubmit={saveAgency}><label>Razão social<input name="legalName" value={agencyProfile.legalName} onChange={event=>setAgencyProfile(current=>({...current,legalName:event.target.value}))}/></label><label>CNPJ<input name="taxId" value={agencyProfile.taxId} onChange={event=>setAgencyProfile(current=>({...current,taxId:event.target.value}))} placeholder="00.000.000/0001-00"/></label><label className="full">Endereço<input name="address" value={agencyProfile.address} onChange={event=>setAgencyProfile(current=>({...current,address:event.target.value}))} placeholder="Rua, número, cidade e estado"/></label><div className="formActions full"><button className="btn"><Save/> Salvar perfil</button></div></form>{saved==='agency'&&<div className="inlineSuccess">✓ Perfil da agência salvo no MongoDB.</div>}</>}
    {tab==='Serviços'&&<ServicesManager/>}
    {tab==='Aparência'&&<><h2>Aparência</h2><p>Defina a preferência visual do sistema.</p><div className="themeChoices">{themeChoices.map(choice=><button key={choice.value} data-theme-choice={choice.value} className={theme===choice.value?'active':''} onClick={()=>{setTheme(choice.value);localStorage.setItem('roas_theme',choice.value)}}><b>{choice.label}</b><small>{choice.description}</small></button>)}</div>{theme==='agency-gradient'&&<div className="agencyGradientSettings"><div><b>Quantidade de cores</b><small>Escolha como a paleta da agência aparece no degradê.</small></div><div className="agencyGradientOptions" role="group" aria-label="Quantidade de cores do degradê">{([3,4] as const).map(count=><button key={count} type="button" aria-pressed={agencyGradientColors===count} className={agencyGradientColors===count?'active':''} onClick={()=>{setAgencyGradientColors(count);localStorage.setItem('roas_agency_gradient_colors',String(count))}}><span>{count} cores</span><i className={`gradientSample colors${count}`}/></button>)}</div></div>}<div className="sidebarPreference"><div><b id="glass-effect-label">Efeito Glass</b><span id="glass-effect-description">Reflexos e transparência nas barras e nos botões, em qualquer tema.</span></div><button type="button" role="switch" aria-checked={glassEnabled} aria-labelledby="glass-effect-label" aria-describedby="glass-effect-description" className={'switchControl '+(glassEnabled?'on':'')} onClick={toggleGlassEffect}><i aria-hidden="true"/></button></div><p className="settingsHint">A mudança é aplicada imediatamente e fica salva neste navegador.</p><hr/><h2>Menu lateral</h2><p>Escolha como o menu deve aparecer ao acessar o sistema.</p><div className="sidebarPreference"><div><b>Menu expandido</b><span>Exibe os ícones e os nomes de todas as páginas.</span></div><button type="button" role="switch" aria-checked={sidebarOpen} className={'switchControl '+(sidebarOpen?'on':'')} onClick={()=>{const next=!sidebarOpen;setSidebarOpen(next);localStorage.setItem('roas_sidebar_open',String(next));window.dispatchEvent(new CustomEvent('roas-sidebar-toggle',{detail:next}))}}><i/></button></div><div className="sidebarPreview"><div className={sidebarOpen?'previewMenu open':'previewMenu'}><span>R</span>{sidebarOpen&&<><b>Dashboard</b><b>Clientes</b><b>Projetos</b></>}</div><p>{sidebarOpen?'O menu ficará aberto por padrão.':'O menu ficará recolhido, mostrando apenas os ícones.'}</p></div></>}
    {tab==='Notificações'&&<><h2>Notificações</h2><p>Escolha os alertas que deseja acompanhar.</p><div className="toggleList"><label className="soundNotificationSetting"><span><b>Avisos sonoros</b><small>Reproduzir sons para novas notificações, conversões de leads e metas atingidas.</small></span><input type="checkbox" checked={soundEnabled} onChange={event=>{const enabled=event.target.checked;setNotificationSoundEnabled(enabled);setSoundEnabled(enabled);if(enabled)playNotificationSound('notification')}}/></label>{notificationPreferenceOptions.map(option=><label key={option.key}><span><b>{option.label}</b><small>{option.description}</small></span><input type="checkbox" disabled={option.key==='goalAchievedSound'&&!soundEnabled} checked={notificationPreferences[option.key]} onChange={event=>{const next={...notificationPreferences,[option.key]:event.target.checked};setNotificationPreferenceState(next);setNotificationPreferences(next);if(option.key==='goalAchievedSound'&&event.target.checked)playNotificationSound('goal')}}/></label>)}</div><p className="settingsHint">As preferências são individuais, aplicadas imediatamente e ficam salvas no MongoDB.</p></>}
    {tab==='Dados'&&<><h2>Dados do banco</h2><p>Exporte, importe ou remova os dados persistidos no MongoDB.</p><div className="dangerRow"><button className="btn secondary" onClick={download}><Download/> Exportar backup</button><label className="btn secondary importBackup"><Upload/> Importar backup<input type="file" accept="application/json,.json" onChange={importBackup}/></label><button className="btn secondary" onClick={async()=>{if(confirm('Remover todos os dados do banco? Essa ação não pode ser desfeita.')){await store.reset();location.reload()}}}><RotateCcw/> Limpar banco</button></div><p className="dataSafety">A importação substitui os dados atuais do MongoDB.</p></>}
    {tab==='Backup'&&<><h2>Backup</h2><p>Os dados operacionais são persistidos pela API no MongoDB.</p><div className="backupBox"><b>Persistência remota ativa</b><span>O arquivo exportado é uma cópia dos dados recebidos da API.</span><button className="btn" onClick={download}><Download/> Baixar backup agora</button></div></>}
  </div></section></main>
}
