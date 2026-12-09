import {useState} from 'react';
import {api,messageOf} from '../services/api';
import {Checklist} from './ConsolidadoNC';
import {identificarVigilante} from './vigilantesNC';

const dia=valor=>valor?String(valor).slice(0,10).split('-').reverse().join('/'):'—';

export default function DetalheAuditoria({auditoria,fechar,abrir,enviar}){
 const [tarefas,setTarefas]=useState(null);
 const [erro,setErro]=useState('');
 const [buscando,setBuscando]=useState(false);
 const itens=auditoria.itens;
 const abertas=itens.filter(nc=>nc.presente&&nc.estado!=='Tratada').length;

 async function carregarHistorico(){
   setBuscando(true);setErro('');
   try{
     const {data}=await api.get('/regulatorio/auditorias/'+auditoria.auditoria+'/legado');
     setTarefas(data);
   }catch(e){setErro(messageOf(e));}finally{setBuscando(false);}
 }

 return <section className="nc-detail">
   <header><div><small>Auditoria PF #{auditoria.numero} · {dia(auditoria.origem.execucao)}</small>
     <h2>{identificarVigilante(auditoria.origem.colaborador).nome||'Vigilante não identificado'}</h2><p>{auditoria.contrato}</p></div>
     <button className="button" onClick={fechar}>Fechar</button>
   </header>
   <div className="nc-row-actions">
     <strong>{abertas} NC(s) em aberto · {itens.filter(nc=>nc.estado==='Tratada').length} tratada(s)</strong>
     {enviar&&abertas>0&&<button className="button primary" onClick={()=>enviar(auditoria)}>Enviar link da auditoria</button>}
   </div>
   {itens.length>0&&<ul className="nc-origem-lista">{itens.map(nc=><li key={nc.id}>
     <strong>{nc.pergunta}</strong>
     <p>Resposta: {nc.origem.resposta||'Não'} · {nc.estado}{!nc.presente?' · Fora da origem':''}</p>
     <button className="button" onClick={()=>abrir(nc.id)}>Ver tratativa e evidências</button>
   </li>)}</ul>}
   {(auditoria.origem.tarefas_nc||[]).length>0&&<section>
     <h3>Histórico GPSVISTA</h3>
     {!tarefas&&<button className="button" onClick={carregarHistorico} disabled={buscando}>
       {buscando?'Carregando…':'Consultar tarefas filhas e respostas preservadas'}
     </button>}
     {erro&&<p role="alert">{erro}</p>}
     {tarefas&&<ul className="nc-origem-lista">{tarefas.map(tarefa=><li key={tarefa.numero}>
       <details><summary>#{tarefa.numero} · {tarefa.nome||'NC'} · {tarefa.realizada?'Realizada':'Em aberto na última consulta'}
         {tarefa.arquivada?' · Arquivada':''}</summary>
         <p>Status de origem {tarefa.status} · Prazo {dia(tarefa.prazo)} · Término {dia(tarefa.termino)}</p>
         {tarefa.checklist.map((resposta,i)=><p key={i}><strong>{resposta.pergunta}</strong>{' · '}
           {resposta.fotos?.length?resposta.fotos.map((url,j)=><a key={url} href={url} target="_blank"
             rel="noopener noreferrer">Foto {j+1} </a>):resposta.resposta}</p>)}
       </details>
     </li>)}</ul>}
   </section>}
   <details><summary>Checklist da auditoria e fotos</summary>
     <ChecklistSobDemanda auditoria={auditoria.auditoria}/>
   </details>
 </section>;
}

function ChecklistSobDemanda({auditoria}){
 const [mostrar,setMostrar]=useState(false);
 return mostrar?<Checklist auditoria={auditoria}/>:<button className="button" onClick={()=>setMostrar(true)}>Carregar checklist</button>;
}
