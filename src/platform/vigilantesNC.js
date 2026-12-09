const semAcentos=texto=>texto.normalize('NFD').replace(/\p{M}/gu,'');

export function identificarVigilante(valor){
  const texto=String(valor??'').normalize('NFC').trim().replace(/\s+/g,' ');
  const registro=texto.match(/(?:^|[\s,;(/_-])(?:r\.?\s*e\.?|matrícula)\s*[:.#-]?\s*(\d+)\s*\)?[.;]?$/iu);
  const nome=texto.slice(0,registro?.index??texto.length)
    .replace(/^[\s-]*(?:vigilante|vig\.?)(?:\s+|[.:\-–—]+|$)+/iu,'')
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'').trim();
  const chave=semAcentos(nome).toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  if(!chave||['nao informado','nao identificado','sem identificacao','nao se aplica','nao consta','n a','na'].includes(chave)){
    return {nome:'',chave:'',re:''};
  }
  return {nome:nome.toLocaleUpperCase('pt-BR'),chave,re:registro?.[1]??''};
}

const crDe=auditoria=>auditoria.origem.cr_id||auditoria.contrato||auditoria.auditoria;

export function indiceDeVigilantes(auditorias){
  const dados=auditorias.map(auditoria=>{
    const pessoa=identificarVigilante(auditoria.origem.colaborador||
      auditoria.itens.find(nc=>nc.origem.colaborador)?.origem.colaborador);
    const cr=crDe(auditoria);
    return {id:auditoria.auditoria,pessoa,cr};
  });
  const porNomeCr=new Map();
  const registrosPorNome=new Map();
  for(const {pessoa,cr} of dados){
    if(!pessoa.re)continue;
    const chave=JSON.stringify([pessoa.chave,cr]);
    if(!porNomeCr.has(chave))porNomeCr.set(chave,new Set());
    if(!registrosPorNome.has(pessoa.chave))registrosPorNome.set(pessoa.chave,new Set());
    porNomeCr.get(chave).add(pessoa.re);
    registrosPorNome.get(pessoa.chave).add(pessoa.re);
  }
  return new Map(dados.map(({id,pessoa,cr})=>{
    const candidatos=porNomeCr.get(JSON.stringify([pessoa.chave,cr]));
    const re=pessoa.re||(candidatos?.size===1?[...candidatos][0]:'');
    const chave=re?JSON.stringify(['re',re]):JSON.stringify(['nome',pessoa.chave,cr]);
    const distinguir=(registrosPorNome.get(pessoa.chave)?.size??0)>1;
    return [id,{...pessoa,chave,re,distinguir}];
  }));
}
