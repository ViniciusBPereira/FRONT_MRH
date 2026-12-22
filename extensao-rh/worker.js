chrome.runtime.onMessage.addListener((msg,origem,responder)=>{
  if(!origem.tab||origem.frameId!==0||new URL(origem.url).origin!=='https://projetosqualidade.site'||new URL(origem.url).pathname!=='/rh')return;
  (async()=>{
    const abas=await chrome.tabs.query({url:'https://portal.gpssa.com.br/*'});
    if(!abas.length)return {erro:'Abra o Portal GPS neste navegador e entre antes de sincronizar.'};
    if(abas.length>1)return {erro:'Mantenha uma única aba do Portal GPS aberta para identificar a sessão correta.'};
    return chrome.tabs.sendMessage(abas[0].id,{de:msg.de,ate:msg.ate},{frameId:0});
  })().then(responder).catch(()=>responder({erro:'Atualize a aba do Portal e tente novamente.'}));
  return true;
});
