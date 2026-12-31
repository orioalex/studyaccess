import {actions,validate,callAction} from './core.mjs';
export const MODEL_URL="https://openrouter.ai/api/v1/chat/completions";
export async function loadNetwork(fetcher=fetch) {
 const m=await (await fetcher('./agent-manifest.json')).json();
 const n=m.networks.find(x=>x.name==="study_access");
 if(!n)throw Error("Network not found");
 if(typeof n.hocon!=="string"||!/^[-a-zA-Z0-9_.]+\.json$/.test(n.hocon)||n.hocon.includes(".."))throw Error("Invalid local network path");
 const d=await (await fetcher('./'+n.hocon)).json();
 if(!Array.isArray(d.tools)||d.tools.length>32)throw Error("Invalid tool count");
 const agents=new Map(), declared=new Set();
 for(const a of d.tools){
   if(!a||typeof a.name!=="string"||!/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(a.name)||declared.has(a.name))throw Error("Invalid or duplicate tool name");
   declared.add(a.name);
   if(a.toolbox!==undefined){
     if(a.toolbox!==a.name||!Object.hasOwn(actions,a.name))throw Error("Unrecognized toolbox action");
     continue;
   }
   if(Object.hasOwn(actions,a.name)||typeof a.instructions!=="string"||!a.instructions||!a.function?.parameters||!Array.isArray(a.tools)||a.tools.length>16||new Set(a.tools).size!==a.tools.length)throw Error("Invalid agent"); agents.set(a.name,a);
 }
 for (const a of agents.values())for(const name of a.tools)if(!agents.has(name)&&!(declared.has(name)&&Object.hasOwn(actions,name)))throw Error("Unresolved tool");
 if(!agents.has(n.front_man))throw Error("Invalid front agent");
 // Reject cycles before any inference, including unreachable definitions.
 const visiting=new Set(),visited=new Set();
 function visit(name){
   if(visiting.has(name))throw Error("Agent composition cycle");
   if(visited.has(name))return;
   visiting.add(name);
   for(const target of agents.get(name).tools)if(agents.has(target))visit(target);
   visiting.delete(name);visited.add(name);
 }
 for(const name of agents.keys())visit(name);
 return {manifest:m,definition:d,entry:n.front_man,agents};
}
export async function runAgent(network, request, {key,model="openai/gpt-4o-mini",fetcher=fetch, maxSteps=8,signal,trace=()=>{}}={}) {
  if(typeof key!=="string"||!key.trim()||/\s/.test(key))throw Error("Enter a valid personal API key first");
  if(typeof model!=="string"||!model||model.length>120)throw Error("Invalid model");
  if(!Number.isInteger(maxSteps)||maxSteps<1||maxSteps>8)throw Error("Invalid step budget");
  if(typeof request!=="string"||!request.trim()||request.length>1000)throw Error("Invalid request");
  const budget={remaining:maxSteps};
  const run=async(name,request,depth=0)=>{
    if(depth>2)throw Error("Agent composition budget exhausted");
    const agent=network.agents.get(name);
    if(!agent)throw Error("Unknown agent");
    const messages=[{role:"system",content:agent.instructions},{role:"user",content:request}];
    const tools=agent.tools.map(n=>{const a=Object.hasOwn(actions,n)?actions[n]:network.agents.get(n)?.function;return {type:"function",function:{name:n,description:a.description,parameters:a.parameters}}});
    while(budget.remaining-->0) {
      trace({agent:name,event:"model request"});
      const res=await fetcher(MODEL_URL,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},signal,body:JSON.stringify({model,messages,tools,max_tokens:512})});
      if(!res.ok)throw Error("Model router returned HTTP "+res.status);
      const msg=(await res.json()).choices?.[0]?.message;
      if(!msg)throw Error("Missing model response");
      if(!msg.tool_calls?.length)return String(msg.content??"");
      messages.push({role:"assistant",content:msg.content??null,tool_calls:msg.tool_calls});
      // Execute sequentially and reject oversized batches, ensuring bounded local calls.
      if(msg.tool_calls.length>4)throw Error("Too many tool calls");
      for(const t of msg.tool_calls) {
        let result;
        try{
          const {name:n,arguments:arg}=t.function;
          if(!agent.tools.includes(n))throw Error("Tool not offered");
          const args=JSON.parse(arg||"{}");
          trace({agent:name,event:"tool call",name:n});
          if(Object.hasOwn(actions,n))result=callAction(n,args);
          else {validate(network.agents.get(n).function.parameters,args);result=await run(n,args.request,depth+1);}
        }catch(e){result={error:e.message};}
        messages.push({role:"tool",tool_call_id:t.id,content:JSON.stringify(result)});
      }
    }
    throw Error("Agent step budget exhausted");
  };
  return run(network.entry,request);
}
