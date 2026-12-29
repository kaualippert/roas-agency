import {test,expect} from '@playwright/test';
import {mockRoasApi,captureBrowserErrors} from './fixtures';
test('Premium mantém menu lateral, indicadores e criação de tarefa',async({page},info)=>{
 await mockRoasApi(page);
 await page.route('**/api/social/posts',route=>route.fulfill({json:[]}));
 const errors=captureBrowserErrors(page);
 await page.goto('/dashboard');
 await expect(page.locator('html')).toHaveAttribute('data-theme-variant','premium');
 await expect(page.locator('.premiumHero .dashboardRevenue')).toBeVisible();
 await expect(page.locator('.dashboardSalesGoal')).toBeVisible();
 await expect(page.locator('.dashboardKpis article')).toHaveCount(6);
 await expect(page.locator('.sidebar')).toBeVisible();
 await expect(page.locator('.dashboardRevenue svg.recharts-surface').first()).toBeVisible();
 for(const width of [1480,390]){
  await page.setViewportSize({width,height:960});
  await page.evaluate(async()=>{await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations===1).map(a=>a.finished.catch(()=>{})))});
  await expect(page.locator('.salesGoalGauge>svg')).toBeVisible();
  expect((await page.locator('.salesGoalGauge>svg').boundingBox())!.width).toBeGreaterThan(160);
  expect((await page.locator('.dashboardRevenue').boundingBox())!.x).toBeLessThan(width/3);
  await page.screenshot({path:info.outputPath('home-'+width+'.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }
 await page.getByRole('link',{name:'+ Nova tarefa'}).click();
 await expect(page.getByLabel('Título da tarefa')).toBeVisible();
 expect(errors).toEqual([]);
});
test('respeita o tema já escolhido',async({page})=>{
 await mockRoasApi(page);
 await page.addInitScript(()=>localStorage.setItem('roas_theme','light'));
 await page.goto('/dashboard');
 await expect(page.locator('.dashboardRevenue')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await expect(page.locator('.premiumHero')).toHaveCount(0);
});
