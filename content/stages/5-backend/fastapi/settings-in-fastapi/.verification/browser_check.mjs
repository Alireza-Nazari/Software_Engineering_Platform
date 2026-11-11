import { chromium } from 'playwright';
import { resolve } from 'node:path';
const scratch=resolve('content/stages/5-backend/fastapi/settings-in-fastapi/.verification');
const browser=await chromium.launch({channel:'chrome',headless:true,downloadsPath:scratch});
try {
 const page=await browser.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto('http://127.0.0.1:4387/learn/5-backend/fastapi/settings-in-fastapi/',{waitUntil:'networkidle',timeout:60000});
 console.log('HTTP',response.status());
 console.log('Title',await page.title());
 console.log('H2',await page.locator('main h2').allTextContents());
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:1000});
  for(const theme of ['light','dark']){
   await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme);
   await page.locator('h2').filter({hasText:'Diagrams and flows'}).scrollIntoViewIfNeeded();
   await page.waitForTimeout(800);
   const size=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
   console.log({width,theme,...size,svg:await page.locator('main svg').count()});
   await page.screenshot({path:`${scratch}/${width}-${theme}.png`});
  }
 }
 console.log('Errors',errors);
 console.log('Runnable controls',await page.getByRole('button',{name:/run/i}).allTextContents());
} finally {await browser.close();}
