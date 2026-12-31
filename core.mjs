export const records = Object.freeze([
  {id:"north-quiet", name:"North Quiet Room", type:"Quiet room", distance:2, noise:1, stepFree:true, accessibleRestroom:true, lighting:"soft", outlets:true, open:"08:00–20:00"},
  {id:"atrium",name:"Atrium Tables",type:"Shared area",distance:1,noise:4,stepFree:true,accessibleRestroom:true,lighting:"bright",outlets:false,open:"07:00–22:00"},
  {id:"garden",name:"Garden Study Booth",type:"Individual booth",distance:4,noise:2,stepFree:true,accessibleRestroom:null,lighting:"natural",outlets:true,open:"09:00–17:00"},
  {id:"west-lab",name:"West Project Lab",type:"Group room",distance:3,noise:3,stepFree:false,accessibleRestroom:false,lighting:"bright",outlets:true,open:"10:00–19:00"},
  {id:"annex",name:"Annex Reading Room",type:"Quiet room",distance:5,noise:1,stepFree:true,accessibleRestroom:true,lighting:"natural",outlets:false,open:"08:00–18:00"},
  {id:"commons",name:"Commons Workshop",type:"Shared area",distance:2,noise:3,stepFree:true,accessibleRestroom:true,lighting:"soft",outlets:true,open:"09:00–21:00"}
].map(Object.freeze));
export const querySchema={type:"object",additionalProperties:false,properties:{
  stepFree:{type:"boolean",description:"Require confirmed step-free access when true"},
  accessibleRestroom:{type:"boolean",description:"Require confirmed accessible restroom when true"},
  maxNoise:{type:"integer",minimum:1,maximum:5,description:"Maximum noise rating; 1 is quiet"},
  maxDistance:{type:"integer",minimum:1,maximum:5,description:"Maximum fictional walk length in minutes"},
  lighting:{type:"string",enum:["soft","bright","natural"],description:"Prefer this lighting"},
  outlets:{type:"boolean",description:"Require outlets when true"}
}};
export function validate(schema, args) {
  if(!args || typeof args!=="object" || Array.isArray(args)) throw Error("Arguments must be an object");
  for(const k of schema.required??[]) if(!Object.hasOwn(args,k)) throw Error("Missing "+k);
  for(const [k,v] of Object.entries(args)){
    const p=schema.properties?.[k]; if(!p) throw Error("Unexpected field "+k);
    if(p.type==="integer" && (!Number.isInteger(v)||(p.minimum!==undefined&&v<p.minimum)||(p.maximum!==undefined&&v>p.maximum)))throw Error("Invalid integer "+k);
    if(p.type==="boolean"&&typeof v!=="boolean")throw Error("Invalid boolean "+k);
    if(p.type==="string"&&(typeof v!=="string"||v.length>1000))throw Error("Invalid string "+k);
    if(p.enum&&!p.enum.includes(v))throw Error("Invalid choice "+k);
  }
  return args;
}
export function findSpaces(args={}) {
  validate(querySchema,args);
  let matches=[], exclusions=[];
  for (const r of records) {
    const unmet=[];
    if(args.stepFree && r.stepFree!==true) unmet.push("Step-free access is not confirmed");
    if(args.accessibleRestroom && r.accessibleRestroom!==true)unmet.push("Accessible restroom is not confirmed");
    if(args.maxNoise!==undefined && r.noise>args.maxNoise)unmet.push("Noise exceeds maximum");
    if(args.maxDistance!==undefined && r.distance>args.maxDistance)unmet.push("Walk distance exceeds maximum");
    if(args.outlets && !r.outlets)unmet.push("Power outlets unavailable");
    if(unmet.length) exclusions.push({id:r.id,name:r.name,unmet});
    else matches.push({...r, score: 15-r.noise-r.distance+(r.lighting===args.lighting?3:0),lightingMatch:args.lighting===undefined?null:r.lighting===args.lighting});
  }
  matches.sort((a,b)=>b.score-a.score || a.id.localeCompare(b.id));
  return {sampleData:true,notice:"Fictional demonstration records, not live access or booking data.",matches,exclusions};
}
export const actions = {
  website_find_study_spaces: {description:"Filter fictional study-space records, including reasons for exclusions",parameters:querySchema,run:findSpaces},
  website_get_study_space: {description:"Get one fictional study-space record",parameters:{type:"object",properties:{id:{type:"string"}},required:["id"],additionalProperties:false},run:({id})=>{const r=records.find(x=>x.id===id);return {sampleData:true,record:r??null};}}
};
export function callAction(name,args) {
  const a=Object.hasOwn(actions,name)?actions[name]:null;if(!a)throw Error("Unknown action");
  return a.run(validate(a.parameters,args));
}
