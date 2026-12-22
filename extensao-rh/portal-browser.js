// Executado no contexto isolado da extensão. A sessão permanece no Portal.
const campos='DS_ID RA_NOME RA_MAT DS_MAT RA_FILIAL DS_FILIAL DS_CR CTT_RES CTT_DESC01 CR RJ_DESC RA_ADMISSA DS_ULTIMO_DIA_TRABALHO_EFETIVO DS_ULT_DIA_TRAB TR_ULTIMO_DIA_TRAB DS_ID_PROCESSO_RESCISAO TR_DESCRICAO CTT_XNDIRE CTT_XNGERE D_E_L_E_T_'.split(' ');
async function consultar({de,ate}){
  if(![de,ate].every(s=>/^\d{8}$/.test(s))||de>ate)throw Error('Período inválido.');
  const data=[],vistos=new Set();
  let total;
  for(let page=1;page<=100;page++){
    const url=new URL('/SRH_DDD/Rescisao/BuscarRescisoesEncerradas',location.origin);
    url.search=new URLSearchParams({_dc:Date.now(),CP:'',TPR:'',W:'',SD:'',SA:'',FD:'',FA:'',RS:'',Cpf:'',DataDe:de,DataAte:ate,FiltroCr:'',IdSrh:'',page});
    const res=await fetch(url,{credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'X-Requested-With':'XMLHttpRequest'},signal:AbortSignal.timeout(45000)});
    if(!res.ok)throw Error('Portal indisponível ou sem permissão. Verifique o acesso a Rescisões Encerradas.');
    const body=await res.json().catch(()=>null);
    if(!Array.isArray(body?.data)||body.success===false)throw Error('O Portal não retornou rescisões válidas. Entre no Portal novamente.');
    const informado=body.total??body.totalCount??body.Total??body.recordsTotal??body.totalRecords;
    if(informado!=null&&/^\d+$/.test(String(informado))){
      if(total!==undefined&&total!==Number(informado))throw Error('O total do Portal mudou durante a leitura. Consulte novamente.');
      total=Number(informado);
    }
    for(const r of body.data){
      const id=String(r.DS_ID);
      if(vistos.has(id))throw Error('O Portal repetiu uma MRH. Reduza o período para evitar dados incompletos.');
      vistos.add(id);
      data.push(Object.fromEntries(campos.map(k=>[k,r[k]])));
    }
    if(data.length>30000)throw Error('Mais de 30.000 registros. Reduza o período.');
    if(!body.data.length||data.length===total){
      if(total!==undefined&&data.length!==total)throw Error('O total não confere com os registros recebidos.');
      return {data};
    }
  }
  throw Error('Limite de páginas atingido. Selecione um período menor.');
}
chrome.runtime.onMessage.addListener((msg,origem,responder)=>{
  if(origem.id!==chrome.runtime.id)return;
  consultar(msg).then(responder).catch(e=>responder({erro:e.name==='Error'?e.message:'Falha na consulta. Confira a conexão, a sessão e o período.'}));
  return true;
});
