import{l,n}from"./main-vche83t3.js";var Q=(d,e)=>{let[u,a]=n(0),[o,t]=n({key:e,data:null,error:!1}),c=`${e}#${u}`;l(()=>{let r=!0;return d().then((i)=>r&&t({key:e,data:i,error:!1})).catch(()=>r&&t({key:e,data:null,error:!0})),()=>{r=!1}},[c]);let s=o.key===e?o:{data:null,error:!1};return{data:s.data,error:s.error,reload:()=>a((r)=>r+1),retry:()=>{t({key:e,data:null,error:!1}),a((r)=>r+1)}}};
export{Q};

//# debugId=CF35060B16CDCB5364756E2164756E21
//# sourceMappingURL=main-z1e0x7mr.js.map
