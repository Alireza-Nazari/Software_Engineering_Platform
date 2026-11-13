// Reproduce this lesson's outputs, exercise checks, and strict type checks.
// Run from the repository root: node content/stages/5-backend/react-applications/react-hook-form-and-zod/verify.ts
// Add --browser for Chromium interaction and diagram checks (requires browser launch permission).
// Dependencies and generated files stay in this lesson's .verification directory.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import YAML from 'yaml';
import matter from 'gray-matter';
import { compile } from '@mdx-js/mdx';
import { chromium } from 'playwright';
import { remarkRunnableCells } from '../../../../../src/lib/markdown/remark-runnable-cells.mjs';
import { remarkMermaid } from '../../../../../src/lib/markdown/remark-mermaid.mjs';
import { remarkLessonTemplate } from '../../../../../src/lib/markdown/remark-lesson-template.mjs';

const lesson = path.dirname(fileURLToPath(import.meta.url));
const work = path.join(lesson, '.verification');
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(work, '.gitignore'), '*\n');
process.env.TMPDIR = work;
const localRequire = createRequire(path.join(work, 'package.json'));
const dependencies = {
  'react': '19.3.1', 'react-dom': '19.3.1', 'react-hook-form': '7.92.0',
  '@hookform/resolvers': '7.0.6', 'zod': '4.6.7', 'esbuild': '0.28.2',
};
const missing = Object.entries(dependencies).some(([name, version]) => {
  try { return JSON.parse(fs.readFileSync(path.join(work, 'node_modules', name, 'package.json'), 'utf8')).version !== version; }
  catch { return true; }
});
if (missing) {
  const installed = spawnSync('npm', ['install', '--prefix', work, '--cache', path.join(work, 'npm-cache'),
    '--no-audit', '--no-fund', '--ignore-scripts', '--save-exact',
    '--legacy-peer-deps', '--prefer-offline', '--fetch-retries=1', '--fetch-timeout=30000',
    ...Object.entries(dependencies).map(([name, version]) => `${name}@${version}`)], { stdio: 'inherit' });
  assert.equal(installed.status, 0, 'Verification dependencies must install successfully');
}
const { build } = await import(pathToFileURL(localRequire.resolve('esbuild')).href);
const { content } = matter(fs.readFileSync(path.join(lesson, 'index.mdx'), 'utf8'));
const blocks = [...content.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```/gm)].map(m => ({lang:m[1],meta:m[2],code:m[3]}));
const sources = [];
for (let i = 0; i < blocks.length; i++) {
  const block = blocks[i];
  if (!['ts','typescript'].includes(block.lang)) continue;
  const file = path.join(work, `cell-${i}.ts`);
  fs.writeFileSync(file, block.code + '\nexport {};\n');
  sources.push(file);
  const result = spawnSync(process.execPath,[file],{encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.equal(blocks[i+1]?.lang, 'output', 'Console examples need an output block');
  assert.equal(result.stdout.trimEnd(),blocks[i+1].code.trimEnd(),block.meta);
  console.log(result.stdout.trimEnd());
  console.log(`Verified output: ${block.meta.trim()}`);
}
const exercises = YAML.parse(fs.readFileSync(path.join(lesson,'exercises.yaml'),'utf8')).exercises;
for (const ex of exercises.filter(ex=>ex.tests)) {
  for (const variant of ['solution','starter']) {
    const file = path.join(work, `${ex.id}-${variant}.ts`);
    fs.writeFileSync(file, ex[variant]+'\n'+ex.tests+'\nexport {};\n');
    if (variant === 'solution') sources.push(file);
    const result=spawnSync(process.execPath,[file],{encoding:'utf8',timeout:10000});
    assert.equal(result.status === 0, variant === 'solution',`${ex.id}: ${variant}: ${result.stderr}`);
    assert.equal(result.signal, null, 'Exercise must finish without a signal or timeout');
    if (variant === 'starter') assert.match(result.stderr, /Error: Assertion failed:/, 'Starter must fail a test assertion');
    console.log(`Verified exercise ${ex.id}: ${variant} ${result.status===0?'passes':'fails as required'}`);
    console.log(variant === 'solution' ? result.stdout.trimEnd() : result.stderr.match(/Error: Assertion failed:[^\n]*/)[0]);
  }
}
const quiz=YAML.parse(fs.readFileSync(path.join(lesson,'quiz.yaml'),'utf8')).questions;
for (const q of quiz.filter(q=>q.type==='output')) {
  const result=spawnSync(process.execPath,['--input-type=module','-e',q.code],{encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trimEnd(),q.options.find(o=>o.correct).text);
  console.log(`Verified quiz output: ${q.id}`);
}
await compile(content,{remarkPlugins:[remarkRunnableCells,remarkMermaid,remarkLessonTemplate]});
console.log('MDX compiled with repository remark plugins');

const apps=blocks.filter(b=>b.lang==='tsx');
for (const [i, block] of apps.entries()) {
  const app = path.join(work, `App-${i}.tsx`);
  fs.writeFileSync(app, block.code);
  sources.push(app);
  const rendered = await build({
    stdin: {contents: `import React from 'react'; import {renderToStaticMarkup} from 'react-dom/server'; import App from './App-${i}.tsx'; console.log(renderToStaticMarkup(<App />));`, resolveDir: work, loader: 'tsx'},
    bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic',
    tsconfigRaw: {compilerOptions: {jsx: 'react-jsx'}},
  });
  const entry = path.join(work, `render-${i}.cjs`);
  fs.writeFileSync(entry, rendered.outputFiles[0].text);
  const result = spawnSync(process.execPath, [entry], {encoding: 'utf8', timeout: 10000});
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /<form/);
  assert.match(result.stdout, /id="email"/);
  assert.match(result.stdout, /role="status"/);
  console.log(`Rendered initial TSX markup: ${block.meta.trim()}`);
  if (i === 1) {
    // Exercise the exact schema and simulated service from the displayed component.
    const checks = `
      import assert from 'node:assert/strict';
      const data = schema.parse({email: 'taken@example.test', seats: ' 2 '});
      assert.equal(data.seats, 2);
      for (const seats of ['', ' ', '0', '2.5', '2e0', '7', '-1']) {
        assert.equal(schema.safeParse({email: 'ada@example.test', seats}).success, false, seats);
      }
      for (const seats of ['1', '6', '02']) {
        assert.equal(schema.safeParse({email: 'ada@example.test', seats}).success, true, seats);
      }
      assert.equal(schema.safeParse({email: 'ada', seats: '1'}).success, false);
      assert.deepEqual(await saveSignup(data), {ok: false, message: 'This email already has a booking.'});
      await assert.rejects(saveSignup({email: 'offline@example.test', seats: 2}), /Simulated outage/);
      assert.deepEqual(await saveSignup({email: 'ada@example.test', seats: 2}), {ok: true});
      await assert.rejects(saveSignup({email: 'ada@example.test', seats: '2'}));
      console.log('Signup schema and service: boundaries, transforms, rejection, outage, and acceptance passed');
    `;
    const serviceBundle = await build({
      stdin: {contents: block.code + checks, resolveDir: work, loader: 'tsx'},
      bundle: true, write: false, platform: 'node', format: 'esm', jsx: 'automatic',
      packages: 'external', tsconfigRaw: {compilerOptions: {jsx: 'react-jsx'}},
    });
    const serviceFile = path.join(work, 'signup-service.mjs');
    fs.writeFileSync(serviceFile, serviceBundle.outputFiles[0].text);
    const serviceResult = spawnSync(process.execPath, [serviceFile], {encoding: 'utf8', timeout: 10000});
    assert.equal(serviceResult.status, 0, serviceResult.stderr);
    console.log(serviceResult.stdout.trimEnd());
  }

}
const config={compilerOptions:{target:'ES2022',module:'ESNext',moduleResolution:'Bundler',jsx:'react-jsx',strict:true,noEmit:true,skipLibCheck:true,types:['react','react-dom'],lib:['ES2022','DOM']},files:sources};
fs.writeFileSync(path.join(work,'tsconfig.json'),JSON.stringify(config,null,2));
const tsc=fileURLToPath(new URL('../bin/tsc',import.meta.resolve('typescript')));
const check=spawnSync(process.execPath,[tsc,'--project',path.join(work,'tsconfig.json')],{encoding:'utf8'});
assert.equal(check.status,0,check.stdout+check.stderr);
console.log('Strict TypeScript check passed for all code examples and exercise solutions');

if (process.argv.includes("--browser")) {
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors=[];
  page.on('pageerror',err=>errors.push(String(err)));
  const apps=blocks.filter(b=>b.lang==='tsx');
  for (let i=0;i<apps.length;i++) {
    const app=path.join(work,`App-${i}.tsx`);
    fs.writeFileSync(app,apps[i].code);
    const bundle=await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import App from './App-${i}.tsx'; createRoot(document.getElementById('root')).render(<App />);`,resolveDir:work,loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',tsconfigRaw:{compilerOptions:{jsx:'react-jsx'}},define:{'process.env.NODE_ENV':'"development"'}});
    await page.goto('about:blank');
    await page.setContent('<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body><div id="root"></div></body></html>');
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    const email=page.getByLabel('Email',{exact:true});
    const button=page.getByRole('button');
    await button.click();
    await page.getByText('Enter a valid email.',{exact:true}).waitFor();
    assert.equal(await email.getAttribute('aria-invalid'),'true');
    assert.equal(await email.evaluate(e=>e===document.activeElement),true);
    if(i===0) {
      await email.fill('ada@example.test');
      await button.click();
      await page.getByRole('status').filter({hasText:'Accepted: ada@example.test'}).waitFor();
      const receipt = await page.getByRole('status').textContent();
      await email.fill('');
      await button.click();
      await page.getByRole('alert').waitFor();
      assert.equal(await page.getByRole('status').textContent(), '');
      console.log(await page.getByRole('alert').textContent());
      console.log(receipt);
      console.log('One-field form: validation, focus, acceptance, and stale receipt checks passed');
      continue;
    }
    const seats=page.getByLabel('Seats (1–6)',{exact:true});
    await email.fill('ada@example.test');
    await seats.fill('');
    await button.click();
    await page.getByText('Enter a whole number.',{exact:true}).waitFor();
    assert.equal(await page.getByRole('status').textContent(),'');
    await seats.fill('7');
    await button.click();
    await page.getByText('Choose at most 6 seats.',{exact:true}).waitFor();
    await seats.fill('2');
    const messages = [];
    for(const [address,message] of [
      ['taken@example.test','This email already has a booking.'],
      ['offline@example.test','Could not save. Your entries are still here.'],
    ]) {
      await email.fill(address);
      await button.click();
      await page.getByRole('button',{name:'Saving',exact:true}).waitFor();
      assert.equal(await button.isDisabled(),true);
      assert.equal(await email.getAttribute('readonly'),'');
      await page.getByText(message,{exact:true}).waitFor();
      messages.push(await page.getByText(message, {exact:true}).textContent());
      assert.equal(await email.inputValue(),address);
      assert.equal(await seats.inputValue(),'2');
      assert.equal(await button.isEnabled(),true);
    }
    await email.fill('ada@example.test');
    await email.press('Enter');
    await page.getByRole('status').filter({hasText:'Saved 2 seat(s) for ada@example.test.'}).waitFor();
    assert.equal(await email.inputValue(),'');
    assert.equal(await seats.inputValue(),'1');
    assert.equal(await page.getByRole('alert').count(),0);
    for(const width of [390,1440]) {
      await page.setViewportSize({width,height:900});
      for(const theme of ['light','dark']) {
        await page.emulateMedia({colorScheme:theme});
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      }
    }
    messages.push(await page.getByRole('status').textContent());
    await button.click();
    await page.getByText('Enter a valid email.', {exact:true}).waitFor();
    assert.equal(await page.getByRole('status').textContent(), '');
    console.log(messages.join('\n'));
    console.log('Signup form: blank/range errors, pending, field rejection, outage, preservation, Enter submit, and reset passed');
  }
  await page.goto('about:blank');
  await page.addScriptTag({path:fileURLToPath(new URL('./mermaid.min.js',import.meta.resolve('mermaid')))});
  for(const theme of ['default','dark']) {
    await page.evaluate(t=>mermaid.initialize({startOnLoad:false,theme:t}),theme);
    let id=0;
    for(const diagram of blocks.filter(b=>b.lang==='mermaid')) {
      const length=await page.evaluate(async ({code,id})=>{const result=await mermaid.render(id,code);return result.svg.length;},{code:diagram.code,id:`diagram${theme}${id++}`});
      assert.ok(length>100);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('All four Mermaid diagrams rendered in light and dark themes');
} finally {
  await browser.close();
}
}
