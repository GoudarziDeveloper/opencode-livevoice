"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),Module=require("node:module");
const old=Module._load;
const sdk={Plugin:{define:x=>x},Ipc:{define:x=>x},Command:Symbol("Command"),ComposerPill:Symbol("ComposerPill"),SettingsPage:Symbol("SettingsPage"),TitlebarItem:Symbol("TitlebarItem")};
Module._load=function(x,...args){if(x==="@opencode/plugin/gui")return sdk;if(x==="effect")return {Schema:{String:"string"}};if(x==="solid-js")return {createSignal:v=>[()=>v,n=>{v=typeof n==="function"?n(v):n;}],createComponent:(f,p)=>f(p),createEffect:f=>f(),onCleanup:()=>{}};return old.call(this,x,...args);};
const plugin=require("./gui-experimental.cjs"),t=plugin.__test;
Module._load=old;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"livevoice-test-"));
const env={...process.env};process.env.XDG_CONFIG_HOME=tmp;process.env.PATH=tmp+":"+process.env.PATH;
let tests=0;function check(x){tests++;assert.ok(x);}
function equals(a,b){tests++;assert.deepEqual(a,b);}
function throws(f){tests++;assert.throws(f);}
const d=t.defaults(tmp);
equals(t.normalizeConfig({threads:"8",asr:"~/test.gguf"},tmp,true).threads,8);
equals(t.normalizeConfig({asr:"~/test.gguf"},tmp,true).asr,tmp+"/test.gguf");
throws(()=>t.normalizeConfig({threads:0},tmp,true));
throws(()=>t.normalizeConfig({unknown:1},tmp,true));
throws(()=>t.normalizeConfig({asrLanguage:"hi"},tmp,true));
throws(()=>t.normalizeConfig({ttsOptions:'{"language":"hi"}'},tmp,true));
equals(t.normalizeConfig({allowedLanguages:"fa,en,fa de"},tmp,true).allowedLanguages,"fa,en,de");
equals(t.chooseBackend(d,"opencode","asr",5700),"cuda");
equals(t.chooseBackend(d,"unknown","asr",5700),"cpu");
equals(t.chooseBackend({...d,ttsBackend:"auto"},"unknown","tts",5700),"cuda");
equals(t.chooseBackend({...d,backend:"cuda"},"opencode","asr",500),"cpu");
throws(()=>t.chooseBackend({...d,backend:"cuda",cpuFallback:false},"opencode","asr",500));
equals(t.chooseBackend({...d,gpuFreeMiB:0},"opencode","asr",0),"cpu");
equals(t.languageResult({text:"سلام CUDA",language:"Persian"},d).review,false);
equals(t.languageResult({text:"नमस्ते"},d).review,true);
equals(t.languageResult({text:"Test",language:"Hindi"},d).review,true);
equals(t.languageResult({text:"test"}, {...d,strictLanguage:true}).review,true);
equals(t.languageResult({text:"नमस्ते"}, {...d,allowedLanguages:"hi,en"}).review,false);
equals(t.speechRequest("test",{...d,ttsSteps:24,ttsSpeed:1.2}).options.num_inference_steps,24);
equals(t.speechRequest("test",{...d,ttsFamily:"other"}).options,undefined);
check(t.splitSpeech("Hello. ```js\nSECRET_CODE\n``` Done.").join(" ").includes("Done"));
check(!t.splitSpeech("Hello. ```js\nSECRET_CODE\n``` Done.").join(" ").includes("SECRET_CODE"));
const fa={...d,ttsLanguage:"fa"};
equals(t.normalizePersianNumbers("۱۲۳۴ و ٢٥٪ و ۳٫۱۴",fa),"هزار و دویست و سی و چهار و بیست و پنج درصد و سه ممیز یک چهار");
equals(t.normalizePersianNumbers("۱٬۰۲۴، 1,000,000، -12، 12-15",fa),"هزار و بیست و چهار، یک میلیون، منفی دوازده، دوازده تا پانزده");
equals(t.normalizePersianNumbers("نسخه 0.4.2 و 001 و IP 192.168.1.1",fa),"نسخه صفر نقطه چهار نقطه دو و صفر صفر یک و IP صد و نود و دو نقطه صد و شصت و هشت نقطه یک نقطه یک");
equals(t.normalizePersianNumbers("3.14 GB",d),"3.14 GB");
equals(t.normalizePersianNumbers("نسخه 3.14",d),"نسخه سه ممیز یک چهار");
equals(t.normalizePersianNumbers("۱۲۳", {...fa,ttsNormalizeNumbers:false}),"۱۲۳");
equals(t.normalizePersianNumbers("Answer 123", {...fa,ttsLanguage:"en"}),"Answer 123");
equals(t.speechRequest("۱۲۳",fa).input,"صد و بیست و سه");
equals(t.splitSpeech("مقدار 3.14 و نسخه 0.4.2.",true,240).join(" "),"مقدار 3.14 و نسخه 0.4.2.");
equals(t.speechRequest("The answer is 123 and 3.14.",d).input,"The answer is one hundred twenty-three and three point one four.");
equals(t.speechRequest("The answer is 123، OK.",d).language,"en");
equals(t.speechRequest("The answer is 123، OK.",d).input,"The answer is one hundred twenty-three، OK.");
equals(t.speechRequest("پاسخ 123 است.",d).language,"fa");
equals(t.speechRequest("پاسخ 123 است.",d).input,"پاسخ صد و بیست و سه است.");
equals(t.speechRequest("نسخه OpenCode LiveVoice 0.4.3",d).language,"fa");
equals(t.speechRequest("Versions 0.4.3 and 001.",d).input,"Versions zero dot four dot three and zero zero one.");
equals(t.speechRequest("English: ۱٬۲۳۴ and ٢٥٪.",d).input,"English: one thousand two hundred thirty-four and twenty-five percent.");
equals(t.speechRequest("Range -12 and 12–15, 21st.",d).input,"Range minus twelve and twelve to fifteen, twenty-first.");
equals(t.speechRequest("Memory 6GB, price $1, discount 12.5%.",d).input,"Memory six GB, price one dollar, discount twelve point five percent.");
equals(t.speechRequest("Value .5 and -0.5.",d).input,"Value zero point five and minus zero point five.");
equals(t.speechRequest("123",d,"en").input,"one hundred twenty-three");
equals(t.speechRequest("123",d,"fa").input,"صد و بیست و سه");
equals(t.speechRequest("123",d,"en").language,"en");
equals(t.speechRequest("123",d).language,"fa");
equals(t.speechRequest("Test 123",{...d,ttsNormalizeNumbers:false}).input,"Test 123");
equals(t.speechRequest("Test 123",{...d,ttsLanguage:"fa"}).language,"fa");
equals(t.speechRequest("こんにちは 123",{...d,allowedLanguages:"fa,en,ja"}).language,undefined);
equals(t.stripEmoji("سلام 👨‍👩‍👧‍👦 👍🏽 🇮🇷 1️⃣ ✅ 🚀 دنیا"),"سلام دنیا");
equals(t.stripEmoji("می‌روم 😀 و 123"),"می‌روم و 123");
equals(t.stripEmoji("3️⃣ + 4 🧑🏽‍💻"),"+ 4");
equals(t.stripEmoji("✓ Result • 42 ★"),"Result 42");
equals(t.speechRequest("Done ✅ 42 🚀",d).input,"Done forty-two");
equals(t.speechPlan("🚀 ✅ 1️⃣ 🇮🇷",d),[]);
equals(t.speechPlan("سلام 12. English 25%. ✅",d),[{text:"سلام 12.",language:"fa"},{text:"English 25%.",language:"en"}]);
equals(t.speechPlan("English answer: 42, فارسی ۱۲۳.",d),[{text:"English answer: 42,",language:"en"},{text:"فارسی ۱۲۳.",language:"fa"}]);
equals(t.speechPlan("English. 123.",d),[{text:"English. 123.",language:"en"}]);
equals(t.speechPlan("English\nفارسی",d),[{text:"English",language:"en"},{text:"فارسی",language:"fa"}]);
equals(t.speechPlan("3.14",d,"en"),[{text:"3.14",language:"en"}]);
equals(t.speechPlan("The answer is 42 و جواب ۴۲ است.",d),[{text:"The answer is 42",language:"en"},{text:"و جواب ۴۲ است.",language:"fa"}]);
equals(t.speechPlan("فایل manager.py را بررسی کن",d),[{text:"فایل manager.py را بررسی کن",language:"fa"}]);
equals(t.speechPlan("نسخه OpenCode LiveVoice 0.4.3",d),[{text:"نسخه OpenCode LiveVoice 0.4.3",language:"fa"}]);
equals(t.speechRequest("English 42",{...d,ttsInstruct:"Tehrani",ttsEnglishInstruct:"Clear English"}).instruct,"Clear English");
equals(t.speechRequest("English 42",{...d,ttsInstruct:"Tehrani"}).instruct,undefined);
equals(t.speechRequest("فارسی 42",{...d,ttsInstruct:"Tehrani",ttsEnglishInstruct:"Clear English"}).instruct,"Tehrani");

equals(t.speechRequest("Done ✅ 42",{...d,ttsSkipEmoji:false}).input,"Done ✅ forty-two");
equals(t.speechRequest("English 42",{...d,ttsVoiceRef:"/sample.wav",ttsReferenceText:"سلام",ttsSeed:42}).voice_ref,"/sample.wav");
equals(t.speechRequest("English 42",{...d,ttsVoiceRef:"/sample.wav",ttsReferenceText:"سلام",ttsSeed:42}).options.seed,42);

const numChunks=[];const numBuffer=t.speechBuffer(x=>numChunks.push(x));numBuffer.push("این عدد برای تست جملات و دقت صوتی 3.");check(!numChunks.length);numBuffer.push("14 است.");numBuffer.end();check(numChunks.join(" ").includes("3.14"));
check(t.sequentialMode({...d,localVoiceMode:"sequential"},"localai"));
check(!t.sequentialMode({...d,localVoiceMode:"sequential"},"opencode"));
check(!t.sequentialMode(d,"localai"));
const rotated=t.sessionRuntimeConfig({...d,localVoiceMode:"sequential"},"localai");equals([rotated.asrBackend,rotated.ttsBackend,rotated.cpuFallback,rotated.streamReply],["cuda","cuda",false,false]);
const hc={...d,localVoiceMode:"hybrid"};
check(t.hybridMode(hc,"localai"));check(!t.hybridMode(hc,"opencode"));check(!t.hybridMode(hc,"LocalAI"));
check(!t.hybridMode({...hc,remoteProviders:["localai"]},"localai"));check(!t.sequentialMode(hc,"localai"));
equals(t.sessionRuntimeConfig(hc,"localai"),hc);
equals(t.normalizeConfig({localVoiceMode:"hybrid"},tmp,true).localVoiceMode,"hybrid");
const asrBytes=2470000000,ttsBytes=1640000000;
equals(t.residencyMode(d),"");
equals(t.residencyMode({...d,localVoiceMode:"resident"}),"resident");
equals(t.normalizeConfig({localVoiceMode:"adaptive",residentLocalHeadroomMiB:4096,residentKeepWarm:false},tmp,true).residentLocalHeadroomMiB,4096);
throws(()=>t.normalizeConfig({residentLocalHeadroomMiB:-1},tmp,true));
const rc={...d,localVoiceMode:"adaptive"};
check(t.residentBudget(rc,"localai",asrBytes,ttsBytes).requiredMiB>t.residentBudget(rc,"deepseek",asrBytes,ttsBytes).requiredMiB);
equals(t.residentDecision(rc,"localai",16000,asrBytes,ttsBytes).plan,"resident");
equals(t.residentDecision(rc,"localai",0,asrBytes,ttsBytes).plan,"hybrid");
equals(t.residentDecision({...rc,asrBackend:"cpu"},"deepseek",24000,asrBytes,ttsBytes).plan,"hybrid");
check(t.residentResourceError(Error("HTTP 503 insufficient_memory")));
check(!t.residentResourceError(Error("Unsupported OmniVoice Instruct Items")));
check(!t.residentResourceError(Error("HTTP 503 server_busy")));
const aBudget=t.hybridBudget(hc,"asr",asrBytes),tBudget=t.hybridBudget(hc,"tts",ttsBytes);
check(aBudget.requiredMiB>3500);check(tBudget.requiredMiB>2100&&tBudget.requiredMiB<2500);
equals(t.hybridDecision(hc,"asr",2500,asrBytes).backend,"cpu");
equals(t.hybridDecision(hc,"tts",2500,ttsBytes).backend,"cuda");
equals(t.hybridDecision(hc,"asr",5700,asrBytes).backend,"cuda");
equals(t.hybridDecision(hc,"tts",0,ttsBytes).reason,"GPU telemetry unavailable");
equals(t.hybridDecision({...hc,gpuFreeMiB:99999},"tts",2500,ttsBytes).backend,"cuda");
check(t.hybridCanRetry(Error("HTTP 400: CUDA out of memory")));
check(!t.hybridCanRetry(Error("HTTP 500: unsupported OmniVoice Instruct Items")));
check(!t.hybridCanRetry(Error("HTTP 400: bad request")));
const items=[];const sb=t.speechBuffer(x=>items.push(x));sb.push("A sentence long enough to speak now.");check(items.length===1);sb.push(" ```js");sb.push("secret code``` Next.");sb.end();check(!items.join(" ").includes("secret code"));
const wav=t.wav16([new Float32Array(1600)],16000);equals(Buffer.from(wav).subarray(0,4).toString(),"RIFF");
const engineLog=path.join(tmp,"engine-log");
const fake=path.join(tmp,"engine");fs.writeFileSync(fake,`#!/usr/bin/env node
const fs=require("fs"),http=require("http");
if(process.argv.includes("--version")){console.log("mock audio.cpp");process.exit(0);}
const c=JSON.parse(fs.readFileSync(process.argv[process.argv.indexOf("--config")+1]));
fs.appendFileSync(${JSON.stringify(engineLog)},JSON.stringify({pid:process.pid,backend:c.backend,models:c.models.map(x=>x.id),max:c.max_loaded_models,idle:c.idle_unload_ms,reserve:c.min_free_memory_mb})+"\\n");
http.createServer((q,r)=>{if(q.url==="/health"){r.end("ok");return;}let b="";q.on("data",x=>b+=x);q.on("end",()=>{const j=JSON.parse(b);
if(q.url.includes("transcriptions")){if(!c.models.some(m=>m.id==="asr")){r.statusCode=400;r.end("wrong engine model");return;}if(!fs.existsSync(j.audio)||j.options.max_tokens!==512){r.statusCode=400;r.end("invalid test payload");return;}r.setHeader("Content-Type","application/json");r.end(JSON.stringify(j.language==="fa"?{text:"سلام",language:"fa"}:{text:"नमस्ते",language:"hi"}));}
else if(q.url==="/v1/audio/speech"){if(!c.models.some(m=>m.id==="tts")){r.statusCode=400;r.end("wrong engine model");return;}if(j.input==="Unsupported instruction"){r.statusCode=500;r.end("unsupported OmniVoice Instruct Items");return;}if(c.backend==="cuda"&&j.input==="GPU memory error"){r.statusCode=400;r.end("CUDA out of memory");return;}if(c.backend==="cuda"&&j.input!=="GPU preview"){r.statusCode=503;r.end("simulated GPU error");return;}if((j.input.includes("چهل و دو")&&j.language!=="fa")||(j.input.includes("forty-two")&&j.language!=="en")||/✅|🚀/.test(j.input)){r.statusCode=400;r.end("bad bilingual payload");return;}if(j.options.num_inference_steps!==24){r.statusCode=400;r.end("bad options");return;}r.end(Buffer.from("RIFFmock"));}else{r.statusCode=404;r.end();}});}).listen(c.port,c.host);
`,{mode:0o700});
const vramFile=path.join(tmp,"free-vram");fs.writeFileSync(vramFile,"5700");fs.writeFileSync(path.join(tmp,"nvidia-smi"),"#!/bin/sh\ncat "+JSON.stringify(vramFile)+"\n",{mode:0o700});
const model=path.join(tmp,"model.gguf");fs.writeFileSync(model,"GGUF");
let handler;const cleanup=plugin.default.main({provide:(_,h)=>handler=h.call});
const rpc=async(action,extra={},owner="test")=>JSON.parse(await handler(JSON.stringify({action,owner,...extra})));
(async()=>{
  equals((await rpc("settings")).value.allowedLanguages,"fa,en");
  check(!(await rpc("configure",{key:"threads",value:-1})).ok);
  check((await rpc("configureAll",{patch:{engine:fake,asr:model,tts:model,backend:"auto",ttsSteps:24,engineIdleSeconds:0}})).ok);
  const started=await rpc("start",{provider:"opencode"});check(started.ok);equals(started.value.backend,"cuda");
  check(!(await rpc("start",{provider:"opencode"},"other")).ok);
  check(!(await rpc("configure",{key:"threads",value:8})).ok);
  const asr=await rpc("asr",{input:Buffer.from(wav).toString("base64")});check(asr.ok);equals(asr.value.text,"سلام");equals(asr.value.review,false);
  const silent=await rpc("tts",{input:"🚀 ✅ 1️⃣"});check(silent.ok);equals(silent.value,"");equals(silent.backend,"cuda");
  const tts=await rpc("tts",{input:"test"});check(tts.ok);equals(tts.backend,"cpu");equals(Buffer.from(tts.value,"base64").subarray(0,4).toString(),"RIFF");
  check((await rpc("diagnostics")).value.files==="OK");
  check((await rpc("stop")).ok);check(!(await rpc("ping")).ok);
  // Different backends switch serially; no two child engines intentionally resident.
  check((await rpc("configureAll",{patch:{asrBackend:"cuda",ttsBackend:"cpu"}})).ok);
  equals((await rpc("start",{provider:"other"})).value.backend,"cuda");
  equals((await rpc("tts",{input:"test"})).backend,"cpu");check((await rpc("stop")).ok);
  const modelCalls=[];
  await t.syncSelectedModel({session:{switchModel:async x=>{modelCalls.push(x)}}},"ses_x",{providerID:"deepseek",modelID:"chat",variant:"high"});
  equals(modelCalls,[{sessionID:"ses_x",model:{providerID:"deepseek",id:"chat",variant:"high"}}]);
  await assert.rejects(t.syncSelectedModel({session:{}},"ses_x",{providerID:"deepseek",modelID:"chat"}),/unavailable/);tests++;
  await assert.rejects(t.syncSelectedModel({session:{switchModel:async()=>({error:"no"})}},"ses_x",{providerID:"deepseek",modelID:"chat"}),/refused/);tests++;
  // Integration: rotate between mock Unsloth and audio.cpp. No actual model process is touched.
  const http=require("node:http");let localLoaded=true,localActive=0,unloads=0,invalidCancel=false;
  const server=http.createServer((q,r)=>{
    r.setHeader("Content-Type","application/json");
    if(q.url==="/openapi.json"){r.end(JSON.stringify({paths:{"/v1/unload":{post:{}}, "/api/inference/active-generations":{get:{}}},components:{schemas:{Unload:{properties:{force_cancel_active:{},model_path:{}}}}}}));return;}
    if(q.url==="/api/inference/active-generations"){r.end(JSON.stringify({count:localActive}));return;}
    if(q.url==="/api/inference/loaded-models"){r.end(JSON.stringify({data:localLoaded?[{id:"model-A",loaded:true}]:[]}));return;}
    if(q.url==="/v1/unload"){let b="";q.on("data",x=>b+=x);q.on("end",()=>{const j=JSON.parse(b);if(j.force_cancel_active!==false||j.model_path!=="model-A"||localActive){invalidCancel=true;r.statusCode=409;r.end("{}");return;}unloads++;localLoaded=false;fs.writeFileSync(vramFile,"5700");r.end("{}");});return;}
    r.statusCode=404;r.end("{}");
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  try{
    check((await rpc("configureAll",{patch:{localVoiceMode:"sequential",sequentialProviders:"localai",releaseMode:"unsloth",releaseUrl:"http://127.0.0.1:"+server.address().port,releaseModelAllowlist:"model-A",cpuFallback:true,streamReply:true}})).ok);
    fs.writeFileSync(vramFile,"500");
    const seq=await rpc("start",{provider:"localai",modelID:"model-A"});check(seq.ok);equals(seq.value.sequential,true);equals(seq.value.config.cpuFallback,false);equals(seq.value.config.streamReply,false);equals(unloads,1);
    check((await rpc("asr",{input:Buffer.from(wav).toString("base64")})).ok);
    check((await rpc("prepareAgent")).ok);
    equals((await rpc("diagnostics")).value.stage,"agent");
    equals((await rpc("diagnostics")).value.backend,"stopped");
    check(!(await rpc("tts",{input:"GPU preview"})).ok);
    check(!(await rpc("prepareAgent")).ok);
    localLoaded=true;fs.writeFileSync(vramFile,"500");
    check((await rpc("agentFinished")).ok);
    const out=await rpc("tts",{input:"GPU preview"});check(out.ok);equals(out.backend,"cuda");equals(unloads,2);check(!invalidCancel);
    check((await rpc("recordTurn",{metrics:{asrMs:123,agentMs:456,firstAudioMs:789,totalMs:1000,secret:"ignored"}})).ok);
    equals((await rpc("diagnostics")).value.metrics.turn,{mode:"sequential",asrMs:123,agentMs:456,firstAudioMs:789,totalMs:1000});
    check((await rpc("stop")).ok);
    // Disabled release refuses startup rather than silently falling back or touching the model.
    check((await rpc("configure",{key:"releaseMode",value:"off"})).ok);
    check(!(await rpc("start",{provider:"localai",modelID:"model-A"})).ok);
    check((await rpc("configureAll",{patch:{localVoiceMode:"parallel",ttsBackend:"cpu"}})).ok);
    const diagnostic=await rpc("previewText",{input:"سلام 42. ✅ English 42."});check(diagnostic.ok);equals(diagnostic.value,[{language:"fa",text:"سلام چهل و دو."},{language:"en",text:"English forty-two."}]);
    const noSpeech=await rpc("previewTTS",{input:"🚀 ✅ 1️⃣"});check(noSpeech.ok);equals(noSpeech.value,[]);
    const prev=await rpc("previewTTS",{input:"سلام 42. ✅ English 42."});check(prev.ok);equals(prev.value.length,2);equals(prev.backend,"cpu");equals(unloads,2);check(!(await rpc("ping")).ok);
    // Hybrid GPU: realistic sparse GGUF sizes, per-action GPU budget, no external unload.
    const asrModel=path.join(tmp,"asr.gguf"),ttsModel=path.join(tmp,"tts.gguf");
    for(const [f,size] of [[asrModel,asrBytes],[ttsModel,ttsBytes]]){fs.writeFileSync(f,"GGUF");fs.truncateSync(f,size);}
    const engineRuns=()=>fs.readFileSync(engineLog,"utf8").trim().split("\n").map(x=>JSON.parse(x));
    check((await rpc("configureAll",{patch:{localVoiceMode:"hybrid",asr:asrModel,tts:ttsModel,releaseMode:"unsloth",asrBackend:"cpu",ttsBackend:"cpu",localBackend:"cpu",cpuFallback:true,streamReply:true}})).ok);
    fs.writeFileSync(vramFile,"5700");localLoaded=true;
    let n=engineRuns().length;
    const hy=await rpc("start",{provider:"localai",modelID:"model-A"});check(hy.ok);equals(hy.value.hybrid,true);equals(hy.value.sequential,false);equals(hy.value.config.streamReply,true);equals(hy.value.backend,"auto");equals(engineRuns().length,n);equals(unloads,2);
    const audio=Buffer.from(wav).toString("base64");
    equals((await rpc("asr",{input:audio})).backend,"cuda");equals(engineRuns().at(-1).models,["asr"]);
    check((await rpc("prepareAgent")).ok);equals((await rpc("diagnostics")).value.stage,"shared");equals((await rpc("diagnostics")).value.backend,"stopped");
    fs.writeFileSync(vramFile,"2500");localActive=1;
    // TTS may run while agent is active; no agentFinished or release API is needed.
    equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda");equals(engineRuns().at(-1).models,["tts"]);n=engineRuns().length;
    equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda");equals(engineRuns().length,n);
    localActive=0;
    equals((await rpc("asr",{input:audio})).backend,"cpu");equals(engineRuns().at(-1).models,["asr"]);
    let diag=(await rpc("diagnostics")).value;equals(diag.mode,"hybrid");equals(diag.metrics.hybrid.asr.freeMiB,2500);equals(diag.metrics.hybrid.asr.backend,"cpu");
    check((await rpc("prepareAgent")).ok);
    equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda"); // previous ASR CPU selection isn't sticky
    equals((await rpc("tts",{input:"GPU memory error"})).backend,"cpu"); // HTTP 400 OOM is retryable
    diag=(await rpc("diagnostics")).value;equals(diag.metrics.hybrid.tts.backend,"cpu");check(diag.metrics.hybrid.tts.reason.includes("inference failed"));
    fs.writeFileSync(vramFile,"5700");
    equals((await rpc("asr",{input:audio})).backend,"cuda");check((await rpc("prepareAgent")).ok);
    check(!(await rpc("tts",{input:"Unsupported instruction"})).ok);equals((await rpc("diagnostics")).value.backend,"cuda"); // no retry on invalid style
    check((await rpc("recordTurn",{metrics:{asrMs:123,ttsMs:12,totalMs:1000}})).ok);
    diag=(await rpc("diagnostics")).value;equals(diag.metrics.turn.mode,"hybrid");check(diag.comparison.hybrid);equals(unloads,2);check(localLoaded);
    check((await rpc("stop")).ok);equals((await rpc("diagnostics")).value.mode,"hybrid");
    check((await rpc("configure",{key:"cpuFallback",value:false})).ok);
    fs.writeFileSync(vramFile,"0");
    check((await rpc("start",{provider:"localai"})).ok);
    const refused=await rpc("asr",{input:audio});check(!refused.ok);check(refused.error.includes("GPU telemetry unavailable"));equals(unloads,2);
    check((await rpc("stop")).ok);
    // Remote provider retains its prior policy even when local mode is Hybrid.
    check((await rpc("configureAll",{patch:{cpuFallback:true,backend:"auto",asrBackend:"inherit",ttsBackend:"inherit"}})).ok);
    fs.writeFileSync(vramFile,"5700");const remote=await rpc("start",{provider:"deepseek"});check(remote.ok);equals(remote.value.hybrid,false);equals(remote.value.backend,"cuda");equals(engineRuns().at(-1).models,["asr","tts"]);check((await rpc("stop")).ok);equals(unloads,2);
    // Full resident on a large GPU with local LLM. No external API and no audio process restart.
    check((await rpc("configureAll",{patch:{localVoiceMode:"resident",residentLocalHeadroomMiB:2048,residentKeepWarm:true,idleSeconds:1,engineIdleSeconds:1}})).ok);
    fs.writeFileSync(vramFile,"16000");
    n=engineRuns().length;
    check((await rpc("start",{provider:"localai",modelID:"model-A"})).ok);
    equals(engineRuns().length,n);
    equals((await rpc("asr",{input:audio})).backend,"cuda");
    equals(engineRuns().at(-1).max,2);equals(engineRuns().at(-1).idle,0);equals(engineRuns().at(-1).reserve,2560);
    equals(engineRuns().at(-1).models,["asr","tts"]);
    fs.writeFileSync(vramFile,"10000");
    check((await rpc("prepareAgent")).ok);
    equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda");
    await new Promise(r=>setTimeout(r,1200));
    equals((await rpc("asr",{input:audio})).backend,"cuda");
    check((await rpc("prepareAgent")).ok);equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda");
    equals(engineRuns().length,n+1);
    check(!(await rpc("tts",{input:"Unsupported instruction"})).ok);equals(engineRuns().length,n+1);
    diag=(await rpc("diagnostics")).value;equals(diag.mode,"resident");equals(diag.residency,"resident");
    check((await rpc("recordTurn",{metrics:{totalMs:100}})).ok);
    equals((await rpc("diagnostics")).value.metrics.turn.mode,"resident");
    check((await rpc("stop")).ok);equals((await rpc("diagnostics")).value.backend,"stopped");equals(unloads,2);
    // Strict Resident refuses low VRAM instead of silently falling back or unloading the LLM.
    fs.writeFileSync(vramFile,"500");n=engineRuns().length;
    check((await rpc("start",{provider:"localai"})).ok);
    const reject=await rpc("asr",{input:audio});check(!reject.ok);check(reject.error.includes("Full Resident refused"));equals(engineRuns().length,n);
    check((await rpc("stop")).ok);
    // Adaptive on a cloud provider uses no extra local headroom; retained models survive handoff.
    check((await rpc("configureAll",{patch:{localVoiceMode:"adaptive",residentKeepWarm:false,engineIdleSeconds:0,idleSeconds:120}})).ok);
    fs.writeFileSync(vramFile,"16000");n=engineRuns().length;
    check((await rpc("start",{provider:"deepseek"})).ok);
    equals((await rpc("asr",{input:audio})).backend,"cuda");equals(engineRuns().at(-1).max,2);equals(engineRuns().at(-1).idle,120000);equals(engineRuns().at(-1).reserve,512);
    check((await rpc("prepareAgent")).ok);equals((await rpc("tts",{input:"GPU preview"})).backend,"cuda");equals(engineRuns().length,n+1);
    // OOM on the resident engine downgrades once, then per-action CUDA/CPU fallback.
    equals((await rpc("tts",{input:"GPU memory error"})).backend,"cpu");
    diag=(await rpc("diagnostics")).value;equals(diag.mode,"adaptive");equals(diag.residency,"hybrid");check(diag.metrics.residency.downgraded);
    equals(engineRuns().at(-1).max,1);equals(engineRuns().at(-1).models,["tts"]);equals(unloads,2);
    check((await rpc("stop")).ok);
    // Memory pressure before dispatch frees only LiveVoice's engine. No external unload.
    fs.writeFileSync(vramFile,"16000");
    check((await rpc("start",{provider:"localai"})).ok);
    equals((await rpc("asr",{input:audio})).backend,"cuda");
    fs.writeFileSync(vramFile,"500");check((await rpc("prepareAgent")).ok);
    diag=(await rpc("diagnostics")).value;equals(diag.residency,"hybrid");equals(diag.backend,"stopped");
    equals((await rpc("tts",{input:"GPU preview"})).backend,"cpu");equals(unloads,2);check((await rpc("stop")).ok);
    // Unknown telemetry, independent explicit CPU, and refusal when fallback is disabled.
    fs.writeFileSync(vramFile,"0");
    check((await rpc("start",{provider:"localai"})).ok);equals((await rpc("asr",{input:audio})).backend,"cpu");equals((await rpc("diagnostics")).value.residency,"hybrid");check((await rpc("stop")).ok);
    check((await rpc("configureAll",{patch:{cpuFallback:false,asrBackend:"cpu"}})).ok);
    check((await rpc("start",{provider:"localai"})).ok);equals((await rpc("asr",{input:audio})).backend,"cpu");check((await rpc("prepareAgent")).ok);check(!(await rpc("tts",{input:"GPU preview"})).ok);check((await rpc("stop")).ok);
    equals(unloads,2);
    check((await rpc("configureAll",{patch:{cpuFallback:true,asrBackend:"inherit",localVoiceMode:"hybrid",engineIdleSeconds:0}})).ok);
  }finally{await new Promise(resolve=>server.close(resolve));}
  // Verify GUI contribution registration without the actual OpenCode runtime.
  const regs=[];const unmount=plugin.default.setup({main:()=>({call:handler}),add:(kind,v)=>regs.push([kind,v]),sessions:{current:()=>undefined},screen:{current:()=>undefined},icons:{mic:"mic",speaker:"speaker",headphones:"headphones",gear:"gear"},ui:{SettingsLayout:()=>{},SettingsSection:()=>{},SettingsRow:()=>{}},layout:{settings:()=>{}},toast:{show:()=>{}}});
  const page=regs.find(([k])=>k===sdk.SettingsPage);check(page);check(page[1].entries.length>40);equals(regs.find(([k,v])=>v?.id==="audio-mode")[1].show().label,"Speaker");unmount();
  // Simulated clock: 10 minutes of active thinking, then completion, without a long wait call.
  let clock=0, polls=0;
  const outcome=await t.waitForAgent({client:{session:{active:async()=>{polls++;return clock<600000?{ses_test:true}:{};}}},sessionID:"ses_test",alive:()=>true,terminal:()=>null,known:new Set(),list:async()=>[],seconds:900,now:()=>clock,delay:async ms=>{clock+=ms;}});
  equals(outcome,"succeeded");check(clock>=600000);check(polls>250);
  clock=0;await assert.rejects(t.waitForAgent({client:{session:{active:async()=>({ses_test:true})}},sessionID:"ses_test",alive:()=>true,terminal:()=>null,known:new Set(),list:async()=>[],seconds:900,now:()=>clock,delay:async ms=>{clock+=ms;}}),/900 seconds/);tests++;equals(clock,900000);
  clock=0;equals(await t.waitForAgent({client:{session:{active:async()=>{throw Error("temporary network timeout")}}},sessionID:"ses_test",alive:()=>true,terminal:()=>clock>=80000?"succeeded":null,known:new Set(),list:async()=>[],seconds:900,now:()=>clock,delay:async ms=>{clock+=ms;}}),"succeeded");
  equals(t.activeSession({data:{ses_test:{}}},"ses_test"),true);
  equals(t.activeSession({data:{}},"ses_test"),false);
  equals(t.activeCount({active_generations:[]}),0);
  throws(()=>t.activeCount({unknown:true}));throws(()=>t.loopbackUrl("https://example.com"));equals(t.loopbackUrl("http://127.0.0.1:8888"),"http://127.0.0.1:8888");
  let ids=["model-A"],vram=500,called=[];
  let api=async(endpoint,body)=>{called.push([endpoint,body]);if(endpoint.includes("active-generations"))return {active_count:0};if(endpoint.includes("loaded-models"))return {models:ids.map(id=>({id,loaded:true}))};if(endpoint==="/v1/unload"){ids=[];vram=5700;return {};}throw Error("unexpected");};
  const release=await t.releaseIdleModels({api,allowed:["model-A"],alive:()=>true,free:()=>vram,minimum:4500,waitSeconds:15});
  check(release.includes("Unloaded 1"));equals(called.find(x=>x[0]==="/v1/unload")[1],{model_path:"model-A",force_cancel_active:false});
  called=[];await assert.rejects(t.releaseIdleModels({api:async(e)=>{called.push(e);return {active_count:1}},allowed:[],alive:()=>true,free:()=>500,minimum:4500,waitSeconds:15}),/generating/);tests++;check(!called.includes("/v1/unload"));
  check(regs.some(([k,v])=>k===sdk.TitlebarItem&&typeof v==="function"));
  // Draft stage must never unload an external model, change saved config or generate TTS.
  const saved=(await rpc("settings")).value;
  const draftPolicy=t.draftRuntimeConfig(saved);
  equals(draftPolicy.releaseMode,"off");equals(saved.releaseMode,"unsloth");
  equals(t.draftRuntimeConfig({...saved,asrBackend:"cpu"}).asrBackend,"cpu");
  equals(t.sameDraftText("سلام  دنیا","سلام دنیا"),true);
  equals(t.sameDraftText("wrong","سلام"),false);
  equals(t.userMessageText({info:{role:"user"},parts:[{type:"text",text:"سلام"},{type:"file",url:"ignored"}]}),"سلام");
  equals(t.userMessageText({role:"assistant",content:"سلام"}),"");
  fs.writeFileSync(vramFile,"500");
  const dr=await rpc("startDraft");check(dr.ok);equals(dr.value.backend,"auto");
  equals(dr.value.sequential,false);equals(dr.value.hybrid,false);
  equals((await rpc("settings")).value,saved);
  check(!(await rpc("tts",{input:"not allowed"})).ok);
  const draftAudio=await rpc("asr",{input:Buffer.from(wav).toString("base64")});check(draftAudio.ok);equals(draftAudio.backend,"cpu");check((await rpc("stop")).ok);
  // No DOM on unsupported builds -> no project picker or session creation.
  const draftRegs=[],errors=[];let picked=0,created=0;
  const disposeDraft=plugin.default.setup({main:()=>({call:handler}),add:(k,v)=>draftRegs.push([k,v]),sessions:{current:()=>undefined},screen:{current:()=>undefined},servers:{get:()=>({client:{session:{create:async()=>created++}}})},desktop:{pick:async()=>picked++},icons:{mic:"mic",speaker:"speaker",headphones:"headphones",gear:"gear"},toast:{show:e=>errors.push(e)}});
  draftRegs.find(([k])=>k===sdk.TitlebarItem)[1]().run();
  await new Promise(r=>setTimeout(r,30));equals(picked,0);equals(created,0);check(errors.some(e=>e.variant==="error"));disposeDraft();
  // Simulated native draft UI: a recorded utterance follows the selected native session.
  // This is a mock of the host, not a real Electron/Chromium integration test.
  const calls=[],viewRegs=[],uiErrors=[];let routed,proc,submitCount=0,activeElement=null;
  const config={...saved,autoSend:true,readReply:false,echoMode:"speaker",onsetMs:80,preRollMs:100,minSpeechMs:100,silenceMs:200,maxRecordMs:4000};
  const editor={innerText:"",isContentEditable:true,focus(){activeElement=this;}};
  const track={label:"mock mic",addEventListener(){},stop(){}};
  const form={querySelectorAll(q){return q.includes("composer-editor")?[editor]:[];},requestSubmit(){submitCount++;calls.push("native-submit");host.isConnected=false;routed=mounted;}};
  const host={isConnected:true,getClientRects(){return this.isConnected?[{}]:[];},querySelectorAll(){return [form];}};
  const mounted={id:"ses_native",key:"sidecar\nses_native",pending:false,server:{client:{session:{active:async()=>({}),switchModel:async()=>{calls.push("switchModel");},prompt:async()=>{calls.push("duplicate-prompt");}},message:{list:async()=>[{id:"a",role:"assistant",content:"OK"},{id:"u",role:"user",content:"سلام"}]}}}};
  const navDescriptor=Object.getOwnPropertyDescriptor(globalThis,"navigator");
  Object.defineProperty(globalThis,"navigator",{configurable:true,value:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}}});
  globalThis.document={querySelectorAll:()=>host.isConnected?[host]:[],get activeElement(){return activeElement;},getSelection:()=>({removeAllRanges(){},addRange(){}}),createRange:()=>({selectNodeContents(){},collapse(){}}),execCommand:(_,__,text)=>{editor.innerText=text;return true;}};
  globalThis.window={AudioContext:class{constructor(){this.sampleRate=16000;this.destination={};}async resume(){}async close(){}createMediaStreamSource(){return {connect(){},disconnect(){}};}createScriptProcessor(){return proc={connect(){},disconnect(){},onaudioprocess:null};}createGain(){return {gain:{value:0},connect(){},disconnect(){}};}}};
  const mockBridge=async raw=>{const action=JSON.parse(raw).action;calls.push(action);return JSON.stringify(action==="settings"?{ok:true,value:config}:action==="startDraft"||action==="start"?{ok:true,value:{backend:"cpu",config,sequential:false,hybrid:false}}:action==="asr"?{ok:true,value:{text:"سلام",language:"fa",review:false}}:{ok:true});};
  const disposeNative=plugin.default.setup({main:()=>({call:mockBridge}),add:(k,v)=>viewRegs.push([k,v]),sessions:{current:()=>routed},screen:{current:()=>routed?{composer:{model:()=>({providerID:"localai",modelID:"4b"}),quotable:()=>true}}:undefined},desktop:{pick:async()=>{throw Error("picker called");}},icons:{mic:"mic",speaker:"speaker",headphones:"headphones",gear:"gear"},toast:{show:e=>{if(e.variant==="error")uiErrors.push(e.description);}}});
  try{
    viewRegs.find(([k])=>k===sdk.TitlebarItem)[1]().run();
    await new Promise(r=>setTimeout(r,50));check(proc&&proc.onaudioprocess);
    const frame=v=>({inputBuffer:{getChannelData:()=>new Float32Array(2048).fill(v)}});
    for(let i=0;i<8;i++)proc.onaudioprocess(frame(.2));
    for(let i=0;i<4;i++)proc.onaudioprocess(frame(0));
    const deadline=Date.now()+10000;
    while(!calls.includes("start")&&Date.now()<deadline&&!uiErrors.length)await new Promise(r=>setTimeout(r,100));
    equals(uiErrors,[]);equals(submitCount,1);check(calls.includes("start"));
    check(calls.indexOf("stop")<calls.indexOf("native-submit"));check(!calls.includes("duplicate-prompt"));equals(editor.innerText,"سلام");
  }finally{disposeNative();delete globalThis.document;delete globalThis.window;if(navDescriptor)Object.defineProperty(globalThis,"navigator",navDescriptor);else delete globalThis.navigator;}
  console.log("PASS: "+tests+" assertions (mock SDK and audio.cpp; no GPU or real GUI required).");
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{cleanup();fs.rmSync(tmp,{recursive:true,force:true});process.env.XDG_CONFIG_HOME=env.XDG_CONFIG_HOME;process.env.PATH=env.PATH;});
