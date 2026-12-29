import {test,expect} from '@playwright/test';
import {mockRoasApi} from './fixtures';
test('gera link e responde à pesquisa sem login',async({page})=>{
 await mockRoasApi(page);
 let created=false;
 await page.route('**/api/surveys',route=>{
  if(route.request().method()==='POST'){created=true;return route.fulfill({json:{id:'r'}})}
  return route.fulfill({json:created?[{id:'r',createdAt:new Date(),expires:'2099-01-01',clients:[{name:'Cliente Teste',id:'1'}],count:0,total:1}]:[]});
 });
 await page.route('**/api/surveys/link',route=>route.fulfill({json:{token:'a'.repeat(64)}}));
 await page.route('**/api/surveys/answer',route=>route.fulfill({json:{ok:true}}));
 await page.goto('/dashboard');
 await page.getByText('Gerenciar pesquisas').click();
 page.once('dialog',dialog=>dialog.accept());
 await page.getByText('Nova pesquisa · 30 dias').click();
 await page.getByText('Gerar link').click();
 const input=page.getByLabel('Link privado');
 await page.goto(await input.inputValue());
 await page.locator('input[name=csat][value="5"] + span').click();
 await page.locator('input[name=nps][value="0"] + span').click();
 await page.getByText('Enviar avaliação').click();
 await expect(page.getByText('Obrigado pela sua avaliação!')).toBeVisible();
});
