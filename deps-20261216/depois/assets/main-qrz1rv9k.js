import{e,o,i,m,Fn}from"./main-vche83t3.js";function ke({label:r="voltar",fallback:n="/"}){return e(o,{variant:"ghost",size:"sm",iconStart:e(i,{name:"back",size:"sm"}),onClick:()=>{if(Fn(history.state))history.back();else m(n)},children:r})}function Y({href:r,label:n,useHistory:a=!1}){return e(o,{variant:"ghost",size:"sm",href:r,onClick:(t)=>{if(!a||!Fn(history.state)||t.button!==0||t.metaKey||t.ctrlKey||t.shiftKey||t.altKey)return;t.preventDefault(),history.back()},iconStart:e(i,{name:"back",size:"sm"}),children:n})}
export{ke,Y};

//# debugId=04065C262184A19D64756E2164756E21
//# sourceMappingURL=main-qrz1rv9k.js.map
