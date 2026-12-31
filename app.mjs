import {findSpaces} from './core.mjs';import {loadNetwork,runAgent} from './runtime.mjs';
const finder=document.querySelector('#finder');const results=document.querySelector('#results');
function render(){
 const fd=new FormData(finder);const args={};
 for(const name of ['stepFree','accessibleRestroom','outlets'])if(fd.has(name))args[name]=true;
 for(const name of ['maxNoise','maxDistance'])if(fd.get(name))args[name]=Number(fd.get(name));
 if(fd.get('lighting'))args.lighting=fd.get('lighting');
 const out=findSpaces(args);document.querySelector('#count').textContent=out.matches.length+' fictional matching spaces';
 results.replaceChildren();
 for(const item of out.matches){
  const card=document.createElement('article');card.className='result';const h=document.createElement('h3');h.textContent=item.name;
  const p=document.createElement('p');p.className='tagline';p.textContent=item.type+' · '+item.distance+' min sample walk · Noise '+item.noise+'/5';
  const q=document.createElement('p');q.textContent='Step-free: '+(item.stepFree?'confirmed':'not confirmed')+' · Accessible restroom: '+(item.accessibleRestroom===null?'unknown':item.accessibleRestroom?'confirmed':'not confirmed')+' · '+item.lighting+' light · '+(item.outlets?'outlets':'no outlets');
  const r=document.createElement('p');r.textContent='Sample hours: '+item.open;card.append(h,p,q,r);results.append(card);
 }
 const exclusions=document.querySelector('#exclusions');exclusions.replaceChildren();for(const item of out.exclusions){const li=document.createElement('li');li.textContent=item.name+': '+item.unmet.join('; ');exclusions.append(li);}
 if(!out.matches.length)results.textContent='No sample location meets every required feature. Adjust preferences thoughtfully.';
}
finder.addEventListener('submit',e=>{e.preventDefault();render();});render();
const chat=document.querySelector('#chat'),button=chat.querySelector('button'),status=document.querySelector('#status'),answer=document.querySelector('#answer');
chat.addEventListener('submit',async e=>{
 e.preventDefault();button.disabled=true;answer.textContent='';status.textContent='Loading agent definition…';
 try{
  const request=document.querySelector('#question').value.trim();if(!request||request.length>1000)throw Error('Question must be 1–1000 characters.');
  const network=await loadNetwork();const key=document.querySelector('#key').value,model=document.querySelector('#model').value;
  if(!key.trim())throw Error('A personal API key is required for the assistant; use the free filters above instead.');
  const result=await runAgent(network,request,{key,model,signal:AbortSignal.timeout(60000),trace:t=>status.textContent=t.agent+': '+t.event+(t.name?' '+t.name:'')});
  answer.textContent=result;status.textContent='Answer complete. Sample data only.';
 }catch(err){status.textContent='Could not complete: '+err.message;}finally{button.disabled=false;}
});
