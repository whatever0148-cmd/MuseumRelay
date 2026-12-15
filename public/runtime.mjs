import {choose,withModel} from './inference.mjs'
export const development=base=>base.href==='http://127.0.0.1:8311/'
const canonical=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
const requireThat=(condition,message='Invalid network')=>{if(!condition)throw Error(message)}
const keys=(o,names)=>o && Object.keys(o).sort().join()===names.split(' ').sort().join()
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
const schema={type:'object',properties:{start:{type:'integer',minimum:0,maximum:1439},end:{type:'integer',minimum:1,maximum:1440},buffer:{type:'integer',minimum:0,maximum:60},accessible:{type:'boolean'}},required:['start','end','buffer','accessible'],additionalProperties:false}
function check(q){
 requireThat(keys(q,'start end accessible buffer')&&int(q.start,0,1439)&&int(q.end,q.start+1,1440)&&int(q.buffer,0,60)&&typeof q.accessible==='boolean','Check your time window and buffer')
}
export const action={name:'timed_entries',purpose:'Read public timed admissions',effect:'read',inputSchema:schema,handler(q){
 check(q)
 return Object.entries({A:[540,630,720,825,930],B:[565,675,750,885,990]}).flatMap(([id,times])=>times.map(start=>({id,start,end:start+(id==='A'?80:90)}))).filter(v=>v.start>=q.start&&v.end<=q.end)
}}
export function solve(visits,routes,q){
 const plans=[]
 for(const first of visits)for(const ride of routes)for(const last of visits){
  const arrival=ride.leave+ride.minutes
  if(first.id!==last.id&&ride.from===first.id&&first.end<=ride.leave&&arrival+q.buffer<=last.start&&(!q.accessible||ride.stepFree))
   plans.push({first,ride,arrival,last,idle:ride.leave-first.end+last.start-arrival})
 }
 return plans.sort((a,b)=>a.last.end-b.last.end||a.idle-b.idle)
}
export function validate(graph,name,front){
 requireThat(['museum','transfers'].includes(name))
 const peer=name==='transfers'
 const expected=peer?{dispatcher:[]}:{curator:['admissions','transfers'],admissions:['timed_entries']}
 requireThat(keys(graph,'metadata tools')&&graph.metadata.name===name&&graph.metadata.front_man===front&&front===Object.keys(expected)[0]&&Array.isArray(graph.tools))
 requireThat(keys(graph.metadata,peer?'name front_man description departures':'name front_man description')&&typeof graph.metadata.description==='string'&&graph.metadata.description.trim())
 const map=new Map(graph.tools.map(a=>[a.name,a]))
 requireThat(map.size===graph.tools.length&&map.size===Object.keys(expected).length)
 function walk(id,path=[]){
  requireThat(!path.includes(id),'Composition cycle')
  const a=map.get(id)
  requireThat(Array.isArray(a.tools)&&path.length<3)
  for(const child of a.tools)if(map.has(child))walk(child,[...path,id])
 }
 requireThat(map.has(front))
 walk(front)
 for(const [id,tools] of Object.entries(expected)){
  const a=map.get(id)
  requireThat(keys(a,'name function instructions tools')&&keys(a.function,'description parameters')&&[a.instructions,a.function.description].every(s=>typeof s==='string'&&s.trim())&&canonical(a.function.parameters)===canonical(schema)&&JSON.stringify(a.tools)===JSON.stringify(tools))
 }
 if(peer){
  const r=graph.metadata.departures
  requireThat(Array.isArray(r)&&r.length<=100&&r.every(x=>keys(x,'from leave minutes stepFree')&&['A','B'].includes(x.from)&&int(x.leave,0,1439)&&int(x.minutes,1,180)&&typeof x.stepFree==='boolean'))
 }
 return map
}
// A constrained browser model streams one typed decision per turn.
export async function* rules(agent,q,history,metadata){
 for(const tool of agent.tools)if(!history.has(tool)){yield {tool,args:q};return}
 if(agent.name==='dispatcher')yield {result:metadata.departures.filter(r=>r.leave>=q.start&&r.leave+r.minutes<=q.end&&(!q.accessible||r.stepFree))}
 if(agent.name==='admissions')yield {result:history.get('timed_entries')}
 if(agent.name==='curator')yield {result:solve(history.get('admissions'),history.get('transfers'),q)}
}
export async function run(input,{base=new URL('.',import.meta.url),ai=false,preference='',approve=()=>false,log=()=>{},limit=4,mcp=false,external=false}={}){
 if(globalThis.location)requireThat(base.href===new URL('.',import.meta.url).href&&base.origin===location.origin,'Invalid caller base')
 requireThat(development(base)||(!mcp&&!external),'Local options disabled')
 requireThat(typeof preference==='string'&&preference.length<=160,'Preference too long')
 let model
 const {start,end,buffer,accessible}=input,q={start,end,buffer,accessible}
 check(q)
 const signal=AbortSignal.timeout(30000)
 let calls=0,requests=0
 const tick=()=>{signal.throwIfAborted();requireThat(++calls<=Math.min(4,limit),'Agent budget exceeded')}
 async function read(url){
  signal.throwIfAborted()
  requireThat(++requests<=5,'Request budget exceeded')
  requireThat(!url.username&&!url.password&&!url.search&&!url.hash&&(url.protocol==='https:'||url.protocol==='http:'&&url.hostname==='127.0.0.1'),'Unsafe destination')
  if(url.origin!==base.origin){
   requireThat(development(base)&&url.origin===allowed&&policy.includes(url.origin),'Origin blocked')
   requireThat(await approve(url.href),'Contact denied')
   log('Approved '+url.origin)
  }
  signal.throwIfAborted()
  log('Read '+url.href)
  const response=await fetch(url,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'})
  requireThat(response.ok,'Artifact unavailable')
  const body=await response.text()
  requireThat(body.length<65536,'Artifact too large')
  return JSON.parse(body)
 }
 const allowed='http://127.0.0.1:8312'
 let policy=[]
 async function load(site,name){
  const manifest=await read(new URL('agent-manifest.json',site))
  const matches=manifest.networks.filter(n=>n.name===name)
  requireThat(matches.length===1&&matches[0].hocon===name+'.network.json','Exact network unavailable')
  if(name==='museum'){
   policy=manifest.peer_policy.allowed_origins
   requireThat(Array.isArray(policy)&&manifest.llm.router==='browser'&&manifest.llm.model==='relay-rules-v1','Unknown router')
   requireThat(policy.includes('self'),'Same site access denied')
   if(ai)requireThat(manifest.llm.optional_models?.includes('browser-prompt-api'),'Model unavailable')
   log('Browser model · '+(ai?'browser-prompt-api':manifest.llm.model))
  }
  const {front_man,hocon}=matches[0],graph=await read(new URL(hocon,site))
  return {agents:validate(graph,name,front_man),front_man,metadata:graph.metadata}
 }
 const local=await load(base,'museum')
 const links=await read(new URL('links.json',base))
 const target=new URL(external?allowed+'/peer/transfers':links.networks.museum.transfers,base)
 requireThat(target.href===new URL('peer/transfers',external?allowed+'/':base).href,'Unknown peer or cycle')
 const peer=await load(new URL('.',target),'transfers')
 async function* decide(agent,history,metadata){
  const pending=agent.tools.filter(t=>!history.has(t))
  if(model&&pending.length){
   const tools=pending.map(name=>{
    const descriptor=name===action.name?{description:action.purpose,parameters:schema}
     :name==='transfers'?{description:'Find eligible shuttle departures',parameters:schema}
     :local.agents.get(name).function
    return {name,...descriptor}
   })
   const tool=await choose(model,{task:'Choose the next required tool',instructions:agent.instructions,tools,request:q,completed:[...history.keys()]},pending,signal)
   log('Model selected · '+tool)
   yield {tool,args:q}
   return
  }
  yield* rules(agent,q,history,metadata)
 }
 async function invoke(net,id,depth){
  tick()
  requireThat(depth<=2,'Depth exceeded')
  log('Agent · '+id)
  const history=new Map()
  for(let turn=0;turn<3;turn++){
   for await(const decision of decide(net.agents.get(id),history,net.metadata)){
    signal.throwIfAborted()
    if('result' in decision)return decision.result
    const {tool,args}=decision
    check(args)
    requireThat(net.agents.get(id).tools.includes(tool))
    let result
    if(tool===action.name){tick();log('Read action · '+tool);result=mcp?await mcpRead(base,args,signal,log):action.handler(args)}
    else if(tool==='transfers'){
     log('Caller model retained · No private fields')
     result=await invoke(peer,peer.front_man,depth+1)
    }else result=await invoke(net,tool,depth+1)
    history.set(tool,result)
   }
  }
  throw Error('Turn limit reached')
 }
 if(!ai)return invoke(local,local.front_man,0)
 return withModel(signal,async session=>{
  model=session
  const plans=await invoke(local,local.front_man,0)
  if(preference.trim()&&plans.length>1){
   const order=await choose(model,{task:'Pick the best ranking for the preference. Default to earliest finish.',preference},['earliest finish','least waiting','latest start','Archive first','Bay first'],signal)
   signal.throwIfAborted()
   log('Ranking · '+order)
   const score=p=>({
    'earliest finish':p.last.end,'least waiting':p.idle,'latest start':-p.first.start,
    'Archive first':Number(p.first.id!=='A'),'Bay first':Number(p.first.id!=='B')
   })[order]
   plans.sort((a,b)=>score(a)-score(b))
  }
  return plans
 })
}

async function mcpRead(base,q,signal,log){
 let count=0
 async function rpc(method,params){
  const id=++count
  requireThat(id<=4,'MCP budget exceeded')
  log('MCP · '+method)
  const response=await fetch(new URL('/mcp',base),{method:'POST',signal,credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream','MCP-Protocol-Version':'2025-06-18'},body:JSON.stringify({jsonrpc:'2.0',id:id===2?undefined:id,method,params})})
  requireThat(response.ok,'MCP unavailable')
  if(id===2)return
  const data=await response.json()
  requireThat(data.id===id&&data.result&&!data.result.isError,'MCP error')
  return data.result
 }
 const init=await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'Relay',version:'1'}})
 requireThat(init.protocolVersion==='2025-06-18')
 await rpc('notifications/initialized',{})
 const list=await rpc('tools/list',{})
 requireThat(list.tools.some(t=>t.name===action.name&&canonical(t.inputSchema)===canonical(schema)))
 const data=await rpc('tools/call',{name:action.name,arguments:q})
 const visits=JSON.parse(data.content[0].text)
 requireThat(JSON.stringify(visits)===JSON.stringify(action.handler(q)),'Schedule mismatch')
 return visits
}
