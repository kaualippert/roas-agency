import {Modal} from './components/ui';
import {defaultTaskCardFields,taskCardFieldOptions,type TaskCardField} from './task-card-fields';
import './task-card-fields.css';

export default function TaskCardFieldsDialog({fields,onChange,onClose,onApply,compact}:{fields:TaskCardField[];onChange:(fields:TaskCardField[])=>void;onClose:()=>void;onApply:()=>void;compact:boolean}){
 return <Modal title="Personalizar cards expandidos" onClose={onClose}>
  <div className="taskCardFieldsSettings">
   <p>Escolha o que aparece nos cards do Kanban expandido. O título permanece visível e o modo compacto não muda.</p>
   <div className="taskCardFieldsQuick"><span>{fields.length} de {taskCardFieldOptions.length} informações selecionadas</span><button type="button" onClick={()=>onChange(taskCardFieldOptions.map(option=>option.id))}>Mostrar tudo</button><button type="button" onClick={()=>onChange([])}>Somente título</button></div>
   <fieldset><legend>Informações visíveis</legend>{taskCardFieldOptions.map(option=><label key={option.id}><input type="checkbox" checked={fields.includes(option.id)} onChange={event=>onChange(event.target.checked?[...fields,option.id]:fields.filter(field=>field!==option.id))}/><span>{option.label}</span></label>)}</fieldset>
   <small>Preferência salva automaticamente para sua conta neste navegador.{compact?' A seleção aparece ao expandir os cards.':''}</small>
   <footer><button type="button" className="btn secondary" onClick={()=>onChange([...defaultTaskCardFields])}>Restaurar padrão</button><button type="button" className="btn" onClick={onApply}>{compact?'Aplicar e expandir':'Concluir'}</button></footer>
  </div>
 </Modal>;
}
