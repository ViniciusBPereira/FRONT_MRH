import Relatorio from './Relatorio';
import {useEffect,useState} from 'react';
import {api,messageOf} from '../../services/api';
import {Escolha} from './Comunicar';
const data=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
export default function Caso({id,fluxo,voltar,editar,atualizar}){
  const url='/seguranca/'+id;
  const [c,set]=useState(null),[f,form]=useState({}),[msg,avisar]=useState(''),[busy,esperar]=useState(false);
  async function abrir(preservar=false){
    const {data:d}=await api.get(url);
    set(d);
    if(!preservar)form({saude:d.dados.saude,aplicaveis:[],concluidas:[],...d.tratamento,etapa:d.etapa,revisao:d.revisao});
  }
  useEffect(()=>{abrir().catch(e=>avisar(messageOf(e)));},[id]);
  const carregado=Boolean(c);
  useEffect(()=>{
    if(carregado&&window.location.hash==='#tratativa')
      document.getElementById('tratativa')?.focus();
  },[carregado,id]);
  const emEnvio=c?.alertas.some(a=>['Pendente','Em envio'].includes(a.estado));
  useEffect(()=>{
    if(!emEnvio)return;
    const controller=new AbortController();
    let consultando=false;
    const timer=setInterval(async()=>{
      if(consultando||document.hidden)return;
      consultando=true;
      try{
        const {data:alertas}=await api.get(url+'/alertas',{signal:controller.signal});
        if(controller.signal.aborted)return;
        set(atual=>atual?.id===id?{...atual,alertas}:atual);
        if(!alertas.some(a=>['Pendente','Em envio'].includes(a.estado)))atualizar();
      }catch{ /* A próxima consulta mantém o formulário em edição. */ }
      finally{consultando=false;}
    },5000);
    return ()=>{controller.abort();clearInterval(timer);};
  },[emEnvio,id,url,atualizar]);
  function campo(k){return {value:f[k]||'',onChange:e=>form({...f,[k]:e.target.value})};}
  function marcar(k,item){
    return {checked:f[k].includes(item),onChange:e=>{
      const novo={...f,[k]:e.target.checked?[...f[k],item]:f[k].filter(v=>v!==item)};
      if(k==='aplicaveis'&&!e.target.checked)novo.concluidas=f.concluidas.filter(v=>v!==item);
      if(!novo.concluidas.includes('CAT'))novo.cat='';
      form(novo);
    }};
  }
  async function executar(fn,manter=true){
    esperar(true);avisar('');
    try{await fn();await abrir(manter);atualizar();avisar('Atualizado com sucesso.');}
    catch(e){avisar(messageOf(e));}finally{esperar(false);}
  }
  async function baixar(a){
    try{
      const r=await api.get(url+'/anexos/'+a.id,{responseType:'blob'});
      const href=URL.createObjectURL(r.data),el=document.createElement('a');
      el.href=href;el.download=a.tipo+'.'+a.mime.split('/')[1];el.click();setTimeout(()=>URL.revokeObjectURL(href),30000);
    }catch{avisar('Não foi possível baixar o arquivo.');}
  }
  if(!c)return <><button className="button" onClick={voltar}>Voltar</button><p>{msg||'Carregando…'}</p></>;
  const d=c.dados;
  return <>
    <div className="st-row"><button className="button" onClick={voltar}>← Todas as ocorrências</button><strong>Protocolo #{c.protocolo}</strong><span className="st-pill">{c.etapa}</span><Relatorio caso={c}/></div>
    {msg&&<p className="st-notice" role="status">{msg}</p>}
    <div className="st-columns"><div>
      <section className="st-card"><span className="eyebrow">Relato da liderança</span>
        <h2>{d.colaborador} · {d.matricula}</h2><p>{d.cliente} · CR {d.cr}</p>
        {d.obito==='Sim'&&<p className="st-error">Óbito informado. Verificar CAT imediatamente.</p>}
        <dl>{Object.entries({'Liderança':d.lider+' · '+d.telefone,'Ocorrência':data(c.ocorrido),'Registro':data(c.criado),'Início da jornada':d.inicio,
        'Local':[d.local,d.ponto,d.cidade].filter(Boolean).join(' · '),'O que aconteceu':d.descricao,'Parte atingida':d.parte+' · '+d.lado,
        'Atendimento':d.atendimento,'Situação inicial':d.saude,'Observação':d.observacao,'Testemunhas':d.testemunhas,'Óbito':d.obito,'Motivo da ausência de foto':d.semFoto}).filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </section>
      <section className="st-card"><h2>Alertas ao SSMA</h2>
        {c.alertas.filter(a=>a.canal!=='whatsapp').map(a=><div key={a.canal}><strong>{a.canal==='email'?(d.gerente?'Gerente · '+d.gerente:'E-mail anterior'):'Grupo'} · {a.estado}</strong>
          <p>{a.detalhe||'Acompanhe a conexão da conta.'} · {data(a.atualizado)}</p>
          {editar&&a.estado==='Revisar'&&<button className="button" disabled={busy} onClick={()=>window.confirm('Já conferiu que não foi enviado? Repetir pode duplicar a mensagem.')&&executar(()=>api.post(url+'/reenviar',{canal:a.canal}))}>Solicitar novo envio</button>}</div>)}
        <button className="button" disabled={busy} onClick={()=>abrir(true).catch(e=>avisar(messageOf(e)))}>Consultar status</button>
      </section>
      <section className="st-card"><h2>Fotos e documentos</h2>
        {c.anexos.map(a=><p key={a.id}><button className="button" onClick={()=>baixar(a)}>↓ {a.tipo} · {data(a.criado)}</button></p>)}
        {editar&&<form onSubmit={e=>{e.preventDefault();const el=e.currentTarget;executar(async()=>{await api.post(url+'/anexos',new FormData(el));el.reset();});}}>
          <Escolha label="Tipo de documento" name="tipo" opcoes={fluxo.medidas}/>
          <label>JPG, PNG ou PDF até 8 MB<input type="file" required name="arquivo" accept="image/jpeg,image/png,application/pdf"/></label>
          <button className="button" disabled={busy}>Anexar documento</button>
        </form>}
      </section>
    </div><div>
      <form className="st-card" onSubmit={e=>{e.preventDefault();executar(()=>api.put(url,f),false);}}>
        <h2 id="tratativa" tabIndex={-1} style={{scrollMarginTop:100}}>Tratativa do SSMA</h2>
        <fieldset disabled={!editar||busy}>
          <label>Responsável pela análise<input {...campo('responsavel')}/></label>
          <Escolha label="Etapa" opcoes={fluxo.etapas} {...campo('etapa')}/>
          <Escolha label="Classificação do SSMA" opcoes={fluxo.tipos} required={false} {...campo('tipo')}/>
          <Escolha label="Situação atual" opcoes={fluxo.saudes} {...campo('saude')}/>
          <h3>Plano de ação</h3>
          <p>{f.tipo==='Trajeto'?'Avalie mapa, boletim de ocorrência e registro no SharePoint para casos não classificados.':f.tipo==='Acidente típico'?'Confira depoimento, investigação, parecer, CAT e atividade compatível em caso de restrição.':f.tipo==='Mal súbito'?'Registre o atendimento e avalie a relação com o trabalho.':'Indique as medidas aplicáveis e registre a conclusão de cada uma.'}</p>
          <div className="st-task"><b>Medida</b><b>Aplicável</b><b>Concluída</b></div>
          {fluxo.medidas.map(m=><div key={m} className="st-task">{m}<input aria-label={m+' aplicável'} type="checkbox" {...marcar('aplicaveis',m)}/><input aria-label={m+' concluída'} type="checkbox" disabled={!f.aplicaveis.includes(m)} {...marcar('concluidas',m)}/></div>)}
          {f.concluidas.includes('CAT')&&<label>Emissão da CAT (Brasília)<input type="datetime-local" required {...campo('cat')}/></label>}
          <label>Parecer ou complemento solicitado<textarea maxLength={2500} {...campo('nota')}/></label>
          {editar&&<button className="button primary">Salvar tratativa</button>}
          {msg&&<p role="status">{msg}</p>}
        </fieldset>
      </form>
      <section className="st-card"><h2>Histórico</h2>{[...c.historico].reverse().map((h,i)=><article key={i}><small>{data(h.quando)} · {h.autor||'Liderança'}</small><h3>{h.etapa||h.acao}</h3><p>{[h.tipo,h.saude,h.nota].filter(Boolean).join(' · ')}</p></article>)}<small>{data(c.criado)} · Registro inicial</small></section>
    </div></div>
  </>;
}
