import {expect,test} from '@playwright/test';
import {captureBrowserErrors,mockRoasApi} from './fixtures';

test.beforeEach(async({page})=>{await mockRoasApi(page)});

test('seleciona detalhes do card expandido, preserva após recarregar e não altera a tarefa',async({page})=>{
 const errors=captureBrowserErrors(page);
 await page.goto('/tasks');
 const card=page.getByRole('button',{name:'Abrir tarefa Planejamento futuro',exact:true});
 await page.getByRole('button',{name:'Personalizar cards expandidos',exact:true}).click();
 const dialog=page.getByRole('dialog',{name:'Personalizar cards expandidos',exact:true});
 await dialog.getByRole('button',{name:'Somente título',exact:true}).click();
 await dialog.getByRole('checkbox',{name:'Cliente',exact:true}).check();
 await dialog.getByRole('checkbox',{name:'Descrição',exact:true}).check();
 await dialog.getByRole('button',{name:'Concluir',exact:true}).click();
 await expect(card.locator('dt')).toHaveText(['Cliente']);
 await expect(card.locator('.kanbanCardDescription')).toContainText('Tarefa dentro do prazo');
 await expect(card.locator('.kanbanCardOwner,time,.kanbanCardPriority')).toHaveCount(0);
 await page.reload();
 await expect(card.locator('dt')).toHaveText(['Cliente']);
 await expect(card.locator('.kanbanCardDescription')).toContainText('Tarefa dentro do prazo');
 await card.focus();await card.press('Enter');
 await expect(page.getByLabel('Título da tarefa')).toHaveValue('Planejamento futuro');
 await expect(page.getByRole('dialog')).toContainText('Tarefa dentro do prazo');
 expect(errors).toEqual([]);
});

test('somente título não altera o modo compacto e configuração pode expandir os cards',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('roas_kanban_tasks_density',JSON.stringify('compact')));
 await page.goto('/tasks');
 const card=page.getByRole('button',{name:'Abrir tarefa Planejamento futuro',exact:true});
 await expect(card.locator('.kanbanCardOwner')).toBeVisible();
 await page.getByRole('button',{name:'Personalizar cards expandidos',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await dialog.getByRole('button',{name:'Somente título',exact:true}).click();
 await dialog.getByRole('button',{name:'Aplicar e expandir',exact:true}).click();
 await expect(card).not.toHaveClass(/compact/);
 await expect(card.locator('.kanbanCardMeta,.kanbanCardPriority,.kanbanCardDetails')).toHaveCount(0);
 await expect(card.locator('h4')).toHaveText('Planejamento futuro');
 await page.getByRole('button',{name:'Minimizar cards',exact:true}).click();
 await expect(card.locator('.kanbanCardOwner')).toBeVisible();
 await expect(card.locator('time')).toBeVisible();
 await expect(card.locator('.kanbanCardPriority')).toBeVisible();
 await page.getByRole('button',{name:'Expandir cards',exact:true}).click();
 await expect(card.locator('.kanbanCardMeta,.kanbanCardPriority,.kanbanCardDetails')).toHaveCount(0);
});

test('mostra todos, restaura padrão e mantém foco e layout no celular',async({page},testInfo)=>{
 await page.goto('/tasks');
 const trigger=page.getByRole('button',{name:'Personalizar cards expandidos',exact:true});
 await trigger.click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toHaveAttribute('aria-modal','true');
 await expect(dialog.getByRole('checkbox',{name:'Responsáveis',exact:true})).toBeFocused();
 await dialog.getByRole('button',{name:'Mostrar tudo',exact:true}).click();
 await expect(dialog.locator('input:checked')).toHaveCount(9);
 await dialog.getByRole('button',{name:'Concluir',exact:true}).click();
 await expect(trigger).toBeFocused();
 const card=page.getByRole('button',{name:'Abrir tarefa Planejamento futuro',exact:true});
 await expect(card.locator('dt')).toHaveText(['Cliente','Projeto','Status','Tags','Anexos / comentários']);
 await trigger.click();await dialog.getByRole('button',{name:'Restaurar padrão',exact:true}).click();
 await expect(dialog.locator('input:checked')).toHaveCount(6);
 await page.setViewportSize({width:390,height:844});
 await dialog.screenshot({path:testInfo.outputPath('task-card-fields-mobile.png')});
 expect(await dialog.evaluate(element=>element.scrollWidth-element.clientWidth)).toBeLessThanOrEqual(1);
 await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(trigger).toBeFocused();
});
