import assert from 'node:assert/strict';import {test} from 'node:test';import {readFile} from 'node:fs/promises';import {findSpaces,callAction} from './core.mjs';import {runAgent,loadNetwork,MODEL_URL} from './runtime.mjs';
const local=async p=>({json:async()=>JSON.parse(await readFile(new URL(p,import.meta.url),'utf8'))});
test('hard requirements never treat unknown restroom as confirmed',()=>{const o=findSpaces({stepFree:true,accessibleRestroom:true,maxNoise:2});assert.deepEqual(o.matches.map(r=>r.id),['north-quiet','annex']);assert(o.exclusions.some(r=>r.id==='garden'&&r.unmet.includes('Accessible restroom is not confirmed')));});
test('strict bounds and booleans',()=>{assert.throws(()=>findSpaces({maxNoise:6}));assert.throws(()=>findSpaces({stepFree:'true'}));assert.throws(()=>findSpaces({unexpected:true}));});
test('soft lighting preference and outlets',()=>{const o=findSpaces({lighting:'soft',outlets:true});assert.equal(o.matches[0].id,'north-quiet');assert(o.matches.every(r=>r.outlets));});
test('no matches honestly returns exclusions',()=>{const o=findSpaces({maxDistance:1,maxNoise:1,outlets:true});assert.equal(o.matches.length,0);assert.equal(o.exclusions.length,6);});
test('detail lookup',()=>{assert.equal(callAction('website_get_study_space',{id:'garden'}).record.accessibleRestroom,null);assert.equal(callAction('website_get_study_space',{id:'unknown'}).record,null);assert.throws(()=>callAction('execute',{id:'unknown'}));});
test('manifest loads two valid referenced agents',async()=>{const n=await loadNetwork(local);assert.equal(n.entry,'study_assistant');assert.equal(n.agents.size,2);});
test('fake model exercises delegation and grounded tool, key only sent to selected router',async()=>{
 const n=await loadNetwork(local);let i=0,seen=[];
 const fake=async(url,req)=>{assert.equal(url,MODEL_URL);assert.equal(req.headers.Authorization,'Bearer synthetic-test-token');const body=JSON.parse(req.body);assert(!req.body.includes('synthetic-test-token'));seen.push(body);const tc=(name,args,id)=>({choices:[{message:{tool_calls:[{id,type:'function',function:{name,arguments:JSON.stringify(args)}}]}}]});let response;
 if(i===0)response=tc('access_matcher',{request:'quiet, confirmed restroom'},'a');
 if(i===1)response=tc('website_find_study_spaces',{maxNoise:2,accessibleRestroom:true},'b');
 if(i===2){assert(body.messages.some(x=>x.role==='tool'&&x.content.includes('north-quiet')));response={choices:[{message:{content:'North Quiet Room and Annex Reading Room; fictional data.'}}]};}
 if(i===3){assert(body.messages.some(x=>x.role==='tool'&&x.content.includes('North Quiet Room')));response={choices:[{message:{content:'Two fictional matches.'}}]};}
 i++;return {ok:true,json:async()=>response};
 };assert.equal(await runAgent(n,'Find rooms',{key:'synthetic-test-token',fetcher:fake}),'Two fictional matches.');assert.equal(i,4);});
test('invalid key makes no request',async()=>{const n=await loadNetwork(local);await assert.rejects(runAgent(n,'test',{key:'',fetcher:()=>assert.fail('network should not be called')}),/key/);});
test('reference-runtime adapter exposes only declared read actions and preserves results',async()=>{
 const {registerActions}=await import('./site-actions.mjs');const defs=[];
 registerActions({register:d=>defs.push(d)});
 const manifest=await (await local('./agent-manifest.json')).json();
 assert.deepEqual(defs.map(d=>d.name).sort(),manifest.actions.agentTools.slice().sort());
 for(const d of defs)assert.equal(d.effect,'read');
 const filter=defs.find(d=>d.name==='find_study_spaces');
 for(const q of [{},{stepFree:true,maxNoise:2},{accessibleRestroom:true,outlets:true},{maxDistance:1,maxNoise:1}])assert.deepEqual(filter.execute(q),findSpaces(q));
 assert.throws(()=>filter.execute({maxNoise:6}));
 assert.equal(defs.find(d=>d.name==='get_study_space').execute({id:'garden'}).record.accessibleRestroom,null);
});
test('rejects unknown toolbox declarations instead of granting new capabilities',async()=>{
 const fake=async p=>{const obj=await (await local(p)).json();if(p.endsWith('.network.json'))obj.tools.push({name:'unknown',toolbox:'unknown'});return {json:async()=>obj};};
 await assert.rejects(loadNetwork(fake),/toolbox/);
});

const altered=change=>async p=>{const obj=await (await local(p)).json();change(p,obj);return {json:async()=>obj};};
test('rejects agent composition cycle before inference',async()=>{
 await assert.rejects(loadNetwork(altered((p,o)=>{if(p.endsWith('.network.json'))o.tools.find(t=>t.name==='access_matcher').tools.push('study_assistant');})),/cycle/);
});
test('rejects undeclared and inherited capability names',async()=>{
 for(const name of ['constructor','toString','website_get_study_space']){
  await assert.rejects(loadNetwork(altered((p,o)=>{if(p.endsWith('.network.json')){o.tools=o.tools.filter(t=>t.name!==name);o.tools[0].tools=[name];}})),/Unresolved/);
 }
 assert.throws(()=>callAction('constructor',{}),/Unknown action/);
});
test('rejects remote network references and duplicate tool names',async()=>{
 await assert.rejects(loadNetwork(altered((p,o)=>{if(p.endsWith('manifest.json'))o.networks[0].hocon='https://example.invalid/network.json';})),/path/);
 await assert.rejects(loadNetwork(altered((p,o)=>{if(p.endsWith('.network.json'))o.tools.push(o.tools[0]);})),/duplicate/);
});
test('invalid budget and invalid requests make zero model calls',async()=>{
 const n=await loadNetwork(local);const f=()=>assert.fail('no model request expected');
 for(const maxSteps of [0,9,Infinity,1.5])await assert.rejects(runAgent(n,'test',{key:'synthetic',maxSteps,fetcher:f}),/budget/);
 for(const request of ['',null,'x'.repeat(1001)])await assert.rejects(runAgent(n,request,{key:'synthetic',fetcher:f}),/request/);
});
test('step exhaustion bounds synthetic model calls',async()=>{
 const n=await loadNetwork(local);let calls=0;
 const fetcher=async()=>{calls++;return {ok:true,json:async()=>({choices:[{message:{tool_calls:[{id:'a'+calls,type:'function',function:{name:'website_get_study_space',arguments:'{"id":"garden"}'}}]}}]})};};
 await assert.rejects(runAgent(n,'test',{key:'synthetic',maxSteps:2,fetcher}),/budget exhausted/);assert.equal(calls,2);
});
