import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {action} from './public/runtime.mjs'
export function serve(port){
 return createServer(async(req,res)=>{
  try{
   const path=req.url==='/'?'/index.html':req.url
   if(path==='/mcp'&&req.method==='POST'){
    if(req.headers.origin&&req.headers.origin!=='http://127.0.0.1:'+res.socket.localPort)throw Error()
    let body=''
    for await(const part of req){body+=part;if(body.length>8192)throw Error()}
    const {id,method,params}=JSON.parse(body)
    if(method==='notifications/initialized'){res.writeHead(202);return res.end()}
    let result
    if(method==='initialize')result={protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'MuseumRelay',version:'1'}}
    if(method==='tools/list')result={tools:[{name:action.name,description:action.purpose,inputSchema:action.inputSchema}]}
    if(method==='tools/call'&&params.name===action.name)result={content:[{type:'text',text:JSON.stringify(action.handler(params.arguments))}]}
    res.setHeader('Content-Type','application/json')
    return res.end(JSON.stringify({jsonrpc:'2.0',id,...(result?{result}:{error:{code:-32601,message:'Unknown method'}})}))
   }
   if(!/^\/(peer\/)?[a-z.-]+\.(html|css|json|mjs)$/.test(path))throw Error()
   const file=await readFile(new URL('./public'+path,import.meta.url))
   if(path.endsWith('.json'))res.setHeader('Access-Control-Allow-Origin','*')
   res.setHeader('Content-Type',({html:'text/html',css:'text/css',json:'application/json',mjs:'text/javascript'})[path.split('.').at(-1)]+'; charset=utf-8')
   if(path==='/agent-manifest.json'&&port===8311){
    const local=JSON.parse(file)
    local.peer_policy.allowed_origins.push('http://127.0.0.1:8312')
    return res.end(JSON.stringify(local))
   }
   res.end(file)
  }catch{res.writeHead(404);res.end()}
 }).listen(port,'127.0.0.1')
}
if(import.meta.main){serve(8311);serve(8312);console.log('http://127.0.0.1:8311/')}
