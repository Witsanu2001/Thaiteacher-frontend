import {test} from "node:test";
import assert from "node:assert/strict";
import {monitorDeployment,previousRelease,checkDeployment} from "./deployment-guard.mjs";
const release=(id,version=id)=>({name:`sites/thaiteacher-app/releases/${id}`,version:{name:`sites/thaiteacher-app/versions/${version}`,status:"FINALIZED"}});
function scenario(probe,windowMs=45000){
 let clock=0;let current=release("new");const old=release("old");let restores=0;
 const options={current,previous:old,now:()=>clock,sleep:async ms=>{clock+=ms;},windowMs,getCurrent:async()=>current,probe:async()=>{clock+=100;return probe();},rollback:async version=>{restores++;current=release("restored","old");assert.equal(version,old.version.name);}};
 return {options,restores:()=>restores,setCurrent:value=>{current=value;}};
}
test("healthy deployment is observed through the entire window and never rolled back",async()=>{
 const s=scenario(()=>true);const result=await monitorDeployment(s.options);
 assert.equal(result.status,"healthy");assert.ok(result.checked>1);assert.equal(s.restores(),0);assert.ok(result.elapsedMs>=45000);
});
test("a healthy rollout never starts a browser probe with a truncated final budget",async()=>{
 const s=scenario(()=>true);let calls=0;
 const base=s.options.probe;
 s.options.probe=async remaining=>{assert.ok(remaining>=8000,"final probe received an artificial timeout");calls++;return base();};
 const result=await monitorDeployment(s.options);
 assert.equal(result.status,"healthy");assert.ok(calls>1);assert.equal(s.restores(),0);assert.ok(result.elapsedMs>=45000);
});
test("two health failures restore the retained version and verify it within the target budget",async()=>{
 const s=scenario(()=>{throw new Error("runtime crash");});const result=await monitorDeployment(s.options);
 assert.equal(result.status,"rolled_back");assert.equal(s.restores(),1);assert.match(result.reason,/runtime crash/);assert.ok(result.elapsedMs<60000);
});
test("one temporary health failure does not roll back a recovered deployment",async()=>{
 let calls=0;const s=scenario(()=>{if(++calls===1)throw new Error("temporary timeout");return true;});
 assert.equal((await monitorDeployment(s.options)).status,"healthy");assert.equal(s.restores(),0);
});
test("a newer external deploy or manual rollback prevents rollback of the replacement",async()=>{
 const s=scenario(()=>{s.setCurrent(release("someone-else"));throw new Error("old release failed");});
 assert.equal((await monitorDeployment(s.options)).status,"superseded");assert.equal(s.restores(),0);
});
test("rollback is never reported as successful unless restored release is confirmed",async()=>{
 const s=scenario(()=>{throw new Error("broken");});s.options.rollback=async()=>{};
 await assert.rejects(monitorDeployment(s.options),/not confirmed/);
});
test("rollback selection ignores duplicate releases and unavailable or cross-site versions",()=>{
 const current=release("a","v2"),duplicate=release("b","v2"),previous=release("c","v1");
 assert.equal(previousRelease([current,duplicate,previous]),previous);
 assert.equal(previousRelease([current,{...previous,version:{name:"sites/another/versions/v1",status:"FINALIZED"}}]),undefined);
});
test("health checks reject wrong build IDs rather than treating an HTML fallback as healthy",async()=>{
 const previousFetch=globalThis.fetch;
 globalThis.fetch=async()=>({ok:true,json:async()=>({buildId:"old"})});
 try{await assert.rejects(checkDeployment({buildId:"new",browser:null}),/does not match/);}finally{globalThis.fetch=previousFetch;}
});

test("deployment rejects a missing quota endpoint", async()=>{
 const previousFetch=globalThis.fetch;
 globalThis.fetch=async url=>url.includes("version.json")?{ok:true,json:async()=>({buildId:"new"})}:url.endsWith("export-quotas")?{status:404,json:async()=>({})}:url.endsWith("system/trial")?{status:200,json:async()=>({trialDays:9,monthlyPriceSatang:9900})}:{status:401,json:async()=>({})};
 try{await assert.rejects(checkDeployment({buildId:"new",browser:null}),/export-quotas returned HTTP 404/);}finally{globalThis.fetch=previousFetch;}
});
