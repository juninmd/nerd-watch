import{u}from"./main-vche83t3.js";var o=(t,e={})=>fetch(`/api/sources${t}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(e)}),it=(t)=>fetch("/api/sources",{signal:t}).then((e)=>u(e)).then((e)=>e.sources),Pa=(t,e)=>o(`/${t}/settings`,{values:e}).then((r)=>u(r)),Ra=(t)=>o(`/${t}/oauth/start`).then((e)=>u(e)),Ia=(t)=>fetch(`/api/sources/${t}/oauth/status`).then((e)=>u(e)),$a=(t)=>o(`/${t}/oauth/disconnect`).then((e)=>u(e)),Oa=(t,e)=>o(`/${t}/channels`,{input:e}).then((r)=>u(r));
export{it,Pa,Ra,Ia,$a,Oa};

//# debugId=B88FF059D1B6298A64756E2164756E21
//# sourceMappingURL=main-t1xt4h5p.js.map
