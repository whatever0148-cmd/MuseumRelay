import {available} from './inference.mjs'
import {run,development} from './runtime.mjs'
const form=document.querySelector('form'),out=document.querySelector('article'),trace=document.querySelector('pre')
const dev=development(new URL('.',import.meta.url))
const local=document.querySelector('#local')
if(dev)local.hidden=false
else local.remove()
const ai=form.elements.ai
ai.checked=false
ai.onchange=()=>document.querySelector('#wish').hidden=!ai.checked
available().then(ready=>{
 ai.disabled=!ready
 document.querySelector('#status').textContent=ready?'Optional tool selection and route ranking':'Using rules. No installed browser model detected.'
})
const time=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
const title=id=>id==='A'?'Archive of Form':'Bay Museum'
function render(plans,i=0){
 if(!plans.length){out.innerHTML='<small>NO CONNECTION</small><h2>Give the day more time.</h2>Neither order fits. Try a later finish or an earlier start.';return}
 const {first,ride,arrival,last,idle}=plans[i]
 const visit=v=>row(v.start,title(v.id), 'Visit until '+time(v.end))
 function row(n,name,detail){return '<div class="row"><b>'+time(n)+'</b><div>'+name+'<span>'+detail+'</span></div></div>'}
 out.innerHTML='<small>ROUTE '+(i+1)+' OF '+plans.length+' · '+idle+' MIN BETWEEN ACTIVITIES</small><h2>Finish by '+time(last.end)+'</h2>'+visit(first)+row(ride.leave,ride.stepFree?'Step free shuttle':'Standard shuttle','Arrive '+time(arrival)+' · '+(last.start-arrival)+' min before entry')+visit(last)
 if(plans.length>1){
  const next=document.createElement('button')
  next.textContent='Next route →'
  next.onclick=()=>render(plans,(i+1)%plans.length)
  out.append(next)
 }
}
form.onsubmit=async e=>{
 e.preventDefault()
 const f=form.elements
 trace.textContent=''
 out.textContent='Checking schedules…'
 const button=form.querySelector('button')
 button.disabled=true
 try{
  render(await run({start:f.start.valueAsNumber/60000,end:f.end.valueAsNumber/60000,buffer:f.buffer.valueAsNumber,accessible:f.accessible.checked},{ai:ai.checked&&!ai.disabled,preference:ai.checked?f.preference.value:"",external:dev&&f.external.checked,mcp:dev&&f.mcp.checked,approve:url=>confirm('Fetch public transfer network data from '+url+'? No visitor details will be sent.'),log:s=>trace.textContent+=s+'\n'}))
 }catch(err){out.textContent='Planning stopped. '+err.message;trace.textContent+=err.message}
 finally{button.disabled=false}
}
form.requestSubmit()
