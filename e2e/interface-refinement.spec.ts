import {expect,test} from '@playwright/test';
import {captureBrowserErrors,mockRoasApi} from './fixtures';

test.beforeEach(async({page})=>{await mockRoasApi(page)});

test('menu recolhível conserva a preferência e marca a área nas rotas internas',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/clients/client-1');
 const sidebar=page.locator('#app-sidebar');
 const clients=sidebar.getByRole('link',{name:'Clientes',exact:true});
 await expect(clients).toHaveClass(/active/);
 await expect(clients).toHaveAttribute('aria-current','page');
 await page.getByRole('button',{name:'Recolher menu lateral'}).click();
 await expect(sidebar).toHaveClass(/closed/);
 await page.reload();
 await expect(sidebar).toHaveClass(/closed/);
 await page.getByRole('button',{name:'Expandir menu lateral'}).click();
 await expect(sidebar).toHaveClass(/open/);

 const profile=page.getByRole('button',{name:'Abrir menu do perfil'});
 await profile.press('ArrowDown');
 await expect(page.getByRole('menuitem',{name:/Configurações/})).toBeFocused();
 await page.keyboard.press('End');
 await expect(page.getByRole('menuitem',{name:/Sair da conta/})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(profile).toBeFocused();
 await expect(profile).toHaveAttribute('aria-expanded','false');
 const skip=page.getByRole('link',{name:'Pular para o conteúdo'});
 await skip.focus();await skip.press('Enter');
 await expect(page.locator('#app-content')).toBeFocused();
});

test('menu no celular contém o foco, devolve foco ao fechar e não perde o controle',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/dashboard');
 const trigger=page.getByRole('button',{name:'Abrir menu',exact:true});
 await expect(page.getByRole('navigation',{name:'Navegação principal'})).toHaveCount(0);
 await trigger.press('Enter');
 const sidebar=page.getByRole('dialog',{name:'Menu do aplicativo'});
 const close=sidebar.getByRole('button',{name:'Fechar menu',exact:true});
 await expect(close).toBeFocused();
 await page.keyboard.press('Shift+Tab');
 await expect(sidebar.getByRole('link',{name:'Configurações',exact:true})).toBeFocused();
 await page.keyboard.press('Escape');
 await expect(trigger).toBeFocused();
 await expect(sidebar).toHaveCount(0);
 await trigger.click();
 await sidebar.getByRole('link',{name:'Tarefas',exact:true}).click();
 await expect(page).toHaveURL(/\/tasks$/);
 await expect(trigger).toHaveAttribute('aria-expanded','false');
});

test('limpar a busca por atalho preserva outros filtros e devolve foco',async({page})=>{
 await page.goto('/tasks');
 const filters=page.getByRole('region',{name:'Filtros de tarefas'});
 const search=filters.getByRole('searchbox');
 await filters.getByLabel('Cliente',{exact:true}).selectOption('client-1');
 await search.fill('Relatório');
 await expect(filters.getByRole('button',{name:/Remover filtro Busca:/})).toBeVisible();
 await filters.getByRole('button',{name:'Limpar busca',exact:true}).click();
 await expect(search).toHaveValue('');
 await expect(search).toBeFocused();
 await expect(filters.getByLabel('Cliente',{exact:true})).toHaveValue('client-1');
});

test('telas principais preservam seus módulos no desktop e no celular',async({page},testInfo)=>{
 const errors=captureBrowserErrors(page);
 const failedRequests:string[]=[];
 page.on('response',response=>{if(response.status()>=400)failedRequests.push(new URL(response.url()).pathname)});
 await page.route('**/api/audit?*',route=>route.fulfill({json:{items:[],hasMore:false,page:1}}));
 await page.route('**/api/invitations',route=>route.fulfill({json:{invitations:[]}}));
 const routes=[
  ['/dashboard','Dashboard'],['/clients','Clientes'],['/onboarding','Onboarding'],
  ['/projects','Projetos'],['/tasks','Tarefas'],['/crm','CRM'],['/marketing/dashboard','Marketing'],
  ['/marketing/integrations','Integrações de marca'],['/marketing/experiments','Experimentos'],
  ['/marketing/reports','Relatórios de marketing'],['/finance','Financeiro'],['/invoices','Faturamento'],
  ['/payments','Pagamentos'],['/team','Equipe'],['/history','Histórico de alterações'],['/settings','Configurações'],
 ];
 await page.setViewportSize({width:1440,height:900});
 for(const [path,title] of routes){
  await page.goto(path);
  await expect(page.locator('.appHeader h1')).toHaveText(title);
  await expect(page.locator('#app-content main')).toBeVisible();
 }
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});
  await page.goto('/tasks');
  await expect(page.getByRole('button',{name:'Nova tarefa',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Calendário',exact:true})).toBeVisible();
  if(width===390){
   const columns=await page.locator('.tasksStats').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length);
   expect(columns).toBe(2);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:testInfo.outputPath(`workspace-${width}.png`)});
 }
 expect(failedRequests).toEqual([]);
 expect(errors).toEqual([]);
});
