import{e,Me,rn,on}from"./main-ay57n125.js";var n=/^[A-Za-z0-9_-]{6,32}$/,i=(r)=>r&&n.test(r)?`https://www.youtube.com/embed/${r}`:null;function Ve({trailerKey:r}){let t=i(r);if(!t)return null;return e(Me,{id:"trailer",tabIndex:-1,depth:"flat",padding:"none",radius:"md",style:{aspectRatio:"16 / 9",overflow:"hidden",marginBottom:"var(--sn-space-5)"},children:e("iframe",{style:{width:"100%",height:"100%",border:"none"},src:t,allowFullScreen:!0,title:"Trailer",sandbox:rn,allow:on,referrerPolicy:"strict-origin-when-cross-origin"})})}
export{Ve};

//# debugId=7D548572ACF38E6364756E2164756E21
//# sourceMappingURL=main-v04j0tp6.js.map
