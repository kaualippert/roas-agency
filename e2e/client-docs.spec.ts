import {expect,test} from '@playwright/test';
import {captureBrowserErrors,mockRoasApi,testState} from './fixtures';

test.beforeEach(async({page})=>{await mockRoasApi(page)});

test('cria e edita texto simples, preserva ao trocar abas e não mistura com arquivos',async({page})=>{
 const errors=captureBrowserErrors(page);
 await page.goto('/clients/client-1');
 await page.getByRole('button',{name:'Docs',exact:true}).click();
 await page.getByRole('button',{name:'+ Novo documento',exact:true}).click();
 const title=page.getByRole('textbox',{name:'Título do documento',exact:true});
 const text=page.getByRole('textbox',{name:'Texto do documento',exact:true});
 await title.fill('Briefing do primeiro mês');
 await text.fill('Objetivo do cliente\n\nPúblico: empresas locais.\nTexto sem formatação.');
 await page.getByRole('button',{name:'Arquivos e relatórios',exact:true}).click();
 await expect(text).toBeHidden();
 await page.getByRole('button',{name:'Docs',exact:true}).click();
 await expect(text).toHaveValue('Objetivo do cliente\n\nPúblico: empresas locais.\nTexto sem formatação.');
 const saved=page.waitForResponse(response=>response.url().endsWith('/api/state/documents')&&response.request().method()==='PUT');
 await page.getByRole('button',{name:'Salvar documento',exact:true}).click();
 const body=(await saved).request().postDataJSON();
 const doc=body.value.find((item:{category:string})=>item.category==='client-text-doc');
 expect(doc.clientId).toBe('client-1');expect(doc.name).toBe('Briefing do primeiro mês');
 await page.reload();
 await page.getByRole('button',{name:'Docs',exact:true}).click();
 await page.getByRole('navigation',{name:'Documentos do cliente'}).getByRole('button',{name:'Briefing do primeiro mês',exact:true}).click();
 await expect(text).toHaveValue(doc.description);
 await text.fill('Briefing atualizado');
 const updated=page.waitForResponse(response=>response.url().endsWith('/api/state/documents')&&response.request().method()==='PUT');
 await page.getByRole('button',{name:'Salvar documento',exact:true}).click();await updated;
 await page.getByRole('button',{name:'Arquivos e relatórios',exact:true}).click();
 await expect(page.locator('.hubFiles').first()).not.toContainText('Briefing do primeiro mês');
 await page.getByRole('button',{name:'Docs',exact:true}).click();
 page.once('dialog',dialog=>dialog.accept());
 const removed=page.waitForResponse(response=>response.url().endsWith('/api/state/documents')&&response.request().method()==='PUT');
 await page.getByRole('button',{name:'Excluir documento Briefing do primeiro mês',exact:true}).click();await removed;
 await expect(page.getByText('Nenhum documento criado.',{exact:true})).toBeVisible();
 expect(errors).toEqual([]);
});

test('separa documentos por cliente e confirma descarte do texto não salvo',async({page},testInfo)=>{
 const state={...testState,clients:[...testState.clients,{...testState.clients[0],id:'client-2',companyName:'Segundo cliente'}],documents:[{id:'doc-other',clientId:'client-2',name:'Documento privado do outro cliente',description:'Outro texto',category:'client-text-doc',status:'active',value:0,createdAt:'2026-12-04T12:00:00Z',updatedAt:'2026-12-04T12:00:00Z'}]};
 await page.route('**/api/state',route=>route.fulfill({json:{state}}));
 await page.goto('/clients/client-1');
 await page.getByRole('button',{name:'Docs',exact:true}).click();
 await expect(page.getByText('Documento privado do outro cliente')).toHaveCount(0);
 await page.getByRole('button',{name:'+ Novo documento',exact:true}).click();
 await page.getByLabel('Título do documento',{exact:true}).fill('Rascunho');
 await page.getByLabel('Texto do documento',{exact:true}).fill('Texto importante');
 page.once('dialog',dialog=>dialog.dismiss());
 await page.getByRole('button',{name:'+ Novo documento',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Texto do documento',exact:true})).toHaveValue('Texto importante');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
 await page.locator('.clientDocs').screenshot({path:testInfo.outputPath('client-docs-mobile.png')});
});
