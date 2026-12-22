document.documentElement.setAttribute('data-mrh-rh','1');
window.addEventListener('message',async event=>{
  if(event.source!==window||event.origin!==location.origin||location.pathname!=='/rh')return;
  const {acao,id,de,ate}=event.data||{};
  if(acao!=='rh-mrh-consultar'||typeof id!=='string')return;
  let resultado;
  try{resultado=await chrome.runtime.sendMessage({id,de,ate});}
  catch{resultado={erro:'Recarregue o Portal e o painel do RH após instalar a extensão.'};}
  window.postMessage({acao:'rh-mrh-resultado',id,resultado},location.origin);
});
