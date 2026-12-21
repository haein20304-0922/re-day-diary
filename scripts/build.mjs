import {mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync} from 'node:fs'
for(const d of ['dist/server','dist/.openai'])mkdirSync(d,{recursive:true})
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
else writeFileSync('dist/.openai/hosting.json',JSON.stringify({d1:'DB'}))
const read=p=>readFileSync(p,'utf8')
const page=read('index.html').replace('/*STYLE*/',()=>read('style.css')).replace('/*APP*/',()=>read('app.js')+'\n'+read('personal.js'))
writeFileSync('dist/server/index.js',read('worker/index.js').replace('"__PAGE__"',()=>JSON.stringify(page)))
