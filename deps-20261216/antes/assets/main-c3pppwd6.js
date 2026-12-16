import{Qe}from"./main-vrxexv64.js";import{Ca,rt}from"./main-h8mc9re7.js";var $o=[{key:"movie",label:"Filmes"},{key:"series",label:"Séries"},{key:"anime",label:"Animes"},{key:"tv",label:"Canais de TV"},{key:"channel",label:"Canais"}],n="nw.hide.rules",t={genres:[],types:[]},at=()=>{try{let e=JSON.parse(localStorage.getItem(n)??"null");if(!e||typeof e!=="object")return t;return{genres:rt(Qe(e.genres).join(",")),types:Qe(e.types)}}catch{return t}},Oo=(e)=>{try{localStorage.setItem(n,JSON.stringify(e))}catch{}},zo=(e,s)=>!!e?.some((r)=>s.genres.includes(Ca(r))),Bo=(e,s)=>s.types.includes(e);
export{$o,at,Oo,zo,Bo};

//# debugId=466C3ABF10E2537964756E2164756E21
//# sourceMappingURL=main-c3pppwd6.js.map
