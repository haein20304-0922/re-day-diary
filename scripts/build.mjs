import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
for(const d of ['dist/server','dist/.openai'])mkdirSync(d,{recursive:true})
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
const read=p=>readFileSync(p,'utf8')
const page=read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*APP*/',()=>read('app.js'))
execFileSync(process.platform==='win32'?'tar.exe':'tar',['-a','-cf','dist/re-day.zip','index.html','style.css','app.js','worker/index.js','drizzle','contracts','tests.mjs','scripts/build.mjs','README.md','package.json'])
writeFileSync('dist/server/index.js',read('worker/index.js').replace('"__PAGE__"',()=>JSON.stringify(page)).replace('__ZIP__',readFileSync('dist/re-day.zip').toString('base64')))
