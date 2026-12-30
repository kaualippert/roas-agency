import {test,expect} from '@playwright/test';
import {mockRoasApi} from './fixtures';

test('mensalidade aparece uma vez e permanece recebida nas três telas',async({page})=>{
 await mockRoasApi(page);
 await page.goto('/payments');
 const row=page.getByRole('row').filter({hasText:'Mensalidade · Cliente Teste'});
 await expect(row).toHaveCount(1);
 await row.getByRole('button',{name:'Confirmar recebimento'}).click();
 await page.getByLabel('Forma de pagamento').selectOption('transfer');
 const saved=page.waitForResponse(response=>response.url().endsWith('/state/financial_entries')&&response.request().postDataJSON().value[0].status==='received');
 await page.getByRole('button',{name:'Confirmar pagamento'}).click();
 await saved;
 for(const route of ['/invoices','/finance','/payments']){
  await page.goto(route);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('Recebido');
  if(route==='/finance')await expect(page.locator('.financeSummary')).toContainText(/A receberR\$\s*0,00/);
  else await expect(row).toContainText('Transferência');
 }
});
