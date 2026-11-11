import { readFileSync } from 'node:fs';
import { loadPyodide } from 'pyodide';
import { parse } from 'yaml';
const root='content/stages/5-backend/fastapi/settings-in-fastapi';
const py=await loadPyodide();
let output=[];
py.setStdout({batched: s=>output.push(s)});
py.runPython(readFileSync(`${root}/cache_demo.py`,'utf8'));
if(output.join('\n')!=='10\n10\nhits 1 misses 1\n25') throw new Error('Cache output mismatch');
console.log('Cache output verified in Pyodide');
const exercises=parse(readFileSync(`${root}/exercises.yaml`,'utf8')).exercises;
for(const ex of exercises.filter(x=>x.tests)) {
 for(const part of ['solution','starter']) {
  py.globals.set('lesson_code', ex[part]);
  py.globals.set('lesson_tests', ex.tests);
  const failed=py.runPython(`
ns = {}
exec(lesson_code, ns)
exec(lesson_tests, ns)
failed = 0
for name, fn in list(ns.items()):
    if name.startswith('test_') and callable(fn):
        try:
            fn()
        except Exception:
            failed += 1
failed
`);
  if((part==='solution' && failed!==0)||(part==='starter' && failed===0)) throw new Error(`${ex.id} ${part} failed validation`);
  console.log(ex.id,part,'failing tests:',failed);
 }
}
