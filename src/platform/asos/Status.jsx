import {useEffect,useState} from 'react';

export const etapasBusca=['Entrar no SmartVC','Abrir a tela de ASOs','Baixar a lista de vencidos','Baixar a lista de a vencer em 60 dias','Montar a relação por gerente'];
const hora=v=>new Date(v).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
const duracao=s=>s<60?s+' s':Math.floor(s/60)+' min '+String(s%60).padStart(2,'0')+' s';

// busca: {inicio,fim,etapa,erro,vencidos,aVencer}. lote: última fila de rascunhos ou envios.
export default function Status({busca,lote,children}){
  const [agora,setAgora]=useState(Date.now());
  const buscando=Boolean(busca&&!busca.fim);
  useEffect(()=>{
    if(!buscando)return;
    setAgora(Date.now());
    const id=setInterval(()=>setAgora(Date.now()),1000);
    return()=>clearInterval(id);
  },[buscando]);
  const itens=lote?.rascunhos||[],conta=(...e)=>itens.filter(r=>e.includes(r.estado)).length;
  const naFila=conta('pendente'),atual=itens.find(r=>r.estado==='criando'),conferir=conta('sem_para','incerto','erro');
  const total=itens.length-conta('cancelado'),feitos=total-naFila-(atual?1:0),envio=lote?.modo==='enviar';
  const processando=Boolean(lote?.trabalhando&&(naFila||atual)),parada=naFila>0&&!processando;

  let tipo='livre',titulo='Pronto para buscar',texto='Escolha uma opção abaixo e clique em Buscar no SmartVC.';
  if(buscando){
    tipo='andamento';titulo='Buscando no SmartVC';
    texto=`Tempo: ${duracao(Math.max(0,Math.round((agora-busca.inicio)/1000)))}. Costuma levar cerca de 1 minuto. Deixe esta página aberta.`;
  }else if(processando&&lote.aviso){
    tipo='atencao';titulo=`Pausando: ${feitos} de ${total}`;
    texto=(atual?`Terminando ${atual.gerente}. `:'')+'Os outros ficam guardados até você clicar em Continuar.';
  }else if(processando){
    tipo='andamento';titulo=`${envio?'Enviando e-mails':'Criando rascunhos'}: ${feitos} de ${total}`;
    texto=(atual?`Agora: ${atual.gerente}. `:'')+'Pode fechar a página; o servidor continua.';
  }else if(busca?.erro&&(!lote||new Date(lote.criado_em)<busca.inicio)){
    tipo='erro';titulo='A busca não terminou';texto=busca.erro;
  }else if(busca&&(!lote||new Date(lote.criado_em)<busca.inicio)){
    tipo='ok';titulo='Busca concluída às '+hora(busca.fim);
    texto=`${busca.vencidos} vencidos e ${busca.aVencer} a vencer. Confira a relação abaixo.`+
      (parada?` Há uma fila anterior parada, com ${naFila} item(ns): continue ou cancele antes de criar outra.`:'');
  }else if(parada){
    tipo='atencao';titulo=`${/^Pausado por/.test(lote.aviso||'')?'Fila pausada':'Fila parada'}: faltam ${naFila} de ${total}`;
    texto=(lote.aviso?lote.aviso+' ':'')+'Clique em Continuar para retomar de onde parou.';
  }else if(total>0){
    tipo=conferir?'atencao':'ok';
    titulo=`${envio?'Envio concluído':'Rascunhos concluídos'}: ${conta('pronto','enviado')} de ${total}`;
    texto=conferir?`${conferir} precisa(m) de conferência. Veja a lista no fim da página.`:'Tudo certo.';
  }
  return <section className={'asos-status '+tipo} aria-label="Status">
    <div role="status"><strong>{titulo}</strong>{!buscando&&<p>{texto}</p>}</div>
    {buscando&&<><p>{texto}</p><ol>{etapasBusca.map((nome,i)=>
      <li key={nome} className={i<busca.etapa?'feita':i===busca.etapa?'atual':''}>{i<busca.etapa?'✓ ':''}{nome}{i===busca.etapa?'…':''}</li>)}</ol></>}
    {processando&&<progress value={feitos} max={total} aria-label="Andamento da fila"/>}
    {children}
  </section>;
}
