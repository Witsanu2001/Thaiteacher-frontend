import {readFile,writeFile} from "node:fs/promises";
import {createSign} from "node:crypto";
import {execFileSync,spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";

export const SITE="thaiteacher-app";
const ORIGIN=`https://${SITE}.web.app`;
const STATE=".deployment-state.json";
const validVersion=name=>new RegExp(`^sites/${SITE}/versions/[A-Za-z0-9_-]+$`).test(name);
export function previousRelease(releases){return releases.slice(1).find(item=>validVersion(item.version?.name)&&item.version.status==="FINALIZED"&&item.version.name!==releases[0]?.version?.name);}
async function token(){
 const key=process.env.FIREBASE_SERVICE_ACCOUNT?JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT):process.env.GOOGLE_APPLICATION_CREDENTIALS?JSON.parse(await readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS,"utf8")):null;
 if(key?.private_key&&key?.client_email){
  const base64=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const now=Math.floor(Date.now()/1000);
  const unsigned=`${base64({alg:"RS256",typ:"JWT"})}.${base64({iss:key.client_email,scope:"https://www.googleapis.com/auth/firebase.hosting",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})}`;
  const assertion=`${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(key.private_key,"base64url")}`;
  const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error(`Google authentication failed (HTTP ${response.status})`);
  const data=await response.json();if(!data.access_token)throw new Error("Missing Google access token");return data.access_token;
 }
 try{return process.platform==="win32"?execFileSync("powershell.exe",["-NoProfile","-Command","& gcloud auth print-access-token --project thaiteacher-app --quiet"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim():execFileSync("gcloud",["auth","print-access-token","--project",SITE,"--quiet"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}).trim();}
 catch{throw new Error("Google credentials unavailable. Authenticate before deploying.");}
}
export async function hostingRequest(accessToken,path,body,timeoutMs=10000){
 const response=await fetch(`https://firebasehosting.googleapis.com/v1beta1/sites/${SITE}/${path}`,{method:body?"POST":"GET",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(Math.max(1,timeoutMs))});
 if(!response.ok){const detail=await response.json().catch(()=>null);throw new Error(`Firebase Hosting HTTP ${response.status}: ${String(detail?.error?.message||"Request failed").slice(0,500)}`);}
 return response.json();
}
export async function checkDeployment({origin=ORIGIN,buildId,browser,remainingMs=8000}){
 const timeout=Math.max(1,Math.min(8000,remainingMs));
 const deadline=Date.now()+timeout;
 const remaining=()=>Math.max(1,deadline-Date.now());
 const options={cache:"no-store",signal:AbortSignal.timeout(timeout)};
 const manifest=await fetch(`${origin}/version.json?check=${Date.now()}`,options);
 if(!manifest.ok||(await manifest.json()).buildId!==buildId)throw new Error("Published build does not match this deployment");
 await Promise.all([
  ["/api/v1/system/trial",200],["/api/v1/users",401],["/api/v1/schools/finance/budget-reports",401],["/api/v1/schools/finance/export-quotas",401],
 ].map(async([path,expected])=>{const response=await fetch(origin+path,options);if(response.status!==expected)throw new Error(`${path} returned HTTP ${response.status}`);const data=await response.json();if(expected===200&&(!Number.isInteger(data.trialDays)||!Number.isInteger(data.monthlyPriceSatang)))throw new Error("Invalid system API response");}));
 const page=await browser.newPage();const errors=[];page.on("pageerror",error=>errors.push(error.message));
 try{
  await page.goto(origin+"/finance/school-finance",{waitUntil:"domcontentloaded",timeout:remaining()});
  await page.waitForFunction(expected=>document.documentElement.dataset.appBuildId===expected&&(document.getElementById("root")?.textContent?.trim().length||0)>30,buildId,{timeout:remaining()});
  if(errors.length)throw new Error(`Frontend runtime error: ${errors[0]}`);
 }finally{await page.close();}
 return true;
}
// Injectable clock/probe keep failure, concurrency and deadline behavior testable
// without publishing or intentionally breaking production.
export async function monitorDeployment({current,previous,getCurrent,rollback,probe,now=Date.now,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),windowMs=45000}){
 if(!validVersion(previous.version?.name)||!validVersion(current.version?.name)||current.version.name===previous.version.name)throw new Error("No distinct retained version available for rollback");
 const started=now();let failures=0;let checked=0;let reason="";
 const remainingBudget=()=>Math.max(1,60000-(now()-started));
 const latestRelease=()=>getCurrent(Math.min(2500,remainingBudget()));
 while(now()-started<windowMs){
  const latest=await latestRelease();
  if(latest?.name!==current.name)return {status:"superseded",checked};
  // Do not turn an otherwise healthy rollout into a failure by starting an
  // eight-second browser probe with only milliseconds left in the window.
  const probeWindow=windowMs-(now()-started);
  if(probeWindow<8000){if(!failures&&probeWindow>0)await sleep(probeWindow);break;}
  try{await probe(Math.max(1,windowMs-(now()-started)));failures=0;checked++;}
  catch(error){failures++;reason=String(error.message||"Health check failed").slice(0,250);console.error(`Deployment health check ${failures}/2 failed: ${reason}`);}
  if(failures>=2){
   const latest=await latestRelease();if(latest?.name!==current.name)return {status:"superseded",checked};
   await rollback(previous.version.name,reason,Math.min(10000,remainingBudget()));
   const restored=await latestRelease();
   if(restored?.version?.name!==previous.version.name)throw new Error("Rollback requested but restored release is not confirmed");
   return {status:"rolled_back",reason,checked,elapsedMs:now()-started};
  }
  const remaining=windowMs-(now()-started);if(remaining>0)await sleep(Math.min(failures?1000:5000,remaining));
 }
 if(failures>0){
  const latest=await latestRelease();if(latest?.name!==current.name)return {status:"superseded",checked};
  await rollback(previous.version.name,reason,Math.min(10000,remainingBudget()));
  const restored=await latestRelease();if(restored?.version?.name!==previous.version.name)throw new Error("Restored release not confirmed");
  return {status:"rolled_back",reason,checked,elapsedMs:now()-started};
 }
 return {status:"healthy",checked,elapsedMs:now()-started};
}
async function main(){
 const command=process.argv[2]||"deploy";
 const accessToken=await token();
 const releases=async(timeoutMs=10000)=>{const response=await hostingRequest(accessToken,"releases?pageSize=30",undefined,timeoutMs);return response.releases||[];};
 if(command==="prepare"){
  const current=(await releases())[0];if(!validVersion(current?.version?.name))throw new Error("No current release to retain; deployment cancelled");
  const manifest=JSON.parse(await readFile("dist/version.json","utf8"));
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(manifest.buildId))throw new Error("Invalid build identifier");
  await writeFile(STATE,JSON.stringify({previous:current,buildId:manifest.buildId,preparedAt:new Date().toISOString()}));
  console.log(`Retained rollback target: ${current.version.name}`);return;
 }
 const {chromium}=await import("@playwright/test");
 const browser=await chromium.launch({channel:"chromium",headless:true});
 let deployCommandFailed=false;
 try{
  if(command==="deploy"){
   const preflight=await browser.newPage();await preflight.close();
   const current=(await releases())[0];if(!validVersion(current?.version?.name))throw new Error("No rollback target; deployment cancelled");
   const manifest=JSON.parse(await readFile("dist/version.json","utf8"));
   if(!/^[A-Za-z0-9_-]{1,100}$/.test(manifest.buildId))throw new Error("Invalid build identifier");
   await writeFile(STATE,JSON.stringify({previous:current,buildId:manifest.buildId,preparedAt:new Date().toISOString()}));
   const args=["deploy","--only","hosting","--project",SITE,"--message",`guarded:${manifest.buildId}`,"--non-interactive"];
   const result=process.platform==="win32"?spawnSync("powershell.exe",["-NoProfile","-Command",`& firebase ${args.join(" ")}`],{stdio:"inherit"}):spawnSync("firebase",args,{stdio:"inherit"});
   if(result.status!==0){deployCommandFailed=true;console.error("Deploy command failed; checking whether this deployment nevertheless became active before deciding recovery.");}
  }else if(command!=="monitor"){throw new Error("Use deploy, prepare, or monitor");}
  const state=JSON.parse(await readFile(STATE,"utf8"));
  const current=(await releases())[0];
  // Never roll back an unrelated release if an external deploy overtook ours.
  if(current?.message!==`guarded:${state.buildId}`)throw new Error("Current release is not owned by this guarded deployment; rollback skipped");
  const result=await monitorDeployment({current,previous:state.previous,getCurrent:async timeoutMs=>(await releases(timeoutMs))[0],probe:remainingMs=>checkDeployment({buildId:state.buildId,browser,remainingMs}),rollback:(version,reason,timeoutMs)=>hostingRequest(accessToken,`releases?versionName=${encodeURIComponent(version)}`,{message:`Auto rollback of ${state.buildId}: ${reason}`},timeoutMs)});
  console.log(JSON.stringify(result));
  await writeFile(STATE,JSON.stringify({...state,result,finishedAt:new Date().toISOString()}));
  if(process.env.GITHUB_STEP_SUMMARY)await import("node:fs/promises").then(fs=>fs.appendFile(process.env.GITHUB_STEP_SUMMARY,`\nDeployment ${state.buildId}: **${result.status}**. Checks: ${result.checked}.\n`));
  if(result.status!=="healthy"||deployCommandFailed)process.exitCode=1;
 }finally{await browser.close();}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))main().catch(error=>{console.error(`Deployment guard: ${error.message}`);process.exitCode=1;});
