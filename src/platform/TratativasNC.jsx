import {useEffect,useState} from 'react';
import {FiRefreshCw,FiMail,FiSearch} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import {useAuth} from './Auth';
import {Checklist,ConsolidadoNC,consolidar} from './ConsolidadoNC';
import {AcompanhamentoPorCR,agruparRegistrosPorCr,registrosDoAcompanhamento} from './AcompanhamentoNC';
import {ModalNC,EvidenciasNC} from './EvidenciasNC';
import './tratativasNC.css';
import './painelNC.css';

import {CobrancaWhatsApp} from './CobrancaWhatsApp';
import {CarteirasNC} from './CarteirasNC';
import {IndicadoresNC} from './IndicadoresNC';

const base='/regulatorio';
const data=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
function faixa(n){
 if(!n.presente)return 'Fora da origem';
 if(n.estado==='Tratada')return 'Finalizada';
 if(n.dias==null)return 'Sem prazo';
 if(n.dias<=0)return 'Em dia';
 if(n.dias<=30)return '1º aviso';
 if(n.dias<=60)return '2º aviso';
 if(n.dias<=90)return '3º aviso';
 return 'Em atraso';
}
const sla=n=>n.dias==null?'Sem prazo':n.estado==='Tratada'?(n.dias>0?'Fora do prazo':'No prazo'):(n.dias>0?'Atrasada':'Em aberto');
function Detalhe({nc,close,reload,editar,cobrar,modo}){
 const [form,setForm]=useState({estado:nc.estado,responsavel:nc.responsavel||'',prazo:nc.prazo||'',nota:nc.nota});
 const [pessoas,setPessoas]=useState([]),[historico,setHistorico]=useState([]),[legado,setLegado]=useState(null);
 const [email,setEmail]=useState(modo==='email'),[destino,setDestino]=useState(''),[texto,setTexto]=useState('Solicito a atualização da tratativa e a previsão de conclusão.'),[pedido,setPedido]=useState(()=>crypto.randomUUID());
 const [erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[busy,setBusy]=useState(false);
 const endpoint=base+'/'+nc.id;
 const atualizarHistorico=()=>api.get(endpoint+'/historico').then(r=>setHistorico(r.data));
 useEffect(()=>{atualizarHistorico().catch(e=>setErro(messageOf(e)));if(editar)api.get(base+'/responsaveis').then(r=>setPessoas(r.data)).catch(e=>setErro(messageOf(e)));},[nc.id,editar]);
 async function agir(fn){setBusy(true);setErro('');setAviso('');try{await fn();}catch(e){setErro(messageOf(e));}finally{setBusy(false);}}
 function campo(k){return {value:form[k],onChange:e=>setForm({...form,[k]:e.target.value})};}
 return <section className="nc-detail panel"><header><div><small>PF - Auditoria #{nc.numero} · {nc.contrato}</small><h2>{nc.pergunta}</h2></div><button className="button" onClick={close}>Fechar</button></header>
 <p>Auditoria em {data(nc.origem.execucao)} · Supervisor {nc.origem.supervisor||'—'} · Gerente {nc.origem.gerente||'—'}</p>
 <p><strong>Colaborador auditado</strong> · {nc.origem.colaborador||'Sem identificação no checklist'}</p>
 {nc.origem.realizada_gps&&<p className="notice success"><strong>Realizada no GPSVISTA</strong> · {data(nc.origem.realizada_gps.termino)} · Tarefa {nc.origem.realizada_gps.tarefas.map(numero=>'#'+numero).join(', ')}</p>}
 <p><b>{faixa(nc)}</b> · SLA {sla(nc)} · {nc.dias>0?nc.dias+' dias após o prazo':'Prazo '+data(nc.prazo)}</p>
 {erro&&<p role="alert" className="notice error">{erro}</p>}{aviso&&<p role="status">{aviso}</p>}
 {modo==='tratar'&&<form onSubmit={e=>{e.preventDefault();agir(async()=>{await api.patch(endpoint,{...form,versao:nc.versao,responsavel:form.responsavel||null,prazo:form.prazo||null});await reload();await atualizarHistorico();setAviso('Tratativa salva.');});}}>
 <fieldset disabled={!editar||busy||!nc.presente}><div className="nc-fields"><label>Responsável<select {...campo('responsavel')}><option value="">A definir</option>{!pessoas.some(p=>p.id===nc.responsavel)&&nc.responsavel&&<option value={nc.responsavel}>{nc.responsavel_nome}</option>}{pessoas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
 <label>Prazo da NC<input type="date" {...campo('prazo')}/></label><label>Situação<select {...campo('estado')}>{['Aberta','Em tratativa','Tratada'].map(x=><option key={x}>{x}</option>)}</select></label></div>
 <label>Tratativa ou solução<textarea rows="3" maxLength={5000} {...campo('nota')}/></label>{editar&&nc.presente&&<button className="button primary">Salvar tratativa</button>}</fieldset></form>}
 {modo==='tratar'&&<EvidenciasNC nc={nc} editar={editar}/>}
 {modo==='whatsapp'&&cobrar&&nc.presente&&nc.estado!=='Tratada'&&<CobrancaWhatsApp nc={nc} aoPreparar={atualizarHistorico}/>}
 {modo==='tratar'&&cobrar&&nc.presente&&nc.estado!=='Tratada'&&!email&&<button className="button" onClick={()=>{setEmail(true);setPedido(crypto.randomUUID());}}><FiMail/> Cobrar por e-mail</button>}
 {email&&nc.estado!=='Tratada'&&<form onSubmit={e=>{e.preventDefault();agir(async()=>{try{const r=await api.post(endpoint+'/cobrar',{destino,mensagem:texto,pedido});setAviso(r.data.mensagem);setEmail(false);}finally{await atualizarHistorico();}});}}>
 <fieldset disabled={busy}><label>Destinatário<input type="email" required value={destino} onChange={e=>setDestino(e.target.value)}/></label><label>Mensagem<textarea required maxLength={5000} value={texto} onChange={e=>setTexto(e.target.value)}/></label><button className="button primary">Enviar cobrança</button> <button className="button" type="button" onClick={close}>Cancelar</button></fieldset></form>}
 <h3>Histórico da NC</h3>{historico.length===0?<p>Nenhuma atualização registrada.</p>:historico.map(h=><article key={h.id}><b>{h.tipo}</b> · {h.nome} · {new Date(h.criado).toLocaleString('pt-BR')}<p>{(h.tipo==='Cobrança'||h.tipo==='Cobrança WhatsApp')?[h.detalhe.destino,h.detalhe.resultado,h.detalhe.mensagem].join(' · '):[h.detalhe.estado,'Prazo '+data(h.detalhe.prazo),h.detalhe.nota].filter(Boolean).join(' · ')}</p></article>)}
 <button className="button" disabled={busy} onClick={()=>agir(async()=>setLegado((await api.get(endpoint+'/legado')).data))}>Consultar tarefas antigas desta auditoria</button>
 {legado&&(!legado.length?<p>Nenhuma tarefa filha encontrada.</p>:legado.map(t=><details key={t.numero}><summary>#{t.numero} · {t.nome} · {t.status}</summary><p>Prazo {data(t.prazo)} · Término {data(t.terminoreal)} · SLA {t.sla} · {faixa({presente:true,estado:(t.realizada??t.status==='FINALIZADA')?'Tratada':'Aberta',dias:t.dias})}</p>{t.checklist.map((r,i)=><p key={i}><b>{r.pergunta}</b> · {r.fotos?.length?r.fotos.map((url,j)=><a key={url} href={url} target="_blank" rel="noopener noreferrer"> Abrir foto {j+1} </a>):r.resposta}</p>)}</details>))}
 </section>;
}
const visoes=[
 ['pendentes','Pendentes'],['tratadas','Tratadas'],['gps','Histórico GPSVISTA'],
 ['vigilantes','Vigilantes'],['cr','Por CR'],['carteiras','Cobrança por carteira']
];
const niveis=[['diretor','Diretor'],['regional','Gerente regional'],['gerente','Gerente'],['supervisor','Supervisor']];
const normalizar=valor=>String(valor??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export default function TratativasNC(){
 const {can}=useAuth();
 const editar=can('regulatorio','tratar'),cobrar=can('regulatorio','cobrar');
 const [auditorias,setAuditorias]=useState([]),[lista,setLista]=useState([]),[ultima,setUltima]=useState(null);
 const [visao,setVisao]=useState('pendentes'),[page,setPage]=useState(1);
 const [q,setQ]=useState(''),[inicio,setInicio]=useState(''),[fim,setFim]=useState(''),[gestao,setGestao]=useState({});
 const [id,setId]=useState(null),[modo,setModo]=useState('tratar'),[auditoriaAberta,setAuditoriaAberta]=useState(null);
 const [busy,setBusy]=useState(false),[erro,setErro]=useState(''),[resumoSync,setResumoSync]=useState('');
 const tamanho=15;

 function abrir(idNc,acao){setModo(acao);setId(idNc);}
 function filtrar(setter,valor){setter(valor);setPage(1);}
 function alterarNivel(index,valor){
   filtrar(setGestao,{...Object.fromEntries(niveis.slice(0,index).map(([campo])=>[campo,gestao[campo]])),[niveis[index][0]]:valor});
 }
 async function load(){
   const {data}=await api.get(base);
   setAuditorias(data.auditorias||[]);setLista(data.itens);setUltima(data.ultima);
 }
 async function sincronizar(){
   setBusy(true);setErro('');setResumoSync('');
   try{
     const {data}=await api.post(base+'/sincronizar',{}, {timeout:240000});
     await load();
     setResumoSync(`${data.realizadas??data.tratadas??0} NCs vinculadas a tarefas realizadas. ${data.tratadas??0} baixas novas no painel.`);
   }catch(error){setErro(messageOf(error));}finally{setBusy(false);}
 }
 useEffect(()=>{load().catch(e=>setErro(messageOf(e)));},[]);
 const nc=lista.find(n=>n.id===id);
 const termo=normalizar(q);
 const todas=consolidar(auditorias,lista).flatMap(g=>g.auditorias);
 const noPeriodo=todas.filter(a=>{
   const dia=String(a.origem.execucao??'').slice(0,10);
   return (!inicio||dia>=inicio)&&(!fim||(dia&&dia<=fim));
 });
 const noEscopo=noPeriodo.filter(a=>niveis.every(([campo])=>!gestao[campo]||(a.origem[campo]||'Não informado')===gestao[campo]));
 const comBusca=noEscopo.filter(a=>!termo||normalizar([
   a.origem.colaborador,a.contrato,a.numero,
   ...a.itens.flatMap(item=>[item.pergunta,item.responsavel_nome]),
   ...(a.origem.tarefas_nc||[]).flatMap(tarefa=>[tarefa.numero,tarefa.nome])
 ].join(' ')).includes(termo));
 const grupos=consolidar(comBusca,comBusca.flatMap(a=>a.itens));
 const pendentes=registrosDoAcompanhamento('pendentes',grupos);
 const tratadas=registrosDoAcompanhamento('tratadas',grupos);
 const historicoGps=registrosDoAcompanhamento('gps',grupos);
 const registros=visao==='cr'?grupos:visao==='vigilantes'?registrosDoAcompanhamento(visao,grupos):
   ({pendentes,tratadas,gps:historicoGps}[visao]??[]);
 const porCr=visao==='cr'?grupos:agruparRegistrosPorCr(registros);
 const paginas=Math.max(1,Math.ceil(porCr.length/tamanho));
 const pagina=Math.min(page,paginas);
 const fatia=porCr.slice((pagina-1)*tamanho,pagina*tamanho);

 return <div className="nc-page">
   <header className="page-heading nc-acompanhamento-topo">
     <div><h1>Tratativa NC</h1><p>{ultima?'GPSVISTA atualizado em '+new Date(ultima).toLocaleString('pt-BR'):'Aguardando a primeira sincronização do GPSVISTA.'}</p></div>
     {editar&&<button className="button primary" disabled={busy} onClick={sincronizar}><FiRefreshCw/> {busy?'Sincronizando…':'Sincronizar GPSVISTA'}</button>}
   </header>
   {erro&&<p role="alert" className="notice error">{erro}</p>}
   {resumoSync&&<p role="status" className="notice success">{resumoSync}</p>}
   <div className="nc-stats nc-resumo-operacional">{[
     ['Pendentes',pendentes.length,'pendentes'],['Tratadas no painel',tratadas.length,'tratadas'],
     ['Tarefas realizadas na GPS',historicoGps.length,'gps'],['Auditorias no recorte',comBusca.length,'vigilantes'],
   ].map(([rotulo,total,destino])=><button key={destino} type="button" onClick={()=>filtrar(setVisao,destino)}>
       <span>{rotulo}</span><strong>{total.toLocaleString('pt-BR')}</strong>
   </button>)}</div>
   <nav className="nc-acompanhamento-nav" aria-label="Visões da Tratativa NC">
     {visoes.filter(([destino])=>destino!=='carteiras'||cobrar).map(([destino,rotulo])=>
       <button className="button" key={destino} aria-pressed={visao===destino} onClick={()=>filtrar(setVisao,destino)}>{rotulo}</button>)}
   </nav>
   <section className="panel nc-list nc-filtros-acompanhamento" aria-label="Filtros do acompanhamento">
     <div className="nc-hierarchy">
       <label><span><FiSearch/> Buscar</span><input value={q} placeholder="Vigilante, CR, auditoria ou tarefa" onChange={e=>filtrar(setQ,e.target.value)}/></label>
       <label>Auditoria de<input type="date" value={inicio} max={fim||undefined} onChange={e=>filtrar(setInicio,e.target.value)}/></label>
       <label>Auditoria até<input type="date" value={fim} min={inicio||undefined} onChange={e=>filtrar(setFim,e.target.value)}/></label>
     </div>
     {inicio&&fim&&inicio>fim&&<p role="alert">A data final deve ser igual ou posterior à inicial.</p>}
     <details open={Object.values(gestao).some(Boolean)||undefined}>
       <summary>Diretoria e supervisão</summary>
       <div className="nc-hierarchy">{niveis.map(([campo,titulo],index)=>{
         const anteriores=niveis.slice(0,index);
         const opcoes=[...new Set(noPeriodo.filter(a=>anteriores.every(([anterior])=>!gestao[anterior]||
           (a.origem[anterior]||'Não informado')===gestao[anterior])).map(a=>a.origem[campo]||'Não informado'))]
           .sort((a,b)=>a.localeCompare(b,'pt-BR'));
         return <label key={campo}>{titulo}<select value={gestao[campo]||''} onChange={e=>alterarNivel(index,e.target.value)}>
           <option value="">Todos</option>{opcoes.map(opcao=><option key={opcao}>{opcao}</option>)}
         </select></label>;
       })}</div>
     </details>
   </section>
   {nc&&<ModalNC onClose={()=>setId(null)}><Detalhe key={nc.id} nc={nc} modo={modo} close={()=>setId(null)} reload={load} editar={editar} cobrar={cobrar}/></ModalNC>}
   {auditoriaAberta&&<ModalNC onClose={()=>setAuditoriaAberta(null)}><section className="nc-detail">
     <header><div><small>{auditoriaAberta.contrato}</small><h2>Auditoria PF #{auditoriaAberta.numero}</h2></div>
       <button className="button" onClick={()=>setAuditoriaAberta(null)}>Fechar</button></header>
     <p><strong>Vigilante auditado</strong> · {auditoriaAberta.origem.colaborador||'Não identificado'} · {data(auditoriaAberta.origem.execucao)}</p>
     <h3>Tarefas de NC vinculadas</h3>
     {(auditoriaAberta.origem.tarefas_nc||[]).length?<ul>{auditoriaAberta.origem.tarefas_nc.map(tarefa=>
       <li key={tarefa.numero}>#{tarefa.numero} · {tarefa.nome||'NC'} · {tarefa.status} · {data(tarefa.termino)}</li>)}</ul>:
       <p>Nenhuma tarefa filha no histórico sincronizado.</p>}
     <h3>Checklist e evidências</h3><Checklist auditoria={auditoriaAberta.auditoria}/>
   </section></ModalNC>}
   {visao==='carteiras'&&cobrar?<CarteirasNC auditorias={comBusca} pendentes={pendentes.map(r=>r.nc)} editar={editar}/>:<>
     {visao==='cr'&&<IndicadoresNC grupos={grupos}/>}
     <section className="panel nc-list">
       <div className="nc-title"><h2>{visoes.find(([chave])=>chave===visao)?.[1]}</h2><span>{porCr.length} CR(s){visao!=='cr'&&' · '+registros.length+' registro(s)'}</span></div>
       {visao==='gps'&&<p>Tarefas realizadas na GPSVISTA vinculadas pelo número da auditoria pai.</p>}
       {visao==='vigilantes'&&<p>O resultado corresponde ao checklist de cada auditoria.</p>}
       {visao==='cr'?<ConsolidadoNC grupos={fatia} abrir={abrir} faixa={faixa} editar={editar} cobrar={cobrar}/>:
         <AcompanhamentoPorCR visao={visao} grupos={fatia} abrir={abrir} abrirAuditoria={setAuditoriaAberta} cobrar={cobrar} editar={editar}/>}
       {paginas>1&&<footer><span>Página {pagina} de {paginas}</span>
         <button className="button" disabled={pagina<=1} onClick={()=>setPage(pagina-1)}>Anterior</button>
         <button className="button" disabled={pagina>=paginas} onClick={()=>setPage(pagina+1)}>Próxima</button></footer>}
     </section>
   </>}
 </div>;
}
