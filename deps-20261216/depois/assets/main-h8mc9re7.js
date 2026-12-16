var Ca=(t)=>t.normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("pt-BR"),e=(t)=>{let n=[];for(let o of t){if(typeof o!=="string")continue;let r=Ca(o);if(!r||r.length>32||n.includes(r))continue;if(n.push(r),n.length===20)break}return n},rt=(t)=>e(t.split(",")),Le=(t)=>{if(!t)return[];try{let n=JSON.parse(t);return Array.isArray(n)?e(n):[]}catch{return[]}};
export{Ca,rt,Le};

//# debugId=64CC0023053762DA64756E2164756E21
//# sourceMappingURL=main-h8mc9re7.js.map
