import {test,expect,request} from '@playwright/test';

test('admin mobile header and overview fit without overlap',async({page})=>{
 test.skip(!process.env.E2E_EMAIL||!process.env.E2E_PASSWORD,'Set credentials explicitly; no credentials are stored in tests.');
 const apiContext=await request.newContext({baseURL:'http://127.0.0.1:8000'});
 const csrf=await apiContext.get('/api/csrf'); const csrfBody=await csrf.json();
 const login=await apiContext.post('/api/login',{data:{email:process.env.E2E_EMAIL,password:process.env.E2E_PASSWORD},headers:{'X-CSRF-TOKEN':csrfBody.token,Accept:'application/json'}});
 expect(login.ok(),await login.text()).toBeTruthy();
 const state=await apiContext.storageState();
 const appHost=new URL(process.env.E2E_BASE_URL||'http://localhost:3000').hostname;
 await page.context().addCookies(state.cookies.map(cookie=>({...cookie,domain:appHost,sameSite:'Lax' as const})));
 await page.clock.install({time:'2026-11-30T18:30:00.000Z'});
 await page.setViewportSize({width:390,height:844}); await page.goto('/admin');
 await expect(page.getByRole('heading',{name:'Business overview'})).toBeVisible();
 await expect(page.getByText('Total products')).toBeVisible();
 await expect(page.getByLabel('To')).toHaveValue('2026-12-01');
 const title=page.getByRole('heading',{name:'Business overview'});
 const titleBox=await title.boundingBox();
 const signoutBox=await page.getByRole('button',{name:'Sign out'}).boundingBox();
 expect(titleBox).not.toBeNull(); expect(signoutBox).not.toBeNull();
 expect(titleBox!.y).toBeGreaterThanOrEqual(signoutBox!.y + signoutBox!.height + 8);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.setViewportSize({width:375,height:812});
 await expect(title).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.screenshot({path:'test-results/admin-mobile-overview-after.png',fullPage:true});
 await apiContext.dispose();
});
