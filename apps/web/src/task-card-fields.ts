export const taskCardFieldOptions=[
 {id:'responsible',label:'Responsáveis'},
 {id:'dueDate',label:'Prazo e horário'},
 {id:'priority',label:'Prioridade'},
 {id:'client',label:'Cliente'},
 {id:'project',label:'Projeto'},
 {id:'status',label:'Status'},
 {id:'tags',label:'Tags'},
 {id:'counts',label:'Anexos e comentários'},
 {id:'description',label:'Descrição'},
] as const;
export type TaskCardField=typeof taskCardFieldOptions[number]['id'];
export const defaultTaskCardFields:TaskCardField[]=['responsible','dueDate','priority','client','project','description'];
export function normalizeTaskCardFields(value:unknown):TaskCardField[]{
 if(!Array.isArray(value))return [...defaultTaskCardFields];
 const valid=taskCardFieldOptions.filter(option=>value.includes(option.id)).map(option=>option.id);
 return value.length&&!valid.length?[...defaultTaskCardFields]:valid;
}
