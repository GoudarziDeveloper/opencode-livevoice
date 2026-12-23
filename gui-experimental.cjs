"use strict";
const {Plugin,Ipc,Command,ComposerPill,SettingsPage,TitlebarItem}=require("@opencode/plugin/gui");
const {Schema}=require("effect");
const {createSignal,createComponent,createEffect,onCleanup}=require("solid-js");
const fs=require("node:fs"), path=require("node:path"), os=require("node:os"), net=require("node:net"), cp=require("node:child_process");
const bridge=Ipc.define({id:"opencode-livevoice.audio",methods:{call:{input:Schema.String,output:Schema.String}}});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function splitSpeech(text,skipCode=true,limit=240) {
  text=(skipCode?text.replace(/```[\s\S]*?```/g,". "):text).replace(/!\[[^\]]*\]\([^)]*\)/g,"").replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/https?:\/\/\S+/g,"").replace(/[*#`~]/g,"").trim();
  const out=[]; for(const part of text.split(/(?<=[.!؟?؛])(?=\s|$)|\n+/u)) {
    let line=part.trim(); while(line.length>limit) {let i=line.lastIndexOf(" ",limit); if(i<30)i=limit;out.push(line.slice(0,i));line=line.slice(i).trim();} if(line)out.push(line);
  }
  return out.reduce((a,b)=>{if(a.length&&a[a.length-1].length+b.length<Math.min(150,limit)&&(!scriptLanguage(b)||!scriptLanguage(a[a.length-1])||scriptLanguage(b)===scriptLanguage(a[a.length-1])))a[a.length-1]+=" "+b;else a.push(b);return a;},[]);
}
function rowsOf(result) {
  const x=result?.data??result;
  if(Array.isArray(x))return x;
  if(Array.isArray(x?.data))return x.data;
  if(Array.isArray(x?.messages))return x.messages;
  throw Error("Unsupported message list schema; no automatic prompt sent.");
}
function messageId(m){return m?.id??m?.info?.id??m?.message?.id;}
// Normalize the native first user message for a single, verified handoff.
function sameDraftText(a,b){const norm=x=>String(x??"").replace(/\u200b/g,"").replace(/\s+/gu," ").trim();return !!norm(b)&&norm(a)===norm(b);}
function userMessageText(m){
  const v=m?.info??m?.message??m;
  if((v.role??v.type)!=="user")return "";
  const parts=m.parts??v.parts??v.content??m.content??v.items??m.items;
  if(Array.isArray(parts))return parts.filter(p=>p.type==="text"&&typeof p.text==="string").map(p=>p.text).join("\n");
  if(parts?.type==="text"&&typeof parts.text==="string")return parts.text;
  if(typeof parts==="string")return parts;
  return typeof v.text==="string"?v.text:"";
}
function draftRuntimeConfig(saved){
  // The legacy GUI does not expose a draft provider. Do not unload other models.
  const cpu=saved.asrBackend==="cpu"||(saved.asrBackend==="inherit"&&saved.backend==="cpu");
  return {...saved,releaseMode:"off",backend:"auto",localBackend:"auto",asrBackend:cpu?"cpu":"auto",remoteProviders:[]};
}
function assistantText(m) {
  const v=m?.info??m?.message??m;
  if((v.role??v.type)!=="assistant")return "";
  const parts=m.parts??v.parts??v.content??m.content??v.items??m.items;
  if(Array.isArray(parts))return parts.filter(p=>p.type==="text"&&typeof p.text==="string").map(p=>p.text).join("\n");
  if(parts?.type==="text"&&typeof parts.text==="string")return parts.text;
  if(typeof parts==="string")return parts;
  return typeof v.text==="string"?v.text:"";
}
function wav16(frames,rate){
  const n=frames.reduce((s,f)=>s+f.length,0), src=new Float32Array(n);let o=0;
  for(const f of frames){src.set(f,o);o+=f.length;}
  const count=Math.floor(n*16000/rate), buffer=new ArrayBuffer(44+count*2), d=new DataView(buffer);
  const str=(i,s)=>{for(let k=0;k<s.length;k++)d.setUint8(i+k,s.charCodeAt(k));};
  str(0,"RIFF");d.setUint32(4,36+count*2,true);str(8,"WAVE");str(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,1,true);d.setUint32(24,16000,true);d.setUint32(28,32000,true);d.setUint16(32,2,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,count*2,true);
  for(let i=0;i<count;i++){const start=Math.floor(i*rate/16000),end=Math.max(start+1,Math.floor((i+1)*rate/16000));let s=0;for(let j=start;j<end&&j<n;j++)s+=src[j];s=Math.max(-1,Math.min(1,s/(end-start)));d.setInt16(44+2*i,s<0?s*32768:s*32767,true);}
  return new Uint8Array(buffer);
}
function base64(bytes){let s="";for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
const ICON_SPEAKER='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h3l4-3v10l-4-3H2zM11 6a3 3 0 0 1 0 4M13 4a6 6 0 0 1 0 8"/></svg>';
const ICON_HEADPHONES='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M2 9V7a6 6 0 0 1 12 0v2"/><rect x="2" y="8" width="3" height="5" rx="1"/><rect x="11" y="8" width="3" height="5" rx="1"/></svg>';
const ICON_GEAR='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.2"><path d="m6 2 4 0 .4 2 1.7 1 1.9-.6 2 3.3-1.6 1.3v2l1.6 1.3-2 3.3-1.9-.6-1.7 1-.4 2H6l-.4-2-1.7-1-1.9.6-2-3.3L1.6 11V9L0 7.7l2-3.3 1.9.6 1.7-1z" transform="translate(1 0) scale(.86)"/><circle cx="8" cy="8" r="2.4"/></svg>';
function defaults(home){return {
  engine:home+"/.unsloth/audio.cpp/audiocpp_server",asr:home+"/LocalAI/voice-models/Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf",tts:home+"/LocalAI/voice-models/OmniVoice-GGUF/omnivoice-bf16.gguf",
  asrFamily:"qwen3_asr",ttsFamily:"omnivoice",libraryPaths:"",backend:"auto",asrBackend:"inherit",ttsBackend:"inherit",localBackend:"cpu",localVoiceMode:"parallel",residentKeepWarm:true,residentLocalHeadroomMiB:2048,sequentialProviders:"localai",threads:6,gpuDevice:0,gpuFreeMiB:4500,gpuReserveMiB:512,cpuFallback:true,idleSeconds:120,engineIdleSeconds:180,timeoutSeconds:180,agentWaitSeconds:900,releaseMode:"off",releaseUrl:"http://127.0.0.1:8888",releaseTokenFile:"",releaseModelAllowlist:"",releaseWaitSeconds:90,
  remoteProviders:["opencode","opencode-free","openai","anthropic","google","openrouter","groq","mistral","deepseek","cerebras","github-copilot","xai","zai","minimax","togetherai","fireworks-ai","amazon-bedrock","azure"],autoSend:true,readReply:true,streamReply:true,skipCode:true,bargeIn:true,echoMode:"speaker",micDevice:"default",outputDevice:"default",echoCancellation:true,noiseSuppression:true,autoGainControl:"auto",volume:1,
  silenceMs:750,vadThreshold:0.018,headsetThreshold:0.009,onsetMs:160,preRollMs:300,minSpeechMs:260,minHeadsetMs:200,maxRecordMs:29000,echoGuardMs:550,prefetchSec:12,chunkChars:240,
  allowedLanguages:"fa,en",preferredLanguage:"fa",asrLanguage:"auto",retryLanguage:true,strictLanguage:false,asrPrompt:"",asrMaxTokens:512,asrOptions:"{}",ttsLanguage:"auto",ttsNormalizeNumbers:true,ttsSkipEmoji:true,ttsSpeed:1,ttsSteps:32,ttsGuidance:2,ttsSeed:-1,ttsDenoise:true,ttsPostprocess:true,ttsVoiceRef:"",ttsReferenceText:"",ttsInstruct:"",ttsEnglishInstruct:"",ttsOptions:"{}"
};}
const NUMBERS={residentLocalHeadroomMiB:[0,262144,1],threads:[1,128,1],gpuDevice:[0,31,1],gpuFreeMiB:[0,262144,1],gpuReserveMiB:[0,32768,1],idleSeconds:[0,3600,1],engineIdleSeconds:[0,3600,1],timeoutSeconds:[15,600,1],agentWaitSeconds:[900,7200,1],releaseWaitSeconds:[15,180,1],volume:[0,2,.05],silenceMs:[250,3000,10],vadThreshold:[.001,.2,.001],headsetThreshold:[.001,.2,.001],onsetMs:[60,500,10],preRollMs:[100,1000,10],minSpeechMs:[60,1000,10],minHeadsetMs:[60,1000,10],maxRecordMs:[1000,30000,100],echoGuardMs:[0,2000,10],prefetchSec:[1,30,1],chunkChars:[80,400,10],asrMaxTokens:[1,4096,1],ttsSpeed:[.5,2,.05],ttsSteps:[1,100,1],ttsGuidance:[0,10,.1],ttsSeed:[-1,4294967295,1]};
const ENUMS={localVoiceMode:["parallel","sequential","hybrid","adaptive","resident"],releaseMode:["off","unsloth"],backend:["auto","cpu","cuda"],asrBackend:["inherit","auto","cpu","cuda"],ttsBackend:["inherit","auto","cpu","cuda"],localBackend:["auto","cpu","cuda"],echoMode:["speaker","headphones"],autoGainControl:["auto","on","off"]};
function languages(x){return [...new Set(String(x).toLowerCase().split(/[ ,;]+/).filter(Boolean))];}
function normalizeConfig(input,home,strict=false){
  if(!input||typeof input!=="object"||Array.isArray(input))throw Error("Invalid settings object");
  const d=defaults(home),c={...d};
  for(const [key,val] of Object.entries(input)){
    if(!Object.hasOwn(d,key)){if(strict)throw Error("Unknown setting: "+key);continue;}
    try{
      if(NUMBERS[key]){const [min,max,step]=NUMBERS[key];if(val===""||typeof val==="boolean"||val===null)throw Error("Invalid number");const n=Number(val);if(!Number.isFinite(n)||n<min||n>max||(step===1&&!Number.isInteger(n)))throw Error("Out of range "+min+"–"+max);c[key]=n;}
      else if(ENUMS[key]){if(!ENUMS[key].includes(val))throw Error("Invalid choice");c[key]=val;}
      else if(key==="remoteProviders"){if(!Array.isArray(val)||val.some(v=>typeof v!=="string"||v.length>150))throw Error("Invalid provider list");c[key]=[...new Set(val)];}
      else if(typeof d[key]==="boolean"){if(typeof val!=="boolean")throw Error("Expected boolean");c[key]=val;}
      else {if(typeof val!=="string"||val.length>12000||val.includes("\0"))throw Error("Invalid text");let v=val.trim();
        if(["engine","asr","tts","ttsVoiceRef","releaseTokenFile"].includes(key)&&v.startsWith("~/"))v=home+v.slice(1);
        if(["engine","asr","tts"].includes(key)&&!path.isAbsolute(v))throw Error("Use an absolute path or ~/...");
        if(["ttsVoiceRef","releaseTokenFile"].includes(key)&&v&&!path.isAbsolute(v))throw Error("Use an absolute path");
        if(["asrFamily","ttsFamily"].includes(key)&&!/^[-a-zA-Z0-9_]+$/.test(v))throw Error("Invalid family");
        if(key==="releaseUrl")v=loopbackUrl(v);
        if(key==="allowedLanguages"){const ls=languages(v);if(ls.length>40||ls.some(x=>!/^[a-z]{2,3}(-[a-z]{2})?$/.test(x)))throw Error("Use codes such as fa,en,de");v=ls.join(",");}
        if(["preferredLanguage","asrLanguage","ttsLanguage"].includes(key)&&! /^(auto|[a-z]{2,3}(-[a-z]{2})?)$/.test(v))throw Error("Use auto or a language code");
        if(key.endsWith("Options")){const ob=JSON.parse(v);if(!ob||typeof ob!=="object"||Array.isArray(ob)||Object.keys(ob).some(k=>!/^[-a-zA-Z0-9_]+$/.test(k)||["__proto__","constructor","prototype","language","stream","model","audio","file","voice_ref"].includes(k)))throw Error("Expected a JSON option object with safe keys");v=JSON.stringify(ob);}
        c[key]=v;
      }
    }catch(e){if(strict)throw Error(key+": "+e.message);}
  }
  if(strict&&languages(c.allowedLanguages).length&&c.asrLanguage!=="auto"&&!languages(c.allowedLanguages).includes(c.asrLanguage))throw Error("Forced ASR language must be in the allowed list.");
  return c;
}
const LANGUAGE_ALIASES={persian:"fa",farsi:"fa",english:"en",hindi:"hi",arabic:"ar",german:"de",urdu:"ur",russian:"ru",chinese:"zh",japanese:"ja",korean:"ko",french:"fr",spanish:"es"};
function languageResult(j,c){
  const text=String(j.text||"").trim(),raw=String(j.language?.code??j.language??j.detected_language??"").trim().toLowerCase(),language=LANGUAGE_ALIASES[raw]||raw.replace(/^language:\s*/,"").split(/[-_]/)[0],allowed=languages(c.allowedLanguages);
  if(!allowed.length)return {text,language,review:false};
  const scripts=[[/\p{Script=Devanagari}/u,["hi","mr","ne","sa"]],[/\p{Script=Cyrillic}/u,["ru","uk","bg","mk","sr","kk"]],[/\p{Script=Han}/u,["zh","ja","yue"]],[/\p{Script=Hangul}/u,["ko"]],[/[\p{Script=Hiragana}\p{Script=Katakana}]/u,["ja"]],[/\p{Script=Arabic}/u,["fa","ar","ur","ps","ku","sd","ug"]],[/\p{Script=Thai}/u,["th"]],[/\p{Script=Greek}/u,["el"]],[/\p{Script=Hebrew}/u,["he"]],[/\p{Script=Bengali}/u,["bn"]],[/\p{Script=Tamil}/u,["ta"]]];
  const wrongScript=scripts.some(([rx,codes])=>rx.test(text)&&!codes.some(x=>allowed.includes(x)));
  const detected=language&&language!=="auto"&&language!=="unknown";
  return {text,language,review:Boolean(wrongScript||(detected&&!allowed.includes(language))||(!detected&&c.strictLanguage))};
}
function sequentialMode(c,provider){return c.localVoiceMode==="sequential"&&c.sequentialProviders.split(",").map(x=>x.trim()).includes(provider)&&!c.remoteProviders.includes(provider);}
function hybridMode(c,provider){return c.localVoiceMode==="hybrid"&&c.sequentialProviders.split(",").map(x=>x.trim()).includes(provider)&&!c.remoteProviders.includes(provider);}
// Explicit opt-in; new modes apply to every provider and never unload external models.
function residencyMode(c){return ["adaptive","resident"].includes(c.localVoiceMode)?c.localVoiceMode:"";}
function residentCPU(c,action){return c[action+"Backend"]==="cpu"||(c[action+"Backend"]==="inherit"&&c.backend==="cpu");}
function residentBudget(c,provider,asrBytes,ttsBytes){
  const a=hybridBudget(c,"asr",asrBytes),t=hybridBudget(c,"tts",ttsBytes);
  const localHeadroomMiB=c.remoteProviders.includes(provider)?0:c.residentLocalHeadroomMiB;
  return {asrMiB:a.modelMiB+a.overheadMiB,ttsMiB:t.modelMiB+t.overheadMiB,reserveMiB:c.gpuReserveMiB,localHeadroomMiB,requiredMiB:a.modelMiB+a.overheadMiB+t.modelMiB+t.overheadMiB+c.gpuReserveMiB+localHeadroomMiB};
}
function residentDecision(c,provider,freeMiB,asrBytes,ttsBytes){
  const budget=residentBudget(c,provider,asrBytes,ttsBytes);
  const available=Number.isFinite(freeMiB)&&freeMiB>0,forced=residentCPU(c,"asr")||residentCPU(c,"tts");
  const fits=!forced&&available&&freeMiB>=budget.requiredMiB;
  return {...budget,freeMiB:available?freeMiB:0,plan:fits?"resident":"hybrid",reason:forced?"Explicit CPU audio selection":!available?"GPU telemetry unavailable":fits?"Combined estimate met":"Combined estimate exceeds free VRAM"};
}
// Do not retry malformed inputs, authorization failures or arbitrary HTTP errors as memory errors.
function residentResourceError(e){return /insufficient_memory|out of (?:device )?memory|insufficient (?:free )?(?:gpu |device )?(?:vram|memory)|CUDA_ERROR_OUT_OF_MEMORY|memory allocation|failed to allocate|CUDA allocation failed|GPU memory|memory headroom|memory guard|not enough (?:free )?(?:memory|vram)|audio engine (?:stopped|startup timeout)|fetch failed/i.test(String(e?.message??e));}
function sessionRuntimeConfig(c,provider){return sequentialMode(c,provider)?{...c,asrBackend:"cuda",ttsBackend:"cuda",cpuFallback:false,streamReply:false}:c;}
// Estimate, not a reservation: the GGUF weights, runtime scratch and configured safety reserve.
// Per-action instead of the legacy global GPU-start threshold; unknown families are conservative.
function hybridBudget(c,action,bytes=fs.statSync(c[action]).size){
  if(!["asr","tts"].includes(action)||!Number.isFinite(bytes)||bytes<=0)throw Error("Invalid audio model size");
  const modelMiB=Math.ceil(bytes/1048576),family=c[action+"Family"];
  const overheadMiB=action==="asr"&&family==="qwen3_asr"?Math.max(512,Math.ceil(modelMiB*.35)):action==="tts"&&family==="omnivoice"?Math.max(256,Math.ceil(modelMiB*.15)):Math.max(1024,Math.ceil(modelMiB*.4));
  return {modelMiB,overheadMiB,reserveMiB:c.gpuReserveMiB,requiredMiB:modelMiB+overheadMiB+c.gpuReserveMiB};
}
function hybridDecision(c,action,freeMiB,bytes){
  const budget=hybridBudget(c,action,bytes),available=Number.isFinite(freeMiB)&&freeMiB>0;
  const enough=available&&freeMiB>=budget.requiredMiB;
  return {...budget,freeMiB:available?freeMiB:0,backend:enough?"cuda":"cpu",reason:enough?"VRAM estimate met":available?"Insufficient free VRAM":"GPU telemetry unavailable"};
}
function hybridCanRetry(e){const msg=String(e?.message??e);return !/unsupported .*instruct|invalid (?:recording|tts text|argument)|unsupported ASR response|expected WAV/i.test(msg)&&(!/HTTP 4\d\d/.test(msg)||/out of memory|insufficient (?:free )?(?:gpu |device )?(?:vram|memory)|CUDA_ERROR_OUT_OF_MEMORY|memory allocation|failed to allocate/i.test(msg));}

async function syncSelectedModel(client,sessionID,selected,signal){
  if(typeof client?.session?.switchModel!=="function")throw Error("OpenCode model switch API unavailable; no voice prompt sent.");
  if(typeof selected?.providerID!=="string"||!selected.providerID||typeof selected?.modelID!=="string"||!selected.modelID)throw Error("No selected model.");
  const ref={providerID:selected.providerID,id:selected.modelID};
  if(typeof selected.variant==="string"&&selected.variant)ref.variant=selected.variant;
  else if(typeof selected.variantID==="string"&&selected.variantID)ref.variant=selected.variantID;
  else if(typeof selected.variant?.id==="string"&&selected.variant.id)ref.variant=selected.variant.id;
  const result=await client.session.switchModel({sessionID,model:ref},{signal});
  if(result?.error)throw Error("OpenCode refused the model switch; no voice prompt sent.");
}
function backendPolicy(c,provider,action){
  let policy=c[action+"Backend"];
  if(policy==="inherit")policy=c.backend==="auto"&&!c.remoteProviders.includes(provider)?c.localBackend:c.backend;
  return policy;
}
function chooseBackend(c,provider,action,freeMiB,existing="",fallback=false){
  if(fallback)return "cpu";
  const policy=backendPolicy(c,provider,action);
  if(policy==="cpu")return "cpu";
  if(existing==="cuda"||(freeMiB>0&&freeMiB>=c.gpuFreeMiB))return "cuda";
  if(policy==="cuda"&&!c.cpuFallback)throw Error("Insufficient or unknown free VRAM; GPU mode refused.");
  return "cpu";
}
function loopbackUrl(value){
  const u=new URL(value);if(!["127.0.0.1","localhost","[::1]"].includes(u.hostname)||!["http:","https:"].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=="/")throw Error("Use a loopback HTTP(S) base URL without path or credentials");
  return u.origin;
}
function activeCount(v){
  if(Array.isArray(v))return v.length;
  if(Number.isInteger(v)&&v>=0)return v;
  if(v&&typeof v==="object")for(const k of ["active_generations","active_count","active","count","total","generations","data"])if(Object.hasOwn(v,k))return activeCount(v[k]);
  throw Error("Unknown active-generations response; release refused.");
}
function loadedIDs(v){
  const rows=Array.isArray(v)?v: v&&["data","models","loaded_models"].map(k=>v[k]).find(Array.isArray);
  if(!rows)throw Error("Unknown loaded-model response; release refused.");
  return [...new Set(rows.filter(r=>r?.loaded!==false).map(r=>{const id=r?.id||r?.model_path;if(typeof id!=="string"||!id)throw Error("Model identifier missing; release refused.");return id;}))];
}
async function releaseIdleModels({api,allowed,alive,free,minimum,waitSeconds,forceAll=false,delay=sleep,now=Date.now}){
  if(!alive())throw Error("Stopped");
  if(activeCount(await api("/api/inference/active-generations"))!==0)throw Error("Unsloth is generating; no unload attempted.");
  const ids=loadedIDs(await api("/api/inference/loaded-models")).filter(id=>!allowed.length||allowed.includes(id));
  if(!ids.length)return "No allowed idle local models found.";
  const released=[];
  for(const id of ids){
    if(!alive())throw Error("Stopped");
    if(!forceAll&&free()>=minimum)break;
    if(activeCount(await api("/api/inference/active-generations"))!==0)throw Error("Unsloth became active; remaining unloads skipped.");
    if(!alive())throw Error("Stopped");
    // The backend must enforce force_cancel_active=false atomically; do not terminate processes.
    await api("/v1/unload",{model_path:id,force_cancel_active:false});
    released.push(id);
    const until=now()+waitSeconds*1000;
    while(alive()&&now()<until){if(!loadedIDs(await api("/api/inference/loaded-models")).includes(id))break;await delay(1000);}
    if(!alive())throw Error("Stopped");
    if(loadedIDs(await api("/api/inference/loaded-models")).includes(id))throw Error("Unsloth did not confirm unload; no further unload attempted.");
    // NVIDIA accounting may lag behind the unload response.
    const gpuUntil=now()+Math.min(15,waitSeconds)*1000;
    while(alive()&&now()<gpuUntil&&free()<minimum)await delay(1000);
  }
  if(!alive())throw Error("Stopped");
  return "Unloaded "+released.length+" idle local model(s); GPU free "+free()+" MiB.";
}
function activeSession(response,id){
  if(response?.error)return null;
  let v=response?.data??response;
  if(v?.sessions&&typeof v.sessions==="object")v=v.sessions;
  if(Array.isArray(v))return v.some(x=>x===id||x?.id===id||x?.sessionID===id);
  if(!v||typeof v!=="object")return null;
  if(Object.hasOwn(v,id))return Boolean(v[id]);
  // The documented V2 active response is a record keyed by session ID.
  if(Object.keys(v).every(k=>/^ses[_-]/.test(k)))return false;
  return null;
}
async function boundedCall(fn,ms){
  const ctl=new AbortController();let timer;
  try{return await Promise.race([Promise.resolve().then(()=>fn(ctl.signal)),new Promise((_,reject)=>{timer=setTimeout(()=>{ctl.abort();reject(Error("Request timed out"));},ms);})]);}
  finally{clearTimeout(timer);}
}
async function waitForAgent({client,sessionID,waitGroup,wait,alive,terminal,known,list,seconds,promptUncertain=false,delay=sleep,now=Date.now}){
  const deadline=now()+seconds*1000,started=now();let sawActive=false,waitOK=false,idlePolls=0;
  while(alive()&&now()<deadline){
    const done=terminal();if(done)return done;
    let active=null;
    if(typeof client.session?.active==="function"){
      try{active=activeSession(await boundedCall(signal=>client.session.active({}, {signal}),Math.min(10000,Math.max(1,deadline-now()))),sessionID);}catch{}
      if(active===true){sawActive=true;idlePolls=0;}else if(active===false)idlePolls++;else idlePolls=0;
      if(active===false&&sawActive&&idlePolls>=2)return "succeeded";
      if(active===false&&!sawActive&&idlePolls>=2&&now()-started>3000){
        try{const messages=await boundedCall(()=>list(),Math.min(10000,Math.max(1,deadline-now())));if(messages.some(m=>!known.has(messageId(m))&&assistantText(m)))return "succeeded";}catch{}
      }
    }
    if(!alive())return null;
    if(terminal())return terminal();
    // Legacy wait fallback for hosts without usable active polling. Bound every attempt.
    if(active===null&&typeof wait==="function"){
      try{const r=await boundedCall(signal=>wait.call(waitGroup,{sessionID},{signal}),Math.min(15000,Math.max(1,deadline-now())));if(!r?.error)waitOK=true;}catch{}
      if(waitOK){try{if((await boundedCall(()=>list(),Math.min(10000,Math.max(1,deadline-now())))).some(m=>!known.has(messageId(m))&&assistantText(m)))return "succeeded";}catch{}}
    }
    await delay(Math.min(2000,Math.max(0,deadline-now())));
  }
  if(!alive())return null;
  throw Error("Agent response deadline reached ("+seconds+" seconds). The agent was not cancelled; inspect the session.");
}
const FA_SMALL=["صفر","یک","دو","سه","چهار","پنج","شش","هفت","هشت","نه","ده","یازده","دوازده","سیزده","چهارده","پانزده","شانزده","هفده","هجده","نوزده"];
const FA_TENS=["","","بیست","سی","چهل","پنجاه","شصت","هفتاد","هشتاد","نود"];
const FA_HUNDREDS=["","صد","دویست","سیصد","چهارصد","پانصد","ششصد","هفتصد","هشتصد","نهصد"];
const FA_GROUPS=["","هزار","میلیون","میلیارد","تریلیون","کوادریلیون","کوینتیلیون"];
function faDigits(s){return [...s].map(x=>FA_SMALL[Number(x)]).join(" ");}
function faInteger(s){
  if(/^0\d/.test(s)||s.length>21)return faDigits(s);
  if(/^0+$/.test(s))return "صفر";
  const parts=[];
  for(let i=s.length,group=0;i>0;i-=3,group++){
    const n=Number(s.slice(Math.max(0,i-3),i));if(!n)continue;
    const words=[];if(n>=100)words.push(FA_HUNDREDS[Math.floor(n/100)]);
    const rem=n%100;if(rem>0){if(rem<20)words.push(FA_SMALL[rem]);else{words.push(FA_TENS[Math.floor(rem/10)]);if(rem%10)words.push(FA_SMALL[rem%10]);}}
    parts.unshift(group===1&&n===1?"هزار":words.join(" و ")+(group?" "+FA_GROUPS[group]:""));
  }
  return parts.join(" و ");
}
const EN_SMALL=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen"];
const EN_TENS=["","","twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
const EN_GROUPS=["","thousand","million","billion","trillion","quadrillion","quintillion"];
function enDigits(s){return [...s].map(x=>EN_SMALL[Number(x)]).join(" ");}
function enInteger(s){
  if(/^0\d/.test(s)||s.length>21)return enDigits(s);
  if(/^0+$/.test(s))return "zero";
  const parts=[];
  for(let i=s.length,group=0;i>0;i-=3,group++){
    const n=Number(s.slice(Math.max(0,i-3),i));if(!n)continue;
    const words=[];if(n>=100)words.push(EN_SMALL[Math.floor(n/100)]+" hundred");
    const rem=n%100;if(rem)words.push(rem<20?EN_SMALL[rem]:EN_TENS[Math.floor(rem/10)]+(rem%10?"-"+EN_SMALL[rem%10]:""));
    parts.unshift(words.join(" ")+(group?" "+EN_GROUPS[group]:""));
  }
  return parts.join(" ");
}
function enOrdinal(s){
  const words=enInteger(s);
  return words.replace(/[a-z]+$/u,w=>({one:"first",two:"second",three:"third",five:"fifth",eight:"eighth",nine:"ninth",twelve:"twelfth"}[w]||(/y$/.test(w)?w.slice(0,-1)+"ieth":w+"th")));
}
function stripEmoji(text){
  return text.replace(/[0-9#*]\uFE0F?\u20E3/gu," ")
    .replace(/\p{Regional_Indicator}+/gu," ")
    .replace(/\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})*(?:\u200D\p{Extended_Pictographic}(?:[\uFE0E\uFE0F]|\p{Emoji_Modifier})*)*/gu," ")
    .replace(/[\p{Emoji_Presentation}\p{Emoji_Modifier}\uFE0E\uFE0F\u200D\u20E3\u{E0020}-\u{E007F}\uD800-\uDFFF✓✗✘★☆•]/gu," ")
    .replace(/[ \t]+/g," ").trim();
}
function cleanVoice(text,c){return c.ttsSkipEmoji===false?String(text).trim():stripEmoji(String(text));}
function speakable(text){return /[\p{L}\p{N}]/u.test(text);}
function scriptLanguage(text){
  let fa=0,en=0,other=0;
  for(const ch of text){
    if(!/\p{L}/u.test(ch))continue;
    if(/\p{Script=Arabic}/u.test(ch))fa++;
    else if(/\p{Script=Latin}/u.test(ch))en++;
    else other++;
  }
  // Do not identify a predominantly different script as English/Persian.
  if(other>fa+en)return "";
  if(!fa&&!en)return "";
  if(fa&&en){
    const words=text.match(/[\p{Script=Latin}]+(?:[._-][\p{Script=Latin}]+)*/gu)||[];
    if(words.length&&words.every(w=>/^[A-Z]/.test(w)||/[._-]/.test(w)))return "fa";
    const faWords=(text.match(/\p{Script=Arabic}+/gu)||[]).filter(w=>/\p{L}/u.test(w)).length;
    if(faWords>=words.length)return "fa";
  }
  return fa>=en?"fa":"en";
}
function voiceLanguage(text,c,fallback=""){
  const fixed=c.ttsLanguage;
  if(fixed&&fixed!=="auto")return fixed;
  const detected=scriptLanguage(text),allowed=languages(c.allowedLanguages||"fa,en").map(x=>x.split("-")[0]);
  const hasLetters=/\p{L}/u.test(text);
  if(detected&&(!allowed.length||allowed.includes(detected)))return detected;
  // A number-only chunk inherits the previous spoken language, then the user's preferred language.
  if(!hasLetters){
    for(const lang of [fallback,c.preferredLanguage,allowed[0]])if(["fa","en"].includes(lang)&&(!allowed.length||allowed.includes(lang)))return lang;
  }
  return "auto";
}
function splitMixedClause(text,c){
  if(c.ttsLanguage!=="auto")return [text];
  const runs=[];
  for(const match of text.matchAll(/[\p{L}\p{M}]+/gu)){
    const lang=scriptLanguage(match[0]);if(!lang)continue;
    const prev=runs[runs.length-1];
    if(prev?.lang===lang)prev.words++;
    else runs.push({lang,words:1,index:match.index});
  }
  // Split clear bilingual clauses; keep embedded single product names/acronyms together.
  if(runs.length===2){
    const a=text.slice(0,runs[1].index).trim(),b=text.slice(runs[1].index).trim();
    if(runs.every(r=>r.words>=2)||(/[0-9۰-۹٠-٩]/.test(a)&&/[0-9۰-۹٠-٩]/.test(b)))return [a,b];
  }
  return [text];
}
function speechPlan(text,c,fallback=""){
  const cleaned=cleanVoice(text,c);
  if(!speakable(cleaned))return [];
  const out=[];let previous=fallback;
  // Sentence/clause boundaries only: do not switch voice language at every technical word.
  // Never split decimal/version/grouped numbers on their punctuation.
  const parts=cleaned.split(/(?<=[.!?؟؛;،,])(?=\s|$)|\n+/u);
  for(const raw of parts.flatMap(part=>splitMixedClause(part,c))){
    const value=raw.trim();if(!speakable(value))continue;
    const lang=voiceLanguage(value,c,previous);
    if(lang!=="auto")previous=lang;
    const last=out[out.length-1];
    if(last&&last.language===lang&&last.text.length+value.length+1<=Math.min(c.chunkChars||240,400))last.text+=" "+value;
    else out.push({text:value,language:lang});
  }
  return out;
}
function normalizeSpokenNumbers(text,language){
  if(!["fa","en"].includes(language))return text;
  const fa=language==="fa",integer=fa?faInteger:enInteger,digits=fa?faDigits:enDigits;
  const words=fa?{range:" تا ",plus:"مثبت ",minus:"منفی ",point:" نقطه ",decimal:" ممیز ",slash:" اسلش ",colon:" دو نقطه ",percent:" درصد",comma:"، "}:{range:" to ",plus:"plus ",minus:"minus ",point:" dot ",decimal:" point ",slash:" slash ",colon:" colon ",percent:" percent",comma:", "};
  let ascii=text.replace(/[۰-۹٠-٩]/g,x=>String(x.charCodeAt(0)-(x.charCodeAt(0)>=0x6f0?0x6f0:0x660))).replace(/(?<=\d)[–—-](?=\d)/g,words.range).replace(/(?<![\p{L}\d.])([.٫])(?=\d)/gu,"0$1");
  if(!fa)ascii=ascii.replace(/(?<![\p{L}\d])(\d+)(st|nd|rd|th)\b/gi,(_,n)=>enOrdinal(n));
  const readPart=part=>{
    const pieces=part.split(".");
    return pieces.length>2?pieces.map(integer).join(words.point):pieces.length===2?integer(pieces[0])+words.decimal+digits(pieces[1]):integer(part);
  };
  return ascii.replace(/(?<!\d)([+\-−]?)([$€£]?)(\d+(?:(?:[.,٫٬/:])\d+)*)(\s*[%٪])?/g,(all,sign,currency,num,pct,offset,whole)=>{
    const prefix=sign==="+"?words.plus:sign?(offset>0&&/\d/.test(whole[offset-1])?words.range:words.minus):"";
    const x=num.replace(/٬/g,",").replace(/٫/g,".");
    let spoken=x.split(":").map(col=>col.split("/").map(part=>{
      if(/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(part))part=part.replace(/,/g,"");
      return part.split(",").map(readPart).join(words.comma);
    }).join(words.slash)).join(words.colon);
    if(currency)spoken+=" "+(fa?{"$":"دلار","€":"یورو","£":"پوند"}[currency]:(Number(x.replace(/,/g,""))===1?{"$":"dollar","€":"euro","£":"pound"}[currency]:{"$":"dollars","€":"euros","£":"pounds"}[currency]));
    const left=offset>0&&/\p{L}/u.test(whole[offset-1])?" ":"",right=/\p{L}/u.test(whole[offset+all.length]||"")?" ":"";
    return left+prefix+spoken+(pct?words.percent:"")+right;
  });
}
function normalizePersianNumbers(text,c){
  if(!c.ttsNormalizeNumbers||voiceLanguage(text,c)!=="fa")return text;
  return normalizeSpokenNumbers(text,"fa");
}
function speechRequest(input,c,fallback=""){
  input=cleanVoice(input,c);
  const language=voiceLanguage(input,c,fallback);
  if(c.ttsNormalizeNumbers)input=normalizeSpokenNumbers(input,language);
  const req={model:"tts",input,response_format:"wav"},opts=JSON.parse(c.ttsOptions);
  if(c.ttsFamily==="omnivoice"){Object.assign(opts,{num_inference_steps:c.ttsSteps,guidance_scale:c.ttsGuidance,speed:c.ttsSpeed,denoise:c.ttsDenoise,postprocess_output:c.ttsPostprocess});if(c.ttsSeed>=0)opts.seed=c.ttsSeed;}
  if(language!=="auto")req.language=language;
  if(c.ttsVoiceRef)req.voice_ref=c.ttsVoiceRef;if(c.ttsReferenceText)req.reference_text=c.ttsReferenceText;const instruction=language==="en"?c.ttsEnglishInstruct:c.ttsInstruct;if(instruction)req.instruct=instruction;
  if(Object.keys(opts).length)req.options=opts;return req;
}

function main(ctx){
  const home=os.homedir(), configDir=path.join(process.env.XDG_CONFIG_HOME||path.join(home,".config"),"opencode-livevoice"), file=path.join(configDir,"settings.json");
  let child=null, url="", owner=null, actual="", settings, log="", generation=0, busy=false, idle=null,lastSeen=0, metrics={}, comparison={}, releaseStatus="not requested",lastProvider="",lastHybrid=false,lastResidency="",hybridStopping=null;
  const lease=setInterval(()=>{if(owner&&Date.now()-lastSeen>(busy?Math.max(30000,(settings?.c.timeoutSeconds||180)*1000+10000):30000)){owner=null;settings=null;void stopEngine().catch(e=>{log=String(e.message);});}},5000);lease.unref?.();
  function read(){let c=defaults(home);if(fs.existsSync(file))c=normalizeConfig(JSON.parse(fs.readFileSync(file,"utf8")),home);return c;}
  function save(patch,reset=false){const normalized=normalizeConfig({... (reset?defaults(home):read()),...patch},home,true);fs.mkdirSync(configDir,{recursive:true,mode:0o700});const tmp=file+"."+process.pid+".tmp";fs.writeFileSync(tmp,JSON.stringify(normalized,null,2),{mode:0o600});fs.renameSync(tmp,file);return normalized;}
  function env(c){let paths=c.libraryPaths.split(/[:\n]/).map(x=>x.trim().replace(/^~\//,home+"/")).filter(Boolean);const lib=path.join(home,".unsloth/studio/unsloth_studio/lib");try{for(const py of fs.readdirSync(lib).filter(x=>x.startsWith("python"))){const site=path.join(lib,py,"site-packages");try{for(const item of fs.readdirSync(path.join(site,"nvidia"))){const p=path.join(site,"nvidia",item,"lib");if(fs.existsSync(p))paths.push(p);}}catch{}const t=path.join(site,"torch/lib");if(fs.existsSync(t))paths.push(t);}}catch{}return {...process.env,LD_LIBRARY_PATH:[...new Set([...paths,process.env.LD_LIBRARY_PATH].filter(Boolean))].join(":"),HF_HUB_OFFLINE:"1",TRANSFORMERS_OFFLINE:"1"};}
  function free(c){try{const n=Number(cp.execFileSync("nvidia-smi",["--id="+c.gpuDevice,"--query-gpu=memory.free","--format=csv,noheader,nounits"],{encoding:"utf8",timeout:2000}).trim());return Number.isFinite(n)?n:0;}catch{return 0;}}
  function validate(c){if(!fs.statSync(c.engine).isFile())throw Error("Audio engine not found");fs.accessSync(c.engine,fs.constants.X_OK);for(const model of [c.asr,c.tts]){const fd=fs.openSync(model,"r");try{const h=Buffer.alloc(4);fs.readSync(fd,h,0,4,0);if(h.toString()!=="GGUF")throw Error("Invalid GGUF: "+model);}finally{fs.closeSync(fd);}}if(c.ttsVoiceRef&&!fs.statSync(c.ttsVoiceRef).isFile())throw Error("Voice reference not found");}
  async function diagnostics(c){let files="OK",version="unknown";try{validate(c);}catch(e){files=e.message;}try{version=cp.execFileSync(c.engine,["--version"],{env:env(c),encoding:"utf8",timeout:4000}).trim().slice(0,800);}catch(e){version=String(e.message).slice(0,400);}return {version,files,gpuFreeMiB:free(c),ramFreeMiB:Math.round(os.freemem()/1048576),active:!!owner,mode:settings?.residency||(!settings&&lastResidency?lastResidency:"")||(settings?.hybrid||(!settings&&lastHybrid)?"hybrid":settings?.sequential?"sequential":"parallel"),residency:settings?.residentPlan||metrics.residency?.plan||"",stage:settings?.stage||"stopped",backend:actual||"stopped",provider:settings?.provider||lastProvider,releaseStatus,busy,metrics,comparison,configFile:file};}
  async function stopEngine(){generation++;clearTimeout(idle);const p=child;child=null;url="";actual="";if(!p)return;if(p.exitCode===null&&p.signalCode===null){p.kill("SIGTERM");await Promise.race([new Promise(r=>p.once("exit",r)),sleep(1300)]);if(p.exitCode===null&&p.signalCode===null){p.kill("SIGKILL");await Promise.race([new Promise(r=>p.once("exit",r)),sleep(1000)]);}}if(p.exitCode===null&&p.signalCode===null){child=p;throw Error("Audio engine did not exit; GPU handoff refused.");}}
  // Idle shutdown and a just-arriving Hybrid inference may overlap. Await our own child exit.
  async function stopHybridEngine(){
    if(hybridStopping)return hybridStopping;
    const pending=stopEngine();hybridStopping=pending;
    try{await pending;}finally{if(hybridStopping===pending)hybridStopping=null;}
  }
  function touch(){clearTimeout(idle);const seconds=settings?.residency&&settings?.residentPlan==="resident"&&settings.c.residentKeepWarm?0:settings?.c.engineIdleSeconds;if(seconds>0){idle=setTimeout(()=>{if(!busy)void (settings?.hybrid?stopHybridEngine():stopEngine()).catch(e=>{log=String(e.message);});else touch();},seconds*1000);idle.unref?.();}}
  async function startEngine(backend,c,onlyAction="",resident=false){const gen=generation;validate(c);const port=await new Promise((resolve,reject)=>{const s=net.createServer();s.on("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});});if(gen!==generation)throw Error("Stopped");
    const dir=fs.mkdtempSync(path.join(os.tmpdir(),"opencode-livevoice-"));const cfg=path.join(dir,"engine.json");
    fs.writeFileSync(cfg,JSON.stringify({host:"127.0.0.1",port,backend,device:backend==="cuda"?c.gpuDevice:0,threads:c.threads,lazy_load:true,max_loaded_models:resident?2:1,min_free_memory_mb:backend==="cuda"?c.gpuReserveMiB:0,idle_unload_ms:resident&&c.residentKeepWarm?0:c.idleSeconds*1000,models:[{id:"asr",family:c.asrFamily,path:c.asr,task:"asr",mode:"offline"},{id:"tts",family:c.ttsFamily,path:c.tts,task:"tts",mode:"offline"}].filter(m=>!onlyAction||m.id===onlyAction)}),{mode:0o600});
    log="";const proc=cp.spawn(c.engine,["--config",cfg,"--no-ui"],{cwd:path.dirname(c.engine),env:env(c),stdio:["ignore","pipe","pipe"]});child=proc;let err;proc.on("error",e=>{err=e;});for(const s of [proc.stdout,proc.stderr])s.on("data",b=>{log=(log+b.toString()).slice(-12000);});proc.once("close",()=>{try{fs.rmSync(dir,{recursive:true,force:true});}catch{}if(child===proc){child=null;url="";actual="";}});
    const endpoint="http://127.0.0.1:"+port;for(let i=0;i<100;i++){if(gen!==generation||child!==proc||err)throw Error("Audio engine stopped: "+(err?.message??log.slice(-1200)));try{const r=await fetch(endpoint+"/health",{signal:AbortSignal.timeout(700)});if(r.ok){url=endpoint;actual=backend;touch();return;}}catch{}await sleep(250);}throw Error("Audio engine startup timeout: "+log.slice(-1200));}
  async function maybeRelease(st){
    if(st.hybrid)return; // Hybrid must never invoke the external release API.
    const c=st.c,seq=st.sequential,started=Date.now();
    if(seq&&c.releaseMode!=="unsloth")throw Error("Sequential GPU requires Unsloth release enabled and a valid credential.");
    if(c.releaseMode!=="unsloth"||(!seq&&!c.remoteProviders.includes(st.provider))||["asr","tts"].every(a=>backendPolicy(c,st.provider,a)==="cpu"))return;
    if(!seq&&free(c)>=c.gpuFreeMiB){releaseStatus="GPU already has sufficient free memory.";return;}
    if(free(c)<=0){releaseStatus="GPU telemetry unavailable; no external model unloaded.";if(seq)throw Error(releaseStatus);return;}
    try{
      const base=loopbackUrl(c.releaseUrl);
      let token=process.env.LIVEVOICE_UNSLOTH_TOKEN||"";
      if(c.releaseTokenFile){
        const f=fs.statSync(c.releaseTokenFile);if(!f.isFile()||f.size>1024*1024)throw Error("Invalid credential file.");
        const raw=fs.readFileSync(c.releaseTokenFile,"utf8").trim();
        if(raw.startsWith("{")){let j;try{j=JSON.parse(raw);}catch{throw Error("Invalid JSON credential file.");}if(j.unsloth_url&&loopbackUrl(j.unsloth_url)!==base)throw Error("Credential URL does not match configured release URL.");token=j.unsloth_api_key||"";}else token=raw;
      }
      if(typeof token!=="string"||token.length>8192||/[\r\n]/.test(token))throw Error("Invalid credential.");
      const api=async(endpoint,body)=>{
        const headers={Accept:"application/json"};if(token)headers.Authorization="Bearer "+token;if(body)headers["Content-Type"]="application/json";
        const r=await fetch(base+endpoint,{method:body?"POST":"GET",headers,redirect:"error",...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(body?120000:10000)});
        if(!r.ok)throw Error("Unsloth "+endpoint+" HTTP "+r.status+"; release halted.");
        const raw=await r.text();try{return raw?JSON.parse(raw):{};}catch{throw Error("Unsloth returned invalid JSON.");}
      };
      // Verify backend advertises the safety flag before permitting an unload.
      const schema=await api("/openapi.json");
      if(!schema?.paths?.["/v1/unload"]?.post||!schema?.paths?.["/api/inference/active-generations"]?.get||!Object.values(schema?.components?.schemas||{}).some(x=>x?.properties?.force_cancel_active&&x?.properties?.model_path))throw Error("Unsloth unload safety contract not recognized.");
      const allowed=c.releaseModelAllowlist.split(",").map(x=>x.trim()).filter(Boolean);
      if(seq&&!allowed.length){if(!st.modelID)throw Error("Set the exact local model allowlist.");allowed.push(st.modelID);}
      if(seq){
        const deadline=Date.now()+c.releaseWaitSeconds*1000;
        while(activeCount(await api("/api/inference/active-generations"))!==0){
          if(settings!==st||!owner)throw Error("Stopped");
          if(Date.now()>=deadline)throw Error("Local engine still generating; GPU handoff refused.");
          await sleep(500);
        }
      }
      releaseStatus=await releaseIdleModels({api,allowed,alive:()=>settings===st&&!!owner,free:()=>free(c),minimum:c.gpuFreeMiB,waitSeconds:c.releaseWaitSeconds,forceAll:seq});
      if(seq&&free(c)<c.gpuFreeMiB)throw Error("Insufficient free VRAM after safe release. Check allowlist and other apps.");
    }catch(e){releaseStatus="GPU release skipped or incomplete: "+String(e.message).slice(0,350);if(seq)throw e;}
    finally{metrics.release={ms:Date.now()-started,status:releaseStatus};}
  }
  async function ensureHybridEngine(action,st){
    const saved=st.c,c=st.residency?{...saved,gpuReserveMiB:saved.gpuReserveMiB+(saved.remoteProviders.includes(st.provider)?0:saved.residentLocalHeadroomMiB)}:saved;
    if(hybridStopping)await hybridStopping;
    if(settings!==st||!owner)throw Error("Stopped");
    if(child&&url&&actual&&st.hybridAction===action)return;
    const started=Date.now(),hadCuda=actual==="cuda";
    // Never count VRAM held by our previous voice process as external usage.
    await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
    st.stage=action;st.hybridAction=action;
    let decision=hybridDecision(c,action,free(c));
    if(st.residency&&residentCPU(c,action))decision={...decision,backend:"cpu",reason:"Explicit CPU audio selection"};
    // Driver accounting may lag behind a real CUDA child exit. Give it a short bounded grace period.
    if(hadCuda&&decision.backend==="cpu"&&!(st.residency&&residentCPU(c,action)))for(let i=0;i<3&&decision.backend==="cpu";i++){await sleep(200);if(settings!==st||!owner)throw Error("Stopped");decision=hybridDecision(c,action,free(c));}
    metrics.hybrid??={};metrics.hybrid[action]={...decision,ms:0};
    if(decision.backend==="cpu"&&!c.cpuFallback&&!(st.residency&&residentCPU(c,action)))throw Error("Hybrid "+action.toUpperCase()+": "+decision.reason+" ("+decision.freeMiB+" / "+decision.requiredMiB+" MiB). Enable CPU fallback or free VRAM.");
    try{await startEngine(decision.backend,c,action);}
    catch(e){
      if(settings!==st||!owner||decision.backend!=="cuda"||!c.cpuFallback)throw e;
      await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
      metrics.hybrid[action]={...decision,backend:"cpu",reason:"CUDA startup failed; per-action CPU fallback"};
      await startEngine("cpu",c,action);
    }finally{metrics.hybrid[action].ms=Date.now()-started;}
  }
  async function downgradeResident(st,reason){
    await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
    st.residentPlan="hybrid";st.hybridAction=null;
    metrics.residency={...metrics.residency,plan:"hybrid",reason,downgraded:true};
  }
  async function ensureResidentEngine(action,st){
    const c=st.c;
    if(hybridStopping)await hybridStopping;
    if(settings!==st||!owner)throw Error("Stopped");
    if(st.residentPlan==="hybrid")return ensureHybridEngine(action,st);
    if(child&&url&&actual==="cuda"&&st.residentPlan==="resident"){
      if(!c.residentKeepWarm&&c.idleSeconds>0&&Date.now()-(st.residentActivity||0)>=c.idleSeconds*1000)st.residentUsed.clear();
      // Guard the next lazy load without counting already resident weights twice.
      const plan=residentBudget(c,st.provider),f=free(c);
      const need=plan.reserveMiB+plan.localHeadroomMiB+(st.residentUsed.has(action)?0:plan[action+"MiB"]);
      if(f>0&&f>=need)return;
      if(st.residency==="resident")throw Error("Full Resident: insufficient or unknown GPU headroom for "+action);
      await downgradeResident(st,"Headroom changed before "+action);
      return ensureHybridEngine(action,st);
    }
    // At first use or after idle process exit, budget both lazy-loaded models again.
    await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
    const plan=residentDecision(c,st.provider,free(c));
    metrics.residency={...plan,requested:st.residency};
    if(plan.plan!=="resident"){
      if(st.residency==="resident")throw Error("Full Resident refused: "+plan.reason+" ("+plan.freeMiB+" / "+plan.requiredMiB+" MiB). Select Adaptive or adjust headroom.");
      st.residentPlan="hybrid";
      return ensureHybridEngine(action,st);
    }
    st.residentPlan="resident";st.residentUsed=new Set();st.residentActivity=Date.now();st.stage="shared";
    // The local headroom is also reserved by the engine before each lazy load.
    try{await startEngine("cuda",{...c,gpuReserveMiB:c.gpuReserveMiB+plan.localHeadroomMiB},"",true);}
    catch(e){
      if(settings!==st||!owner)throw e;
      if(st.residency!=="adaptive"||!residentResourceError(e)){await stopHybridEngine();throw e;}
      await downgradeResident(st,"Resident startup failed: "+String(e.message).slice(0,160));
      return ensureHybridEngine(action,st);
    }
  }
  async function ensureEngine(action,st){if(settings!==st||!owner)throw Error("Stopped");const c=st.c;
    if(st.residency)return ensureResidentEngine(action,st);
    if(st.hybrid)return ensureHybridEngine(action,st);
    if(st.sequential){if(st.stage!=="voice")throw Error("GPU reserved for agent; voice inference blocked.");if(!child||!url)await maybeRelease(st);if(settings!==st||!owner)throw Error("Stopped");}
    const desired=chooseBackend(c,st.provider,action,actual==="cuda"?0:free(c),actual,st.fallback);if(child&&url&&actual===desired)return;await stopEngine();if(settings!==st||!owner)throw Error("Stopped");try{await startEngine(desired,c);}catch(e){if(settings!==st||!owner||desired!=="cuda"||!c.cpuFallback)throw e;await stopEngine();if(settings!==st||!owner)throw Error("Stopped");st.fallback=true;await startEngine("cpu",c);}}
  async function infer(action,input,fallback=""){const st=settings,c=st.c,t0=Date.now();if(action==="tts"){if(typeof input!=="string"||input.length>500)throw Error("Invalid TTS text");input=cleanVoice(input,c);if(!speakable(input))return "";}await ensureEngine(action,st);const request=async(endpoint,options)=>fetch(url+endpoint,{method:"POST",signal:AbortSignal.timeout(c.timeoutSeconds*1000),...options});
    const doReq=async()=>{
      if(action==="asr"){
        const bytes=Buffer.from(input,"base64");if(bytes.length>1100000||bytes.length<44||bytes.subarray(0,4).toString()!=="RIFF")throw Error("Invalid recording");
        const dir=fs.mkdtempSync(path.join(os.tmpdir(),"livevoice-asr-")),wav=path.join(dir,"input.wav");fs.writeFileSync(wav,bytes,{mode:0o600});
        try{
          async function recognize(lang){if(settings!==st||!owner)throw Error("Stopped");const opts=JSON.parse(c.asrOptions);if(c.asrFamily==="qwen3_asr")opts.max_tokens=c.asrMaxTokens;const body={model:"asr",audio:wav,options:opts};if(lang!=="auto")body.language=lang;if(c.asrPrompt)body.text=c.asrPrompt;const args={headers:{"Content-Type":"application/json"},body:JSON.stringify(body)};let res=await request("/v1/audio/transcriptions/details",args);
            if([404,405,501].includes(res.status)){res=await request("/v1/audio/transcriptions",args);}
            if(!res.ok)throw Error("ASR HTTP "+res.status+": "+(await res.text()).slice(0,300));const j=await res.json();if(typeof j.text!=="string")throw Error("Unsupported ASR response");return languageResult(j,c);}
          let result=await recognize(c.asrLanguage);const allowed=languages(c.allowedLanguages),preferred=allowed.includes(c.preferredLanguage)?c.preferredLanguage:allowed[0];
          if(result.review&&c.retryLanguage&&preferred&&preferred!==c.asrLanguage){try{const retry=await recognize(preferred);if(retry.text)result=retry;}catch(e){if(settings!==st||!owner)throw e;/* preserve rejected text for manual review */}}
          return result;
        }finally{fs.rmSync(dir,{recursive:true,force:true});}
      }
      if(typeof input!=="string"||input.length>500)throw Error("Invalid TTS text");const res=await request("/v1/audio/speech",{headers:{"Content-Type":"application/json"},body:JSON.stringify(speechRequest(input,c,fallback))});if(!res.ok)throw Error("TTS HTTP "+res.status+": "+(await res.text()).slice(0,300));const b=Buffer.from(await res.arrayBuffer());if(b.subarray(0,4).toString()!=="RIFF")throw Error("Expected WAV");return b.toString("base64");
    };
    try{try{const result=await doReq();if(st.residentPlan==="resident"){st.residentUsed.add(action);st.residentActivity=Date.now();}return result;}catch(e){
      if(st.residency&&st.residentPlan==="resident"){
        if(st.residency!=="adaptive"||settings!==st||!owner||!residentResourceError(e))throw e;
        await downgradeResident(st,"Resident inference failed: "+String(e.message).slice(0,160));
        await ensureHybridEngine(action,st);
        try{return await doReq();}catch(retry){
          if(settings!==st||!owner||!c.cpuFallback||actual!=="cuda"||!residentResourceError(retry))throw retry;
          await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
          metrics.hybrid[action]={...metrics.hybrid[action],backend:"cpu",reason:"Adaptive retry on CPU after GPU resource failure"};
          await startEngine("cpu",c,action);return await doReq();
        }
      }
      if(settings!==st||!owner||!c.cpuFallback||(st.hybrid?metrics.hybrid?.[action]?.backend!=="cuda"||!(st.residency?residentResourceError(e):hybridCanRetry(e)):actual!=="cuda"||/HTTP 4\d\d/.test(e.message)))throw e;
      if(st.hybrid){
        await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");
        metrics.hybrid[action]={...metrics.hybrid[action],backend:"cpu",reason:"CUDA inference failed; per-action CPU fallback"};
        await startEngine("cpu",c,action);
      }else{await stopEngine();if(settings!==st||!owner)throw Error("Stopped");st.fallback=true;await startEngine("cpu",c);}
      return await doReq();}}finally{metrics[action]={ms:Date.now()-t0,backend:actual};touch();}}
  ctx.provide(bridge,{call:async(raw,caller)=>{try{const req=JSON.parse(raw),id=String(req.owner||"");if(!id)throw Error("No owner");if(owner===id)lastSeen=Date.now();
    if(req.action==="ping")return JSON.stringify({ok:owner===id,error:"Voice session expired"});
    if(req.action==="settings")return JSON.stringify({ok:true,value:read()});
    if(req.action==="diagnostics")return JSON.stringify({ok:true,value:await diagnostics(read())});
    if(req.action==="previewText"){if(typeof req.input!=="string"||req.input.length>500)throw Error("Invalid preview text");const c=read();return JSON.stringify({ok:true,value:speechPlan(req.input,c).map(s=>{const r=speechRequest(s.text,c,s.language);return {language:r.language||"auto",text:r.input};})});}
    if(req.action==="configure"||req.action==="configureAll"||req.action==="reset"){if(owner||busy)throw Error("Stop live voice before editing settings.");return JSON.stringify({ok:true,value:save(req.action==="reset"?defaults(home):req.action==="configure"?{[req.key]:req.value}:req.patch,req.action==="reset")});}
    if(req.action==="stop"){if(owner===id){const hybrid=settings?.hybrid;owner=null;settings=null;await (hybrid?stopHybridEngine():stopEngine());}return JSON.stringify({ok:true});}
    if(req.action==="previewTTS"){
      if(owner||busy)throw Error("Stop LiveVoice before preview.");
      owner=id;lastSeen=Date.now();busy=true;
      try{const c=read();validate(c);settings={c,provider:"opencode",sequential:false,stage:"voice",fallback:false};
        // Preview never unloads external models; ordinary GPU availability policy applies.
        if(typeof req.input!=="string"||req.input.length>500)throw Error("Invalid TTS text");const value=[];for(const segment of speechPlan(req.input,c)){if(owner!==id||!settings)throw Error("Stopped");lastSeen=Date.now();const clip=await infer("tts",segment.text,segment.language);if(clip)value.push(clip);}return JSON.stringify({ok:true,value,backend:actual});
      }finally{owner=null;settings=null;try{await stopEngine();}finally{busy=false;}}
    }
    if(req.action==="start"||req.action==="startDraft"){if(owner)throw Error("LiveVoice already active");if(busy)throw Error("Previous audio operation is finishing");owner=id;lastSeen=Date.now();busy=true;try{const draftOnly=req.action==="startDraft",provider=draftOnly?"__livevoice_draft__":String(req.provider||""),saved=read(),sequential=!draftOnly&&sequentialMode(saved,provider),residency=draftOnly?"":residencyMode(saved),hybrid=!draftOnly&&(hybridMode(saved,provider)||!!residency),c=draftOnly?draftRuntimeConfig(saved):sessionRuntimeConfig(saved,provider);validate(c);if(hybridStopping)await hybridStopping;if(owner!==id)throw Error("Stopped");
      const startupAt=Date.now();metrics={};settings={c,provider,sequential,hybrid,residency,draftOnly,modelID:String(req.modelID||""),stage:"voice",fallback:false};const st=settings;lastProvider=st.provider;lastHybrid=hybrid;lastResidency=residency;
      releaseStatus=residency?"Adaptive/Resident: external models are never unloaded.":hybrid?"Hybrid: local LLM is not unloaded by LiveVoice.":"not requested";
      if(!draftOnly&&!sequential&&!hybrid)await maybeRelease(st);if(owner!==id||settings!==st)throw Error("Stopped");
      // Lazy start: use current VRAM at the first utterance, not when the mic opens.
      if(!draftOnly&&!hybrid)await ensureEngine("asr",st);
      metrics.startup={ms:Date.now()-startupAt};return JSON.stringify({ok:true,value:{backend:draftOnly||hybrid?"auto":actual,config:c,releaseStatus,sequential,hybrid}});}catch(e){if(owner===id){owner=null;settings=null;}await stopEngine();throw e;}finally{busy=false;}}
    if(owner!==id||!settings)throw Error("Voice session is not active");if(busy)throw Error("Audio engine busy");if(req.action==="prepareAgent"||req.action==="agentFinished"){
      const st=settings;
      if(st.residency&&st.residentPlan==="resident"){
        if(req.action!=="prepareAgent")return JSON.stringify({ok:true});
        // Recheck headroom before dispatch, including the other voice model if not yet loaded.
        // When idle policy has stopped our child, the next request must re-budget both models.
        const plan=residentBudget(st.c,st.provider),f=free(st.c);
        const pending=child&&url?["asr","tts"].filter(a=>!st.residentUsed?.has(a)).reduce((n,a)=>n+plan[a+"MiB"],0):plan.asrMiB+plan.ttsMiB;
        if(f>0&&f>=plan.reserveMiB+plan.localHeadroomMiB+pending)return JSON.stringify({ok:true});
        busy=true;try{
          if(st.residency==="resident"){await stopHybridEngine();if(settings!==st||!owner)throw Error("Stopped");throw Error("Full Resident: remaining GPU headroom insufficient before agent prompt.");}
          await downgradeResident(st,"GPU headroom changed before agent prompt");st.stage="shared";return JSON.stringify({ok:true});
        }finally{busy=false;}
      }
      if(st.hybrid){
        // No need to wait for an agent-finished event: TTS is allowed during text generation.
        if(req.action!=="prepareAgent")return JSON.stringify({ok:true});
        busy=true;try{const started=Date.now();await stopHybridEngine();if(settings!==st||owner!==id)throw Error("Stopped");st.hybridAction=null;st.stage="shared";metrics.gpuYield={ms:Date.now()-started};return JSON.stringify({ok:true});}finally{busy=false;}
      }
      if(!st.sequential)return JSON.stringify({ok:true});
      busy=true;try{
        if(req.action==="prepareAgent"){
          if(st.stage!=="voice")throw Error("Agent already has the GPU.");const started=Date.now();
          await stopEngine();if(settings!==st||owner!==id)throw Error("Stopped");
          const until=Date.now()+Math.min(15000,st.c.releaseWaitSeconds*1000);
          while(free(st.c)<st.c.gpuFreeMiB&&Date.now()<until){if(settings!==st||owner!==id)throw Error("Stopped");await sleep(250);}
          if(free(st.c)<st.c.gpuFreeMiB)throw Error("Audio GPU has not been released; no agent prompt sent.");
          st.stage="agent";metrics.gpuYield={ms:Date.now()-started};
        }else{if(st.stage!=="agent")throw Error("Invalid GPU handoff state.");st.stage="voice";}
        return JSON.stringify({ok:true});
      }finally{busy=false;}
    }
    if(req.action==="recordTurn"){
      const data={};for(const key of ["asrMs","agentMs","firstAudioMs","totalMs","ttsMs","ttsChunks"]){const n=req.metrics?.[key];if(Number.isFinite(n)&&n>=0&&n<=7200000)data[key]=Math.round(n);}
      const mode=settings.residency||(settings.hybrid?"hybrid":settings.sequential?"sequential":"parallel");
      metrics.turn={mode,...data};comparison[mode]={provider:settings.provider,model:settings.modelID,asrBackend:metrics.asr?.backend,ttsBackend:metrics.tts?.backend,startupMs:metrics.startup?.ms,gpuYieldMs:metrics.gpuYield?.ms,lastReleaseMs:metrics.release?.ms,...data};return JSON.stringify({ok:true});
    }
    if(!["asr","tts"].includes(req.action))throw Error("Unknown request");if(settings.draftOnly&&req.action!=="asr")throw Error("Draft mode supports recognition only.");busy=true;try{const value=await infer(req.action,req.input,["fa","en"].includes(req.language)?req.language:"");return JSON.stringify({ok:true,value,backend:actual});}finally{busy=false;}
  }catch(e){return JSON.stringify({ok:false,error:String(e?.message??e).slice(0,1800)});}}});
  return ()=>{clearInterval(lease);owner=null;settings=null;void stopEngine().catch(e=>{log=String(e.message);});};
}
// Sentence buffer: wait for punctuation or a long clause, never read fenced code.
function speechBuffer(emit,skipCode=true,limit=240){
  let pending="", code=false;
  function flush(final=false){
    while(pending.length){
      const fence=skipCode?pending.indexOf("```"):-1;
      if(code){if(fence<0){pending=final?"":pending.slice(-2);return;}pending=pending.slice(fence+3);code=false;continue;}
      if(fence>=0){const pre=pending.slice(0,fence);if(pre.trim())for(const x of splitSpeech(pre,skipCode,limit))emit(x);pending=pending.slice(fence+3);code=true;continue;}
      if(final){for(const x of splitSpeech(pending,skipCode,limit))emit(x);pending="";return;}
      let cut=0;const matches=pending.matchAll(/[.!؟?؛\n]+(?=\s|$)/g);for(const m of matches){const end=m.index+m[0].length;if(end===pending.length&&m[0]==="."&&/[0-9۰-۹٠-٩]/.test(pending[m.index-1]||""))continue;if(end>=30){cut=end;break;}}
      if(!cut&&pending.length>=Math.min(200,limit)){cut=pending.lastIndexOf(" ",Math.min(180,limit));if(cut<40)cut=Math.min(180,limit);}
      if(!cut)return;
      const part=pending.slice(0,cut);pending=pending.slice(cut);
      for(const x of splitSpeech(part,skipCode,limit))emit(x);
    }
  }
  return {push(s){pending+=s;flush();},end(){flush(true);}};
}
// One synthesis request at a time; playback is independent and scheduled on one audio clock.
function makeReply({alive,tts,decode,schedule,clock,onState,onError,prefetchSec=12}){
  let queue=[],nodes=new Set(),tail=0,worker=null,closed=false,muted=false,failed=null;
  let wake;const changed=()=>{if(wake){wake();wake=null;}};
  const delay=()=>new Promise(r=>{const timer=setTimeout(()=>{if(wake===finish)wake=null;r();},120);function finish(){clearTimeout(timer);r();}wake=finish;});
  function pump(){
    if(worker||muted||failed||!alive()||!queue.length)return;
    worker=(async()=>{
      while(!muted&&!failed&&alive()&&queue.length){
        // Keep only a small audio look-ahead; no parallel GPU inference.
        while(!muted&&alive()&&tail-clock()>prefetchSec)await delay();
        if(muted||!alive())break;
        const text=queue.shift();
        if(!nodes.size)onState("Synthesizing");
        const wav=await tts(text);
        if(muted||!alive())break;
        if(!wav)continue;
        const buf=await decode(wav);
        if(muted||!alive())break;
        const at=Math.max(tail,clock()+0.035);
        const item=schedule(buf,at);tail=at+buf.duration;
        nodes.add(item);onState("Speaking");
        item.done.then(()=>{nodes.delete(item);changed();if(!nodes.size&&!closed&&!muted&&alive())onState(queue.length||worker?"Synthesizing":"Agent working");});
      }
    })().catch(e=>{failed=e;mute();onError(e);}).finally(()=>{worker=null;changed();if(queue.length&&!muted&&!failed&&alive())pump();});
  }
  function mute(){muted=true;queue=[];for(const item of nodes){try{item.stop();}catch{}}nodes.clear();tail=clock();changed();}
  async function drain(){
    closed=true;changed();
    while(worker||nodes.size||(!muted&&queue.length)){if(!worker&&!muted)pump();await delay();}
    if(failed)throw failed;
  }
  return {add(text){if(!muted&&!closed&&alive()&&(typeof text==="string"?text.trim():text?.text?.trim())){queue.push(text);pump();}},mute,drain,hasAudio:()=>nodes.size>0,isMuted:()=>muted};
}

function setup(ctx){
  const [status,setStatus]=createSignal("Live voice");
  const [audioMode,setAudioMode]=createSignal("speaker");
  const [openingDraft,setOpeningDraft]=createSignal(false);
  let modeOverride=null, initialConfig=null, starting=false, stopping=false, draftState=null;
  const [micDb,setMicDb]=createSignal(-100);
  let selectedMic="default",selectedSink="default",lastMeter=0;
  let activeInputLabel="",activeOutputLabel="";
  function micConstraints(device=selectedMic){
    const c=cfg||initialConfig||defaults("");
    return {audio:{echoCancellation:c.echoCancellation,noiseSuppression:c.noiseSuppression,
      autoGainControl:c.autoGainControl==="auto"?audioMode()==="headphones":c.autoGainControl==="on",channelCount:1,
      ...(device!=="default"?{deviceId:{exact:device}}:{})},video:false};
  }
  async function selectDevice(kind,devices){
    const inputs=kind==="audioinput";
    const current=inputs?selectedMic:selectedSink;
    const opts=[{title:"System default",value:"default"},...devices.filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=="default").map((d,i)=>({title:d.label||((inputs?"Microphone ":"Output ")+(i+1)),value:d.deviceId}))];
    if(opts.length===1)await ctx.dialogs.alert({title:"LiveVoice",description:"No named devices exposed to OpenCode. Check KDE audio settings and wpctl status."});
    const v=await ctx.dialogs.select({title:inputs?"Select microphone":"Select speaker / headphones",current,options:opts});
    if(v===undefined)return;
    const saved=await rpc("configure",{key:inputs?"micDevice":"outputDevice",value:v});applyConfig(saved);
    toast("LiveVoice",opts.find(x=>x.value===v)?.title+" · selected for next start");
  }
  async function testMic(){
    let stream,context;
    try{
      stream=await navigator.mediaDevices.getUserMedia(micConstraints());
      const track=stream.getAudioTracks()[0];
      context=new (window.AudioContext||window.webkitAudioContext)();
      await context.resume();
      const src=context.createMediaStreamSource(stream), analyser=context.createAnalyser();
      analyser.fftSize=2048;src.connect(analyser);
      // Do not connect microphone to speakers.
      const buf=new Float32Array(analyser.fftSize);
      toast("Microphone test","Speak into the selected microphone for 4 seconds.");
      let peak=0,average=0,n=0;
      for(let i=0;i<80;i++){
        analyser.getFloatTimeDomainData(buf);
        let sum=0;for(const x of buf)sum+=x*x;
        const rms=Math.sqrt(sum/buf.length);peak=Math.max(peak,rms);average+=rms;n++;
        await sleep(50);
      }
      const db=v=>Math.max(-100,20*Math.log10(Math.max(v,0.00001))).toFixed(1);
      const settings=track?.getSettings?.()||{};
      const description="Input: "+(track?.label||"(unknown)")+" | "+(track?.readyState||"unknown")+
        "\nPeak: "+db(peak)+" dBFS | Mean: "+db(average/n)+" dBFS"+
        "\nMute: "+Boolean(track?.muted)+" | AEC: "+String(settings.echoCancellation)+
        "\nSample rate: "+String(settings.sampleRate||"unknown")+
        "\nNo speech was sent to the agent.";
      stream.getTracks().forEach(t=>t.stop());stream=null;
      await context.close();context=null;
      await ctx.dialogs.alert({title:"LiveVoice microphone test",description});
    }finally{
      stream?.getTracks().forEach(t=>t.stop());
      if(context)await context.close().catch(()=>{});
    }
  }
  async function audioDeviceMenu(){
    if(active||starting){
      await ctx.dialogs.alert({title:"LiveVoice active audio",description:
        "Input: "+(activeInputLabel||"unknown")+"\nOutput: "+(activeOutputLabel||"system default")+
        "\nMic level: "+micDb()+" dBFS\nMode: "+audioMode()+
        "\nStop LiveVoice to change microphone or output."});
      return;
    }
    const choice=await ctx.dialogs.select({title:"LiveVoice audio devices",options:[
      {title:"Select microphone",value:"mic"},
      {title:"Select output / headphones",value:"out"},
      {title:"Test microphone (no agent)",value:"test"}]});
    if(!choice)return;
    if(choice==="test"){await testMic();return;}
    let probe;
    try{
      // Access microphone only after an explicit device-menu action, so Chromium exposes labels.
      probe=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      const devices=await navigator.mediaDevices.enumerateDevices();
      await selectDevice(choice==="mic"?"audioinput":"audiooutput",devices);
    }finally{probe?.getTracks().forEach(t=>t.stop());}
  }
  async function configureOutput(context){
    activeOutputLabel="system default";
    if(selectedSink==="default")return;
    if(typeof context.setSinkId!=="function"){
      toast("LiveVoice","Output selection unavailable; route OpenCode from KDE audio settings.");
      return;
    }
    try{
      await context.setSinkId(selectedSink);
      const ds=await navigator.mediaDevices.enumerateDevices();
      activeOutputLabel=ds.find(x=>x.kind==="audiooutput"&&x.deviceId===selectedSink)?.label||"selected output";
    }catch(e){toast("LiveVoice","Selected output unavailable: "+e.message+"; using system default.","error");}
  }


  async function toggleAudioMode(){
    const next=audioMode()==="speaker"?"headphones":"speaker";
    modeOverride=next;setAudioMode(next);if(next==="headphones"&&!(cfg||initialConfig)?.bargeIn)toast("LiveVoice","Headphones selected. Enable headphone interruption in LiveVoice settings if desired.");
    if(active&&cfg){
      cfg.echoMode=next;
      const track=media?.getAudioTracks?.()[0];if(cfg.autoGainControl==="auto"&&track?.applyConstraints)void track.applyConstraints({autoGainControl:next==="headphones"}).catch(()=>{});
    }else if(!starting){applyConfig(await rpc("configure",{key:"echoMode",value:next}));}
  }
  const owner=crypto.randomUUID();let active=false,epoch=0,pinned,model,cfg,media,ac,source,processor,silent,watch,reply=null,frames=[],pre=[],voiceMs=0,quietMs=0,totalMs=0,startMs=0,inSpeech=false,phase="off",backend="",sequential=false,hybrid=false,turnTiming=null;
  const toast=(title,description,variant="default")=>ctx.toast.show({title,description,variant});
  const rpc=async(action,extra={})=>{const r=JSON.parse(await ctx.main(bridge).call(JSON.stringify({action,owner,...extra})));if(!r.ok)throw Error(r.error);if(r.backend)backend=r.backend;return r.value;};
  function applyConfig(c){initialConfig=c;selectedMic=c.micDevice;selectedSink=c.outputDevice;if(!active){setAudioMode(modeOverride||c.echoMode);cfg=null;}}
  void rpc("settings").then(applyConfig).catch(()=>{});
  const composer=()=>ctx.screen.current()?.composer;
  const current=()=>ctx.sessions.current();
  const modelKey=m=>[m?.providerID,m?.modelID,typeof m?.variant==="string"?m.variant:m?.variantID??m?.variant?.id??""].join("\n");
  const valid=()=>active&&(draftState?
    (draftState.submitted?(!draftState.sessionKey||current()?.key===draftState.sessionKey):draftState.host.isConnected&&draftState.host.getClientRects().length>0&&!current()):
    current()?.key===pinned?.key&&modelKey(composer()?.model())===modelKey(model));
  const label=(p)=>{phase=p;setStatus(p==="off"?"Live voice":p+" · "+backend);};
  function resetCapture(){frames=[];pre=[];voiceMs=quietMs=totalMs=startMs=0;inSpeech=false;}
  function stopPlayback(){reply?.pipe.mute();reply?.detach?.();}
  async function stop(){if(stopping)return;stopping=true;active=false;starting=false;draftState=null;epoch++;stopPlayback();reply=null;resetCapture();clearInterval(watch);if(processor){processor.onaudioprocess=null;try{processor.disconnect();}catch{}}if(source)try{source.disconnect();}catch{}if(silent)try{silent.disconnect();}catch{}if(media)for(const t of media.getTracks())t.stop();if(ac)try{void ac.close();}catch{}media=ac=source=processor=silent=null;label("off");try{await rpc("stop");}catch{}finally{stopping=false;}}
  function fail(e){toast("LiveVoice",String(e?.message??e),"error");void stop();}
  async function list(s){const c=s.server.client;if(typeof c.message?.list!=="function")throw Error("Session message API not available");const r=rowsOf(await c.message.list({sessionID:s.id,limit:100,order:"desc"}));if(r.some(x=>!messageId(x)))throw Error("Unknown message ID schema");return r;}
  function newReply(token,question,recognitionLang){
    const context=ac;let resolveFinished;
    const r={agentDone:false,finished:new Promise(resolve=>{resolveFinished=resolve;}),finish:()=>resolveFinished(),pipe:null};
    let previous=voiceLanguage(question,cfg,recognitionLang);
    r.pipe=makeReply({alive:()=>valid()&&epoch===token,tts:async input=>{const started=Date.now(),timing=turnTiming;const value=await rpc("tts",{input:input.text,language:input.language});if(timing){timing.ttsMs=(timing.ttsMs||0)+Date.now()-started;timing.ttsChunks=(timing.ttsChunks||0)+1;}return value;},
      decode:b64=>{const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return context.decodeAudioData(bytes.buffer);},clock:()=>context.currentTime,prefetchSec:cfg.prefetchSec,
      schedule:(buf,when)=>{if(turnTiming&&turnTiming.firstAudioMs===undefined)turnTiming.firstAudioMs=Date.now()-turnTiming.started;const src=context.createBufferSource();src.buffer=buf;const gain=context.createGain();gain.gain.value=cfg.volume;src.connect(gain);gain.connect(context.destination);let resolve;const done=new Promise(r=>{resolve=r;});src.onended=()=>{try{src.disconnect();gain.disconnect();}catch{}resolve();};src.start(when);return {done,stop(){try{src.stop();src.disconnect();gain.disconnect();}catch{}resolve();}};},
      onState:p=>{if(valid()&&epoch===token&&!r.pipe?.isMuted())label(p);},onError:e=>{if(valid()&&epoch===token)toast("LiveVoice TTS",String(e.message),"error");}});
    r.add=text=>{for(const segment of speechPlan(text,cfg,previous)){if(segment.language!=="auto")previous=segment.language;r.pipe.add(segment);}};
    return r;
  }
  async function turn(audio,token){
    label("Transcribing");turnTiming={started:Date.now()};const recognition=await rpc("asr",{input:audio});turnTiming.asrMs=Date.now()-turnTiming.started;const text=recognition.text.trim();if(!valid()||epoch!==token)return;if(!text){label("Listening");return;}
    let approved=text;
    if(!cfg.autoSend||recognition.review){label("Review");approved=await ctx.dialogs.prompt({title:"LiveVoice — review transcript",description:recognition.review?"Language not verified ("+(recognition.language||"unknown")+"). Edit or confirm before sending.":"Edit or confirm the text before sending to this session.",value:text});if(!valid()||epoch!==token)return;if(!approved){label("Listening");return;}}
    if(draftState)return submitDraft(approved,token,recognition.language);
    const s=current(),c=s.server.client;
    return send(approved,s,c,token,recognition.language);
  }
  function findDraftTarget(){
    if(typeof document==="undefined")return null;
    const hosts=[...document.querySelectorAll('[data-component="new-session"] [data-slot="new-session-composer"]')].filter(e=>e.isConnected&&e.getClientRects().length>0);
    if(hosts.length!==1)return null;
    const host=hosts[0],forms=host.querySelectorAll('form[data-component="composer"]');
    if(forms.length!==1)return null;
    const form=forms[0],editors=[...form.querySelectorAll('[data-component="composer-editor"]')].filter(e=>e.isContentEditable);
    if(editors.length!==1||typeof form.requestSubmit!=="function")return null;
    return {host,form,editor:editors[0],submitted:false,engine:false,sessionKey:null};
  }
  function editorText(editor){return String(editor.innerText??editor.textContent??"").replace(/\u200b/g,"").trim();}
  function sameDraftTarget(d){
    const target=findDraftTarget();
    return !!target&&target.host===d.host&&target.form===d.form&&target.editor===d.editor&&!current();
  }
  async function launchVoice(){
    if(active)return stop();
    if(starting||stopping||openingDraft())return;
    if(current()&&!current().pending&&composer()?.model()&&composer()?.quotable?.())return start();
    const d=findDraftTarget();
    if(!d||current())throw Error("Open a new conversation with a ready composer.");
    if(editorText(d.editor))throw Error("The new conversation already has text. Clear or send it first.");
    // Native first send retains the draft's selected project, worktree, agent, model and variant.
    return start(d);
  }
  async function submitDraft(text,token,language){
    const d=draftState;
    if(!d||!sameDraftTarget(d)||editorText(d.editor))throw Error("The draft changed; no voice message sent.");
    label("Releasing audio");
    // Never leave our ASR engine occupying VRAM when native OpenCode starts the agent.
    d.engine=false;await rpc("stop");
    if(!valid()||epoch!==token)return;
    if(!sameDraftTarget(d)||editorText(d.editor))throw Error("The draft changed; no voice message sent.");
    d.editor.focus();
    if(document.activeElement!==d.editor)throw Error("Draft editor could not be focused.");
    const selection=document.getSelection(),range=document.createRange();
    range.selectNodeContents(d.editor);range.collapse(false);selection.removeAllRanges();selection.addRange(range);
    // Chromium insertText uses the editor's normal input pipeline, not a raw DOM text assignment.
    if(!document.execCommand("insertText",false,text)||!sameDraftText(editorText(d.editor),text))
      throw Error("Native draft editor did not accept the transcript; no automatic send attempted.");
    await sleep(100);
    if(!valid()||epoch!==token)return;
    if(!sameDraftTarget(d)||!sameDraftText(editorText(d.editor),text))throw Error("Draft contents changed; review the transcript manually.");
    const buttons=[...d.form.querySelectorAll('button[type="submit"],input[type="submit"]')].filter(e=>e.getClientRects().length>0);
    if(buttons.length>1||buttons.some(e=>e.disabled||e.getAttribute("aria-disabled")==="true"))throw Error("Native Send is unavailable; transcript left in the editor.");
    d.submitted=true;label("Agent working");
    const started=Date.now(),seconds=cfg.agentWaitSeconds,deadline=started+Math.min(seconds*1000,120000);
    // Exactly one native submit. Never retry a potentially accepted prompt.
    if(buttons.length===1)buttons[0].click();else d.form.requestSubmit();
    let s=null,rows=null;
    while(active&&epoch===token&&Date.now()<deadline){
      const next=current();
      if(next?.key){
        if(!d.sessionKey)d.sessionKey=next.key;
        if(next.key!==d.sessionKey)throw Error("Conversation changed; first voice reply not attached.");
        if(!next.pending&&composer()?.model()&&composer()?.quotable?.()){
          try{
            const data=await boundedCall(()=>list(next),10000);
            const users=data.filter(m=>((m?.info??m?.message??m)?.role??(m?.info??m?.message??m)?.type)==="user");
            if(users.length===1&&sameDraftText(userMessageText(users[0]),text)){s=next;rows=data;break;}
            if(users.length)throw Object.assign(Error("New session message did not match the voice transcript."),{mismatch:true});
          }catch(e){if(e.mismatch)throw e;}
        }
      }
      await sleep(200);
    }
    if(!active||epoch!==token)return;
    if(!s||!rows)throw Error("Native send could not be verified. It was not retried; inspect the conversation.");
    const c=s.server.client,selected=modelKey(composer().model());
    let terminal=null;const off=[];
    if(typeof s.server.data?.on==="function")for(const kind of ["succeeded","failed","interrupted"]){
      try{const u=s.server.data.on("session.execution."+kind,event=>{const data=event?.data??event;if(data?.sessionID===s.id)terminal=kind;});if(typeof u==="function")off.push(u);}catch{}
    }
    const waitGroup=typeof c.experimental?.session?.wait==="function"?c.experimental.session:c.session;
    let outcome,after;
    const alive=()=>valid()&&epoch===token&&modelKey(composer()?.model())===selected;
    try{
      outcome=await waitForAgent({client:c,sessionID:s.id,waitGroup,wait:waitGroup?.wait,alive,terminal:()=>terminal,known:new Set(),list:()=>list(s),seconds:Math.max(1,seconds-(Date.now()-started)/1000)});
      if(!outcome||!alive()){if(active&&epoch===token)await stop();return;}
      after=await boundedCall(()=>list(s),15000);
      if(!alive()){if(active&&epoch===token)await stop();return;}
    }finally{for(const u of off)try{u();}catch{}}
    const last=after.find(m=>assistantText(m));
    if(outcome!=="succeeded")toast("LiveVoice","Agent "+outcome+"; reading any available reply.");
    const first={question:text,text:last?assistantText(last):"",language};
    await stop();
    if(!active&&!starting&&!stopping&&epoch===token+1&&current()?.key===s.key&&modelKey(composer()?.model())===selected)
      await start(null,first);
  }
  async function send(text,s,c,token,recognitionLang){
    let before;try{before=await list(s);}catch(e){if(valid()){composer()?.insert(text);composer()?.focus();toast("LiveVoice: manual send",String(e.message));}await stop();return;}
    if(!valid()||epoch!==token)return;
    const waitGroup=typeof c.experimental?.session?.wait==="function"?c.experimental.session:c.session;
    const wait=waitGroup?.wait;
    if(typeof c.session?.prompt!=="function"||(typeof wait!=="function"&&typeof c.session?.active!=="function")||composer()?.text().trim()||!composer()?.quotable?.()){composer()?.insert(text);composer()?.focus();toast("LiveVoice: manual send","API unavailable or draft exists. Review the composer and send manually.");await stop();return;}
    label("Agent working");
    if(typeof c.session.active==="function"){let running;try{running=await boundedCall(signal=>c.session.active({}, {signal}),10000);}catch(e){toast("LiveVoice","Could not check session status. Please retry.");label("Listening");return;}if(activeSession(running,s.id)===true){toast("LiveVoice","Agent is busy; please wait.");label("Listening");return;}}
    if(!valid()||epoch!==token)return;
    // Composer selection may be staged until a typed send. Commit it before admitting a voice prompt.
    await boundedCall(signal=>syncSelectedModel(c,s.id,model,signal),15000);
    if(!valid()||epoch!==token)return;
    if(sequential||hybrid){label(residencyMode(cfg)?"Preparing audio resources":"Releasing audio GPU");await rpc("prepareAgent");if(!valid()||epoch!==token)return;}
    label("Agent working");const agentStarted=Date.now();
    const r=newReply(token,text,recognitionLang);reply=r;
    const known=new Set(before.map(messageId)), parts=new Map(), seenIDs=new Set(), seenEvents=new Set(), off=[];
    r.detach=()=>{for(const u of off.splice(0))try{u();}catch{}};
    let subscribed=false,terminal=null;
    const onText=(kind,event)=>{
      if(!cfg.readReply||!cfg.streamReply||!valid()||epoch!==token||r.pipe.isMuted())return;
      const d=event?.data??event;
      if(d?.sessionID!==s.id||!d.assistantMessageID||known.has(d.assistantMessageID))return;
      if(event?.id){if(seenEvents.has(event.id))return;seenEvents.add(event.id);}
      const key=d.assistantMessageID+":"+(d.ordinal??d.id??0);
      let part=parts.get(key);
      if(!part){part={raw:"",ended:false,buffer:speechBuffer(x=>r.add(x),cfg.skipCode,cfg.chunkChars)};parts.set(key,part);}
      if(part.ended)return;
      seenIDs.add(d.assistantMessageID);
      if(kind==="delta"&&typeof d.delta==="string"){part.raw+=d.delta;part.buffer.push(d.delta);}
      if(kind==="ended"&&typeof d.text==="string"){
        if(d.text.startsWith(part.raw))part.buffer.push(d.text.slice(part.raw.length));
        // A rewritten prefix must not be read twice.
        part.raw=d.text;part.buffer.end();part.ended=true;
      }
    };
    try{
      const data=s.server.data;
      if(typeof data?.on==="function"){
        try{
          for(const kind of ["delta","ended"]){const unsub=data.on("session.text."+kind,event=>onText(kind,event));if(typeof unsub==="function")off.push(unsub);}
          for(const kind of ["succeeded","failed","interrupted"]){try{const u=data.on("session.execution."+kind,event=>{const d=event?.data??event;if(d?.sessionID===s.id&&valid()&&epoch===token)terminal=kind;});if(typeof u==="function")off.push(u);}catch{}}
          subscribed=true;
        }catch{for(const u of off.splice(0))try{u();}catch{}}
      }
      // Admit exactly once. A transport timeout is ambiguous; never send twice.
      let promptUncertain=false;
      try{const result=await boundedCall(signal=>c.session.prompt({sessionID:s.id,text},{signal}),30000);if(result?.error)throw Object.assign(Error("Prompt rejected; check the session. Not retried."),{explicit:true});}
      catch(e){if(e.explicit)throw e;promptUncertain=true;toast("LiveVoice","Prompt receipt unavailable; following session without resending.");}
      if(!valid()||epoch!==token)return;
      const outcome=await waitForAgent({client:c,sessionID:s.id,waitGroup,wait,alive:()=>valid()&&epoch===token,terminal:()=>terminal,known,list:()=>list(s),seconds:cfg.agentWaitSeconds,promptUncertain});
      if(!outcome)return;
      if(turnTiming)turnTiming.agentMs=Date.now()-agentStarted;
      if(sequential){await rpc("agentFinished");if(!valid()||epoch!==token)return;}
      if(outcome==="failed"||outcome==="interrupted")toast("LiveVoice","Agent "+outcome+"; reading any available reply.");
      r.agentDone=true;
      if(!valid()||epoch!==token)return;
      for(const p of parts.values())if(!p.ended)p.buffer.end();
      let after=[];for(let attempt=0;attempt<3&&valid()&&epoch===token;attempt++){try{after=await boundedCall(()=>list(s),15000);break;}catch(e){if(attempt===2&&!seenIDs.size)toast("LiveVoice","Could not retrieve final response; inspect session.");else await sleep(1000);}}
      if(cfg.readReply&&!r.pipe.isMuted()){
        const fresh=after.filter(m=>!known.has(messageId(m))&&assistantText(m));
        // Fallback when no live text arrived, or when the final assistant message is new.
        const last=fresh[0];
        if(last&&!seenIDs.has(messageId(last)))for(const piece of splitSpeech(assistantText(last),cfg.skipCode,cfg.chunkChars))r.add(piece);
        if(!fresh.length&&!seenIDs.size)toast("LiveVoice","No new assistant text found.");
        if(!seenIDs.size&&last&&subscribed)toast("LiveVoice","Live text unavailable; reply playback used fallback.");
      }
      await r.pipe.drain();
      if(valid()&&epoch===token&&turnTiming){turnTiming.totalMs=Date.now()-turnTiming.started;await rpc("recordTurn",{metrics:turnTiming}).catch(()=>{});}
      if(valid()&&epoch===token&&!inSpeech&&phase!=="Transcribing"){
        label("Echo guard");await sleep(cfg.echoGuardMs);
        if(valid()&&epoch===token&&!inSpeech){resetCapture();label("Listening");}
      }
    }finally{
      r.detach();
      r.pipe.mute();await r.pipe.drain().catch(()=>{});r.finish();
      if(reply===r)reply=null;
    }
  }
  function handleAudio(e){
    if(!valid()){void stop();return;}
    const headset=cfg.echoMode==="headphones"&&cfg.bargeIn;
    const interruptible=headset&&reply?.pipe.hasAudio()&&!reply.pipe.isMuted();
    const f=new Float32Array(e.inputBuffer.getChannelData(0)),ms=f.length*1000/ac.sampleRate;
    let sq=0;for(const x of f)sq+=x*x;const rms=Math.sqrt(sq/f.length);
    if(Date.now()-lastMeter>=250){lastMeter=Date.now();setMicDb(Math.round(Math.max(-100,20*Math.log10(Math.max(rms,0.00001)))));}
    const eligible=phase==="Listening"||interruptible;
    if(!eligible){resetCapture();return;}
    // Lower the threshold only with the explicit headphone mode.
    const threshold=headset?cfg.headsetThreshold:cfg.vadThreshold;
    const loud=rms>threshold;
    if(!inSpeech){pre.push(f);while(pre.length>Math.ceil(cfg.preRollMs/ms))pre.shift();startMs=loud?Math.min(500,startMs+ms):(headset?Math.max(0,startMs-ms*0.6):0);
      if(startMs>=cfg.onsetMs){if(interruptible){stopPlayback();label("Listening");}inSpeech=true;frames=pre.slice();totalMs=frames.length*ms;voiceMs=startMs;quietMs=0;pre=[];}return;}
    frames.push(f);totalMs+=ms;if(loud){voiceMs+=ms;quietMs=0;}else quietMs+=ms;
    if(quietMs>=Number(cfg.silenceMs)||totalMs>=cfg.maxRecordMs){const captured=frames;const length=voiceMs;resetCapture();if(length<(headset?cfg.minHeadsetMs:cfg.minSpeechMs))return;const prev=reply;const token=++epoch;const rate=ac.sampleRate;const audio=base64(wav16(captured,rate));label("Transcribing");void (async()=>{if(prev)await prev.finished;if(valid()&&epoch===token)await turn(audio,token);})().catch(e=>{if(active&&epoch===token)fail(e);});}
  }
  async function start(draft=null,first=null){
    if(active||starting||stopping)return;const s=current();
    if(draft){if(!sameDraftTarget(draft)||editorText(draft.editor))throw Error("New conversation is not ready.");}
    else if(!s||s.pending||!composer()?.model()||!composer()?.quotable?.())throw Error("Open an existing chat session and select a model first.");
    starting=true;draftState=draft;pinned=s;model=draft?null:composer().model();active=true;const token=++epoch;backend="";label("Starting");
    try{
      if(!draft){const client=s.server.client;
      if(typeof client.session?.active==="function"){
        const a=activeSession(await boundedCall(signal=>client.session.active({}, {signal}),10000),s.id);
        if(a!==false)throw Error("Session is busy or its state cannot be verified.");
      }
      await boundedCall(signal=>syncSelectedModel(client,s.id,model,signal),15000);
      }if(!valid()||token!==epoch)throw Error("Conversation changed during voice startup.");
      const c=await rpc("settings");if(!active||token!==epoch)return;cfg=c;selectedMic=c.micDevice;selectedSink=c.outputDevice;setAudioMode(modeOverride||c.echoMode);cfg.echoMode=audioMode();const stream=await navigator.mediaDevices.getUserMedia(micConstraints());if(!active||token!==epoch){stream.getTracks().forEach(t=>t.stop());return;}media=stream;for(const track of media.getAudioTracks())track.addEventListener("ended",()=>{if(active&&media===stream)fail(Error("Microphone disconnected"));});activeInputLabel=media.getAudioTracks()[0]?.label||"unknown";
      ac=new (window.AudioContext||window.webkitAudioContext)();
      const context=ac;await configureOutput(context);await context.resume();if(!active||token!==epoch)return;
      const heartbeat=setInterval(()=>{void rpc("ping").catch(()=>{});},5000);let r;try{r=draft?await rpc("startDraft"):await rpc("start",{provider:model.providerID,modelID:model.modelID});}finally{clearInterval(heartbeat);}if(!active||token!==epoch){await rpc("stop");return;}if(draft)draft.engine=true;backend=r.backend;cfg=r.config;sequential=!!r.sequential;hybrid=!!r.hybrid;if(r.releaseStatus&&r.releaseStatus!=="not requested")toast("LiveVoice GPU",r.releaseStatus);
      cfg.echoMode=modeOverride||cfg.echoMode;setAudioMode(cfg.echoMode);starting=false;
      source=ac.createMediaStreamSource(media);processor=ac.createScriptProcessor(2048,1,1);silent=ac.createGain();silent.gain.value=0;source.connect(processor);processor.connect(silent);silent.connect(ac.destination);processor.onaudioprocess=handleAudio;
      label(first?"Agent working":"Listening");let ticks=0;watch=setInterval(()=>{if(!valid())void stop();else if(++ticks%10===0&&(!draftState||draftState.engine))void rpc("ping").catch(e=>{if(active&&(!draftState||draftState.engine))fail(e);});},500);
      toast("LiveVoice ready",backend+" · "+(cfg.autoSend?"hands-free":"review transcript"));
      if(first&&cfg.readReply&&first.text){
        const r=newReply(token,first.question,first.language);reply=r;r.agentDone=true;
        try{
          for(const piece of splitSpeech(first.text,cfg.skipCode,cfg.chunkChars))r.add(piece);
          await r.pipe.drain();
          if(valid()&&epoch===token&&!inSpeech){label("Echo guard");await sleep(cfg.echoGuardMs);if(valid()&&epoch===token&&!inSpeech){resetCapture();label("Listening");}}
        }finally{r.pipe.mute();r.finish();if(reply===r)reply=null;}
      }else if(first)label("Listening");
    }catch(e){if(active)fail(e);}
  }
  // Native settings page, using host layout and ordinary accessible form controls.
  const GROUPS=[
    ["Conversation",[
      ["autoSend","Send automatically","Off: review the transcript before sending."],["readReply","Speak replies","When disabled, commands still reach the agent."],["streamReply","Speak as text arrives","Off: wait for the final answer."],["skipCode","Skip fenced code","Avoid reading entire code blocks aloud."],["echoMode","Playback mode","Speaker suppresses microphone during replies."],["bargeIn","Allow headphone interruption","Only applies in headphone mode. Does not cancel the agent's work."]]],
    ["Audio devices",[
      ["micDevice","Microphone","System default follows OS routing."],["outputDevice","Output device","Requires Chromium AudioContext.setSinkId; system fallback if unsupported."],["echoCancellation","Echo cancellation"],["noiseSuppression","Noise suppression"],["autoGainControl","Automatic gain control"],["volume","Playback volume","1 = normal; 0 = mute."]]],
    ["Speech recognition (ASR)",[
      ["asr","ASR GGUF path"],["asrFamily","Model family","Audio.cpp model family, e.g. qwen3_asr."],["asrMaxTokens","Maximum tokens","Qwen3-ASR."],["asrPrompt","Recognition context","Only if supported by model."],["asrOptions","Extra ASR options (JSON)","Family-specific options; dedicated settings take precedence."]]],
    ["Languages",[
      ["allowedLanguages","Allowed language codes","Comma separated: fa,en. Empty disables filtering."],["preferredLanguage","Preferred retry language","Used when detection returns an unexpected language."],["asrLanguage","Force recognition language","auto or a single language code."],["retryLanguage","Retry rejected recognition"],["strictLanguage","Require detected language","If missing, always review the transcript. Script filtering is approximate."]]],
    ["Speech synthesis (TTS)",[
      ["tts","TTS GGUF path"],["ttsFamily","Model family","e.g. omnivoice. Model-specific controls below apply to OmniVoice."],["ttsLanguage","Language hint","auto detects Persian/English per sentence; fa/en forces one language."],["ttsNormalizeNumbers","Normalize Persian and English numbers","Read numbers in the detected spoken language."],["ttsSkipEmoji","Skip emojis in voice","Strip emoji, flags and decorative pictographs; text chat remains unchanged."],["ttsVoiceRef","Reference WAV path","Optional, server-local file."],["ttsReferenceText","Reference transcript"],["ttsInstruct","Voice instruction (Persian / other)","Existing style, not applied to English speech."],["ttsEnglishInstruct","English voice instruction","Optional English speaking style; same reference and seed are retained."],["ttsSpeed","Speed"],["ttsSteps","Inference steps"],["ttsGuidance","Guidance scale"],["ttsSeed","Generation seed","-1 = random."],["ttsDenoise","Denoise reference"],["ttsPostprocess","Postprocess output"],["ttsOptions","Extra TTS options (JSON)"]]],
    ["Audio engine & resources",[
      ["engine","Audio.cpp executable"],["libraryPaths","Additional library paths","Colon-separated directories; optional Unsloth CUDA libraries auto-detected."],["backend","Default voice backend","Auto uses GPU for listed remote providers when VRAM permits."],["localVoiceMode","Local voice GPU strategy","Parallel preserves existing settings. Sequential rotates audio/LLM on GPU; requires Unsloth release. Hybrid keeps the LLM loaded, rotates audio only. Adaptive tries both audio models resident on CUDA, safely downgrades to Hybrid without unloading external LLMs. Full Resident requires sufficient headroom. New modes apply to all providers."],["residentKeepWarm","Keep resident audio models warm","Adaptive or Full Resident only: ignore idle unload/stop while both models are resident. Stop LiveVoice releases them."],["residentLocalHeadroomMiB","Extra local LLM headroom (MiB)","Adaptive/Full Resident only; additional conservative reserve for providers not listed as remote. Set by measured LLM/KV needs; zero only when safe."],["sequentialProviders","Sequential / Hybrid local provider IDs","Comma-separated exact OpenCode IDs, e.g. localai. For legacy Sequential/Hybrid only; Adaptive/Full Resident apply to all providers."],["localBackend","Other providers' voice backend","Used by legacy Parallel Auto for unlisted providers. Adaptive/Full Resident use their own GPU budgets."],["asrBackend","ASR backend override","Inherit the above policy, or choose independently. Hybrid and Sequential select backends for listed local providers. Adaptive respects explicit CPU; Full Resident requires CUDA."],["ttsBackend","TTS backend override","Inherit the above policy, or choose independently. Hybrid and Sequential select backends for listed local providers. Adaptive respects explicit CPU; Full Resident requires CUDA."],["remoteProviders","Remote provider IDs","Comma-separated OpenCode provider IDs for Auto policy."],["cpuFallback","CPU fallback","If GPU startup/inference fails or memory is insufficient."],["threads","CPU threads"],["gpuDevice","CUDA GPU index","nvidia-smi index; CUDA device ordering must match."],["gpuFreeMiB","Minimum GPU free before start (MiB)","Parallel/Sequential policy. Hybrid/Adaptive/Full Resident instead estimate VRAM from GGUF files and reserves."],["gpuReserveMiB","Audio.cpp free memory reserve (MiB)"],["idleSeconds","Unload idle audio model (seconds)","0 disables model idle unload."],["engineIdleSeconds","Stop idle audio process (seconds)","0 disables process idle stop."],["timeoutSeconds","Audio request timeout (seconds)"],["agentWaitSeconds","Agent response timeout (seconds)","Minimum 900 seconds; audio request timeout is separate."],["releaseMode","Release idle local LLM before cloud voice","Optional Unsloth API; never kills processes or cancels active tasks."],["releaseUrl","Unsloth base URL","Loopback only."],["releaseTokenFile","Unsloth credential file","Absolute path to a token file or local JSON containing unsloth_api_key. Never included in diagnostics."],["releaseModelAllowlist","Model IDs allowed to unload","Comma-separated exact IDs; empty permits any idle loaded model from this configured Unsloth server."],["releaseWaitSeconds","GPU release wait (seconds)"]]],
    ["Voice activity & playback",[
      ["vadThreshold","Speaker speech threshold","RMS amplitude; lower is more sensitive."],["headsetThreshold","Headphone speech threshold"],["onsetMs","Speech onset (ms)"],["preRollMs","Pre-roll (ms)"],["silenceMs","End-of-speech silence (ms)"],["minSpeechMs","Minimum speech (ms)"],["minHeadsetMs","Minimum headphone speech (ms)"],["maxRecordMs","Maximum utterance (ms)"],["echoGuardMs","Post-reply echo guard (ms)"],["prefetchSec","Audio prefetch (seconds)"],["chunkChars","Max speech chunk (characters)"]]]
  ];
  function renderSettings(){
    const [draft,setDraft]=createSignal(null),[devices,setDevices]=createSignal([]),[message,setMessage]=createSignal("Loading settings…"),[working,setWorking]=createSignal(false);
    let disposed=false;onCleanup(()=>{disposed=true;});
    const ui=ctx.ui, defaultsForUI=defaults("");
    const el=(tag,attrs={})=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==="text")e.textContent=v;else e.setAttribute(k,String(v));}return e;};
    const styleControl=e=>{e.style.cssText="max-width:100%;width:min(310px,36vw);min-width:100px;border:1px solid var(--border-weak-base,#8885);border-radius:6px;padding:6px 8px;background:var(--surface-base,#8881);color:var(--text-base,inherit);font:inherit;";return e;};
    function edit(key,value){setDraft(d=>d?{...d,[key]:value}:d);}
    const btn=(title,fn)=>{const e=el("button",{type:"button",text:title});e.style.cssText="border:1px solid var(--border-weak-base,#8886);border-radius:6px;padding:6px 10px;background:var(--surface-raised-base,#8881);color:inherit;cursor:pointer;font:inherit;";e.addEventListener("click",()=>void run(fn));createEffect(()=>{e.disabled=working()||!draft();});return e;};
    async function run(fn){if(working()||disposed)return;setWorking(true);try{await fn();}catch(e){if(!disposed)setMessage(String(e.message));}finally{if(!disposed)setWorking(false);}}
    async function reload(){const c=await rpc("settings");if(disposed)return;setDraft(c);applyConfig(c);setMessage(active?"Stop LiveVoice before saving changes.":"Settings loaded. Changes apply on next voice start.");}
    async function saveDraft(){if(active||starting)throw Error("Stop LiveVoice before saving.");const c=await rpc("configureAll",{patch:draft()});if(disposed)return;setDraft(c);modeOverride=null;applyConfig(c);setMessage("Saved successfully. Applies to next voice session.");}
    const controls=el("div");controls.style.cssText="display:flex;flex-wrap:wrap;gap:8px;align-items:center;";
    controls.append(btn("Save settings",saveDraft),btn("Reload",reload),btn("Restore defaults",async()=>{if(active||starting)throw Error("Stop LiveVoice first.");const yes=await ctx.dialogs.select({title:"Reset all LiveVoice settings?",options:[{title:"Cancel",value:"no"},{title:"Reset",value:"yes"}]});if(yes!=="yes")return;const c=await rpc("reset");if(disposed)return;setDraft(c);modeOverride=null;applyConfig(c);setMessage("Defaults restored.");}));
    const statusLine=el("p",{role:"status"});statusLine.style.cssText="margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere;";createEffect(()=>statusLine.textContent=message());
    function control(key,title){
      const typ=typeof defaultsForUI[key];let e;
      if(typ==="boolean"){
        e=el("input",{type:"checkbox","aria-label":title});e.style.cssText="width:18px;height:18px;accent-color:currentColor;";
        e.addEventListener("change",()=>edit(key,e.checked));createEffect(()=>{e.checked=!!draft()?.[key];e.disabled=working()||!draft();});return e;
      }
      if(ENUMS[key]||key==="micDevice"||key==="outputDevice"){
        e=styleControl(el("select",{"aria-label":title}));
        e.addEventListener("change",()=>edit(key,e.value));
        createEffect(()=>{const v=draft()?.[key]??defaultsForUI[key];let options=ENUMS[key]?.map(x=>[x,({cuda:"GPU (CUDA)",cpu:"CPU",parallel:"Parallel (existing policy)",sequential:"Sequential GPU only (experimental)",hybrid:"Hybrid GPU (keep local LLM)",adaptive:"Adaptive GPU (experimental)",resident:"Full Resident GPU (experimental)",auto:"Automatic",inherit:"Inherit policy",headphones:"Headphones",speaker:"Speaker"})[x]||x]);
          if(!options){const kind=key==="micDevice"?"audioinput":"audiooutput";options=[["default","System default"],...devices().filter(d=>d.kind===kind&&d.deviceId&&d.deviceId!=="default").map((d,i)=>[d.deviceId,d.label||kind+" "+(i+1)])];if(!options.some(x=>x[0]===v))options.push([v,"Saved device (not enumerated)"]);}
          e.replaceChildren(...options.map(([value,name])=>el("option",{value,text:name})));e.value=v;e.disabled=working()||!draft();
        });return e;
      }
      if(NUMBERS[key]){const [min,max,step]=NUMBERS[key];e=styleControl(el("input",{type:"number",min,max,step,"aria-label":title}));}
      else if(/Options$|Prompt$|Text$|Instruct$/.test(key))e=styleControl(el("textarea",{rows:2,"aria-label":title}));
      else e=styleControl(el("input",{type:"text","aria-label":title,autocomplete:"off",spellcheck:"false"}));
      e.addEventListener("input",()=>edit(key,key==="remoteProviders"?e.value.split(",").map(x=>x.trim()).filter(Boolean):e.value));
      createEffect(()=>{const v=draft()?.[key];const text=Array.isArray(v)?v.join(","):String(v??"");if(document.activeElement!==e&&e.value!==text)e.value=text;e.disabled=working()||!draft();});
      e.addEventListener("blur",()=>{const v=draft()?.[key];if(Array.isArray(v))e.value=v.join(",");});return e;
    }
    const audioTools=el("div");audioTools.style.cssText="display:flex;flex-wrap:wrap;gap:8px;";
    audioTools.append(btn("Refresh audio devices",async()=>{if(active||starting)throw Error("Stop voice first.");let probe;try{probe=await navigator.mediaDevices.getUserMedia({audio:true,video:false});const ds=await navigator.mediaDevices.enumerateDevices();if(!disposed){setDevices(ds);setMessage("Devices refreshed. Select input/output above, then Save.");}}finally{probe?.getTracks().forEach(t=>t.stop());}}),
      btn("Test saved microphone",async()=>{if(active||starting)throw Error("Stop voice first.");applyConfig(await rpc("settings"));await testMic();}),
      btn("Test saved output",async()=>{if(active||starting)throw Error("Stop voice first.");applyConfig(await rpc("settings"));const context=new (window.AudioContext||window.webkitAudioContext)();try{await configureOutput(context);await context.resume();const o=context.createOscillator(),g=context.createGain();o.frequency.value=440;g.gain.value=.07;o.connect(g);g.connect(context.destination);o.start();o.stop(context.currentTime+.4);await sleep(550);if(!disposed)setMessage("Test tone played via "+activeOutputLabel);}finally{await context.close();}}),
      btn("Preview spoken text (no audio)",async()=>{
        const input=await ctx.dialogs.prompt({title:"Inspect bilingual speech normalization",value:"نسخه ۰.۴.۳ آماده است؛ ۲۵ درصد. ✅ English: 1,234 and 3.14 percent. 🚀"});
        if(typeof input!=="string"||!input.trim())return;
        const result=await rpc("previewText",{input:input.slice(0,400)});
        await ctx.dialogs.alert({title:"LiveVoice speech text",description:result.map(x=>"["+x.language+"] "+x.text).join("\n\n")||"Nothing to speak."});
      }),
      btn("Test saved voice / numbers",async()=>{
        if(active||starting)throw Error("Stop LiveVoice first.");
        const input=await ctx.dialogs.prompt({title:"Test saved TTS voice and numbers",value:"نسخه ۰.۴.۳ آماده است؛ ۱۲۳۴ مگابایت و ۲۵ درصد. ✅ English: version 0.4.3, 1,234 megabytes and 3.14 percent. 🚀"});
        if(typeof input!=="string"||!input.trim())return;
        applyConfig(await rpc("settings"));
        const clips=await rpc("previewTTS",{input:input.slice(0,400)});
        if(!clips.length){setMessage("Nothing to speak (emoji or punctuation only).");return;}
        const context=new (window.AudioContext||window.webkitAudioContext)();
        try{await configureOutput(context);await context.resume();for(const b64 of clips){const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));const buf=await context.decodeAudioData(bytes.buffer);const src=context.createBufferSource();src.buffer=buf;src.connect(context.destination);await new Promise(resolve=>{src.onended=resolve;src.start();});}if(!disposed)setMessage("Voice preview completed. No agent request.");}finally{await context.close();}
      }),
      btn("Engine diagnostics",async()=>{const d=await rpc("diagnostics");await ctx.dialogs.alert({title:"LiveVoice diagnostics (no agent request)",description:JSON.stringify(d,null,2)});}));
    const head=el("div");head.append(controls,statusLine);
    // Keep controls visible at top; no external settings or server configuration modified.
    void reload().catch(e=>{if(!disposed)setMessage(e.message);});
    return createComponent(ui.SettingsLayout,{title:"LiveVoice",description:"Local speech recognition and synthesis. No access to other model processes.",get children(){const rows=GROUPS.map(([title,fields])=>createComponent(ui.SettingsSection,{title,get children(){return fields.map(([key,name,description])=>createComponent(ui.SettingsRow,{id:key,title:name,description,get children(){return control(key,name);}}));}}));rows.splice(2,0,createComponent(ui.SettingsSection,{title:"Device and engine tests",children:audioTools}));return [head,...rows];}});
  }
  async function setting(key,title,choices){if(active)throw Error("Stop LiveVoice first.");const c=await rpc("settings");const v=choices?await ctx.dialogs.select({title,current:c[key],options:choices.map(([value,title])=>({title,value}))}):await ctx.dialogs.prompt({title,value:String(c[key])});if(v===undefined)return;applyConfig(await rpc("configure",{key,value:v}));toast("LiveVoice settings saved",title);}
  function command(id,title,fn){ctx.add(Command,()=>({id,title:"LiveVoice: "+title,run:()=>void Promise.resolve().then(fn).catch(e=>toast("LiveVoice",String(e.message),"error"))}));}
  command("toggle","Start / stop",()=>active?stop():launchVoice());
  command("device","Select CPU / GPU / Auto",()=>setting("backend","Voice processing", [["auto","Auto"],["cpu","CPU"],["cuda","GPU (if free)"]]));
  command("asr","ASR model path",()=>setting("asr","ASR GGUF absolute path"));
  command("tts","TTS model path",()=>setting("tts","TTS GGUF absolute path"));
  command("send","Sending mode",()=>setting("autoSend","Send transcribed speech automatically?",[[false,"Review every transcript (recommended first)"],[true,"Hands-free auto-send"]]));
  command("barge","Interrupt playback",()=>setting("bargeIn","Headphone speech interruption?",[[true,"Enabled (headphones only)"],[false,"Disabled"]]));
  command("echo","Speaker / headphones",()=>setting("echoMode","Echo protection", [["speaker","Speaker (ignore microphone during reply)"],["headphones","Headphones (optional barge-in)"]]));
  command("mute","Skip spoken reply",()=>{if(reply){reply.pipe.mute();label("Agent working");}});
  command("test","Check session API",async()=>{const s=current();if(!s)throw Error("Open a session");const c=s.server.client;const listRows=await list(s);await ctx.dialogs.alert({title:"LiveVoice API check",description:JSON.stringify({provider:composer()?.model()?.providerID,model:composer()?.model()?.modelID,prompt:typeof c.session?.prompt,switchModel:typeof c.session?.switchModel,wait:typeof c.experimental?.session?.wait,messageCount:listRows.length,firstMessageKeys:Object.keys(listRows[0]||{}),firstContentKeys:Object.keys(listRows[0]?.parts?.[0]||listRows[0]?.content?.[0]||{})},null,2)});});
  if(TitlebarItem)ctx.add(TitlebarItem,()=>({id:"livevoice-launch",label:active?status():"Live voice",title:active?"Stop LiveVoice":"Start voice (including empty conversation)",icon:ctx.icons.mic,busy:openingDraft(),run:()=>void launchVoice().catch(e=>toast("LiveVoice",String(e.message),"error"))}));
  ctx.add(ComposerPill,{id:"livevoice",order:100,show:()=>({label:status(),title:active?"Stop LiveVoice":"Start LiveVoice",icon:ctx.icons.mic,tone:active?"success":undefined,run:()=>void (active?stop():start()).catch(fail)})});
  
  const openSettings=()=>{if(SettingsPage&&ctx.ui?.SettingsLayout&&ctx.ui?.SettingsSection&&ctx.ui?.SettingsRow&&ctx.layout?.settings)ctx.layout.settings("livevoice");else void audioDeviceMenu().catch(e=>toast("LiveVoice",e.message,"error"));};
  if(SettingsPage&&ctx.ui?.SettingsLayout&&ctx.ui?.SettingsSection&&ctx.ui?.SettingsRow){
    ctx.add(SettingsPage,{id:"livevoice",icon:ctx.icons.mic,title:"LiveVoice",entries:GROUPS.flatMap(([section,fields])=>fields.map(([id,title])=>({id,title,keywords:section+" audio voice"}))),render:renderSettings});
  }
  ctx.add(ComposerPill,{id:"audio-mode",order:102,show:()=>({label:audioMode()==="headphones"?"Headphone":"Speaker",icon:audioMode()==="headphones"?ctx.icons.headphones:ctx.icons.speaker,title:audioMode()==="headphones"?"Headphones — switch to speaker":"Speaker — switch to headphones",tone:audioMode()==="headphones"?"success":undefined,run:()=>void toggleAudioMode().catch(e=>toast("LiveVoice",e.message,"error"))})});
  ctx.add(ComposerPill,{id:"audio-devices",order:103,show:()=>({label:"Live voice settings",icon:ctx.icons.gear,title:active?"LiveVoice settings · mic "+micDb()+" dBFS":"LiveVoice settings",run:openSettings})});
  if(TitlebarItem){
    ctx.add(TitlebarItem,()=>({
      id:"livevoice-titlebar-mode",
      label:audioMode()==="headphones"?"Headphone":"Speaker",
      icon:audioMode()==="headphones"?ctx.icons.headphones:ctx.icons.speaker,
      title:"Switch audio mode",
      run:()=>void toggleAudioMode().catch(e=>toast("LiveVoice",e.message,"error"))
    }));
    ctx.add(TitlebarItem,()=>({
      id:"livevoice-titlebar-settings",
      label:"Live voice settings",
      icon:ctx.icons.gear,
      title:"LiveVoice settings",
      run:openSettings
    }));
  }
  ctx.add(ComposerPill,{id:"mute-reply",order:101,show:()=>{const p=status();if(!active||!reply||reply.pipe.isMuted()||!p)return undefined;return {label:"Mute reply",title:"Stop audio only",run:()=>{reply?.pipe.mute();label("Agent working");}};}});

  const unmountDraftControls=(()=>{
    if(typeof document==="undefined"||
       typeof MutationObserver==="undefined")return ()=>{};

    const selector='[data-component="new-session"] [data-slot="new-session-composer"]';
    const rows=new Map();

    function button(row,svg,run){
      const b=document.createElement("button");
      const icon=document.createElement("span");
      const text=document.createElement("span");

      b.type="button";
      b.style.cssText="display:inline-flex;align-items:center;gap:6px;padding:4px 8px;min-height:28px;border:1px solid var(--border-weak-base,#8885);border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer;";

      icon.style.cssText="width:16px;height:16px;flex-shrink:0;display:inline-flex;";
      icon.innerHTML=svg;
      icon.setAttribute("aria-hidden","true");

      b.append(icon,text);

      b.addEventListener("click",e=>{
        e.preventDefault();
        e.stopPropagation();
        void Promise.resolve().then(run).catch(e=>
          toast("LiveVoice",String(e.message),"error"));
      });

      row.append(b);
      return {b,icon,text};
    }

    function refresh(){
      const headphones=audioMode()==="headphones";
      const opening=openingDraft();
      const voiceLabel=opening?"Opening…":status();

      for(const {voice,mode} of rows.values()){
        voice.b.disabled=opening;

        if(voice.text.textContent!==voiceLabel)
          voice.text.textContent=voiceLabel;

        const label=headphones?"Headphone":"Speaker";

        if(mode.text.textContent!==label){
          mode.text.textContent=label;
          mode.icon.innerHTML=headphones?
            ICON_HEADPHONES:ICON_SPEAKER;
        }

        mode.b.setAttribute("aria-pressed",String(headphones));
      }
    }

    function scan(){
      for(const [host,item] of rows){
        if(!host.isConnected||
           !host.matches(selector)||
           item.row.parentNode!==host){
          item.row.remove();
          rows.delete(host);
        }
      }

      for(const host of document.querySelectorAll(selector)){
        if(rows.has(host))continue;

        if(host.querySelector(
          '[data-slot="session-plugin-pill"][aria-label="Start LiveVoice"],[data-slot="session-plugin-pill"][aria-label="Stop LiveVoice"]'
        ))continue;

        const row=document.createElement("div");

        row.dataset.livevoiceDraftControls="1";
        row.setAttribute("role","group");
        row.setAttribute("aria-label","LiveVoice");

        row.style.cssText="display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:3px 4px;color:inherit;font-size:12px;position:relative;z-index:10;";

        const mic='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="5.5" y="1.5" width="5" height="8" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5V15"/></svg>';

        const voice=button(row,mic,launchVoice);
        const mode=button(row,ICON_SPEAKER,toggleAudioMode);
        const prefs=button(row,ICON_GEAR,openSettings);

        prefs.text.textContent="Live voice settings";

        voice.b.title="Start or stop LiveVoice";
        mode.b.title="Switch speaker / headphone";
        prefs.b.title="LiveVoice settings";

        rows.set(host,{row,voice,mode});
        host.append(row);
      }

      refresh();
    }

    let frame=0,disposed=false;

    const schedule=()=>{
      if(!disposed&&!frame)
        frame=requestAnimationFrame(()=>{
          frame=0;
          if(!disposed)scan();
        });
    };

    const relevant=n=>n.nodeType===1&&(
      n.matches('[data-component="new-session"],[data-slot="new-session-composer"]')||
      n.querySelector('[data-slot="new-session-composer"]')
    );

    const observer=new MutationObserver(records=>{
      if(records.some(r=>
        r.target.nodeType===1&&r.target.closest(selector)||
        [...r.addedNodes,...r.removedNodes].some(relevant)
      ))schedule();
    });

    observer.observe(document.documentElement,{
      childList:true,
      subtree:true
    });

    createEffect(refresh);
    scan();

    return ()=>{
      disposed=true;
      observer.disconnect();
      if(frame)cancelAnimationFrame(frame);
      for(const {row} of rows.values())row.remove();
      rows.clear();
    };
  })();

  return ()=>{unmountDraftControls();void stop();};

}
exports.default=Plugin.define({os:["linux"],icons:{speaker:ICON_SPEAKER,headphones:ICON_HEADPHONES,gear:ICON_GEAR,mic:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><rect x="5.5" y="1.5" width="5" height="8" rx="2.5"/><path d="M3.3 7.5a4.7 4.7 0 0 0 9.4 0M8 12.2v2.3M5.5 14.5h5"/></svg>'},setup,main});

exports.__test={defaults,normalizeConfig,languageResult,chooseBackend,speechRequest,splitSpeech,speechBuffer,wav16,makeReply,activeSession,waitForAgent,loopbackUrl,activeCount,loadedIDs,releaseIdleModels,backendPolicy,normalizePersianNumbers,faInteger,enInteger,enOrdinal,stripEmoji,voiceLanguage,speechPlan,normalizeSpokenNumbers,sequentialMode,hybridMode,hybridBudget,hybridDecision,hybridCanRetry,residencyMode,residentCPU,residentBudget,residentDecision,residentResourceError,sessionRuntimeConfig,syncSelectedModel,draftRuntimeConfig,sameDraftText,userMessageText};
