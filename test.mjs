import test from 'node:test'
import assert from 'node:assert/strict'
import {serve} from './server.mjs'
import {run,validate} from './public/runtime.mjs'
import graph from './public/museum.network.json' with {type:'json'}
const base=new URL('http://127.0.0.1:8311/')
const q={start:540,end:960,buffer:10,accessible:false}
const servers=[serve(8311),serve(8312)]
test.after(()=>servers.forEach(s=>s.close()))
test('both orders and earliest finish',async()=>{
 const plans=await run(q,{base})
 assert.equal(plans[0].last.end,765)
 assert.equal(new Set(plans.map(p=>p.first.id)).size,2)
 for(const p of plans)assert.ok(p.first.end<=p.ride.leave&&p.arrival+10<=p.last.start&&p.last.end<=q.end)
})
test('step free MCP and peer consent',async()=>{
 let calls=0
 const plans=await run({...q,accessible:true,sly_data:{note:'private'}},{base,mcp:true,external:true,approve:url=>{assert.ok(!url.includes('private'));calls++;return true}})
 assert.equal(calls,2)
 assert.ok(plans.length&&plans.every(p=>p.ride.stepFree))
})
test('impossible window and validation',async()=>{
 assert.deepEqual(await run({...q,end:700},{base}),[])
 await assert.rejects(run({...q,buffer:-1},{base}),/buffer/)
})
test('denial and budget',async()=>{
 await assert.rejects(run(q,{base,external:true}),/denied/)
 await assert.rejects(run(q,{base,limit:2}),/budget/)
})
test('invalid network and cycle',()=>{
 for(const tools of [['curator'],['missing']]){
 const bad=structuredClone(graph)
 bad.tools[0].tools=tools
 assert.throws(()=>validate(bad,'museum','curator'),tools[0]==='curator'?/cycle/:/Invalid/)
 }
})

import {readFile} from 'node:fs/promises'
import {development} from './public/runtime.mjs'
const pages=new URL('https://example.github.io/MuseumRelay/public/')
test('Pages subpath resolves all static artifacts and refuses local options',async t=>{
 assert.equal(development(pages),false)
 const urls=[]
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.ok(url.href.startsWith(pages.href))
  assert.equal(options.credentials,'omit')
  assert.equal(options.redirect,'error')
  const path=url.href.slice(pages.href.length)
  urls.push(path)
  const body=await readFile(new URL('./public/'+path,import.meta.url),'utf8')
  assert.ok(!body.includes('127.0.0.1'))
  return new Response(body)
 })
 for(const flags of [{mcp:true},{external:true}])await assert.rejects(run(q,{base:pages,...flags}),/disabled/)
 assert.equal(urls.length,0)
 assert.equal((await run(q,{base:pages}))[0].last.end,765)
 assert.deepEqual(urls,['agent-manifest.json','museum.network.json','links.json','peer/agent-manifest.json','peer/transfers.network.json'])
})
test('streamed model delegation ranks only feasible plans and releases sessions',async t=>{
 const normal=await run(q,{base})
 const choices=['transfers','admissions','timed_entries','Bay first']
 let destroyed=0
 const original=globalThis.LanguageModel
 t.after(()=>{if(original)globalThis.LanguageModel=original
 else delete globalThis.LanguageModel})
 globalThis.LanguageModel={
  availability:async()=>'available',
  create:async()=>({
   async *promptStreaming(prompt,{responseConstraint}){
    assert.ok(!prompt.includes('PRIVATE'))
    assert.equal(responseConstraint.additionalProperties,false)
    yield '{"choice":'
    yield JSON.stringify(choices.shift()??'unexpected')+'}'
   },
   destroy(){destroyed++}
  })
 }
 const plans=await run({...q,sly_data:{note:'PRIVATE'}},{base,ai:true,preference:'Start at the Bay Museum'})
 assert.equal(plans[0].first.id,'B')
 assert.deepEqual(new Set(plans),new Set(normal))
 assert.equal(choices.length,0)
 await assert.rejects(run(q,{base,ai:true}),/Invalid model choice/)
 assert.equal(destroyed,2)
 globalThis.LanguageModel.availability=async()=>'downloadable'
 await assert.rejects(run(q,{base,ai:true}),/unavailable/)
 assert.equal(destroyed,2)
})
test('public UI assets exist and module imports are relative',async()=>{
 for(const path of ['index.html','app.mjs','runtime.mjs','inference.mjs','style.css']){
  const source=await readFile(new URL('./public/'+path,import.meta.url),'utf8')
  for(const [,link] of source.matchAll(/(?:src="|href="|import [^\n]+ from ')([^"']+)/g)){
   assert.ok(new URL(link,pages).href.startsWith(pages.href))
   await readFile(new URL('./public/'+link,import.meta.url))
  }
 }
})
