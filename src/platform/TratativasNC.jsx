import {useEffect,useMemo,useState} from 'react';
import {FiAlertCircle,FiCheckCircle,FiClipboard,FiClock,FiRefreshCw,FiSearch} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import {useAuth} from './Auth';
import {ConsolidadoNC,consolidar} from './ConsolidadoNC';
import {AcompanhamentoAgrupado,agruparRegistrosPorCr,registrosDoAcompanhamento} from './AcompanhamentoNC';
import PainelVigilantesNC,{agruparPorVigilante} from './PainelVigilantesNC';
import {identificarVigilante,indiceDeVigilantes} from './vigilantesNC';
import {ModalNC,EvidenciasNC} from './EvidenciasNC';
import './tratativasNC.css';
import './painelNC.css';

import {CobrancaAuditoriaNC} from './CobrancaAuditoriaNC';
import DetalheAuditoria from './DetalheAuditoriaNC';
import {CarteirasNC} from './CarteirasNC';
import {IndicadoresNC} from './IndicadoresNC';
import AvisosWhatsAppNC from './AvisosWhatsAppNC';

const base='/regulatorio';
const data=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
function faixa(n){
 if(!n.presente)return 'Fora da origem';
 if(n.estado==='Tratada')return 'Finalizada';
 if(n.dias==null)return 'Sem prazo';
 if(n.dias<=0)return 'Em dia';
 if(n.dias<=30)return '1º aviso (1 a 30 dias)';
 if(n.dias<=60)return '2º aviso (31 a 60 dias)';
 if(n.dias<=90)return '3º aviso (61 a 90 dias)';
 return 'Em atraso (mais de 90 dias)';
}
const sla=n=>n.dias==null?'Sem prazo':n.estado==='Tratada'?(n.dias>0?'Fora do prazo':'No prazo'):(n.dias>0?'Atrasada':'Em aberto');
function Detalhe({nc,close,reload,editar}){
 const [form,setForm]=useState({estado:nc.estado,responsavel:nc.responsavel||'',prazo:nc.prazo||'',nota:nc.nota});
 const [pessoas,setPessoas]=useState([]),[historico,setHistorico]=useState([]);
 const [erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[busy,setBusy]=useState(false);
 const endpoint=base+'/'+nc.id;
 const atualizarHistorico=()=>api.get(endpoint+'/historico').then(r=>setHistorico(r.data));
 useEffect(()=>{atualizarHistorico().catch(e=>setErro(messageOf(e)));if(editar)api.get(base+'/responsaveis').then(r=>setPessoas(r.data)).catch(e=>setErro(messageOf(e)));},[nc.id,editar]);
 async function agir(fn){setBusy(true);setErro('');setAviso('');try{await fn();}catch(e){setErro(messageOf(e));}finally{setBusy(false);}}
 function campo(k){return {value:form[k],onChange:e=>setForm({...form,[k]:e.target.value})};}
 return <section className="nc-detail panel"><header><div><small>PF - Auditoria #{nc.numero} · {nc.contrato}</small><h2>{nc.pergunta}</h2></div><button className="button" onClick={close}>Fechar</button></header>
 <p>Auditoria em {data(nc.origem.execucao)} · Supervisor {nc.origem.supervisor||'—'} · Gerente {nc.origem.gerente||'—'}</p>
 <p><strong>Colaborador auditado</strong> · {identificarVigilante(nc.origem.colaborador).nome||'Sem identificação no checklist'}</p>
 {nc.origem.realizada_gps&&<p className="notice success"><strong>Realizada no GPSVISTA</strong> · {data(nc.origem.realizada_gps.termino)} · Tarefa {nc.origem.realizada_gps.tarefas.map(numero=>'#'+numero).join(', ')}</p>}
 <p><b>{faixa(nc)}</b> · SLA {sla(nc)} · {nc.dias>0?nc.dias+' dias após o prazo':'Prazo '+data(nc.prazo)}</p>
 {erro&&<p role="alert" className="notice error">{erro}</p>}{aviso&&<p role="status">{aviso}</p>}
 <form onSubmit={e=>{e.preventDefault();agir(async()=>{await api.patch(endpoint,{...form,versao:nc.versao,responsavel:form.responsavel||null,prazo:form.prazo||null});await reload();await atualizarHistorico();setAviso('Tratativa salva.');});}}>
 <fieldset disabled={!editar||busy||!nc.presente}><div className="nc-fields"><label>Responsável<select {...campo('responsavel')}><option value="">A definir</option>{!pessoas.some(p=>p.id===nc.responsavel)&&nc.responsavel&&<option value={nc.responsavel}>{nc.responsavel_nome}</option>}{pessoas.map(p=><option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
 <label>Prazo da NC<input type="date" {...campo('prazo')}/></label><label>Situação<select {...campo('estado')}>{['Aberta','Em tratativa','Tratada'].map(x=><option key={x}>{x}</option>)}</select></label></div>
 <label>Tratativa ou solução<textarea rows="3" maxLength={5000} {...campo('nota')}/></label>{editar&&nc.presente&&<button className="button primary">Salvar tratativa</button>}</fieldset></form>
 <EvidenciasNC nc={nc} editar={editar}/>
 <h3>Histórico da NC</h3>{historico.length===0?<p>Nenhuma atualização registrada.</p>:historico.map(h=><article key={h.id}><b>{h.tipo}</b> · {h.nome} · {new Date(h.criado).toLocaleString('pt-BR')}<p>{(h.tipo==='Cobrança'||h.tipo==='Cobrança WhatsApp')?[h.detalhe.destino,h.detalhe.resultado,h.detalhe.mensagem].join(' · '):[h.detalhe.estado,'Prazo '+data(h.detalhe.prazo),h.detalhe.nota].filter(Boolean).join(' · ')}</p></article>)}
 </section>;
}
const visoes=[
 ['pessoas','Por vigilante'],['vigilantes','Auditorias por CR'],['pendentes','NCs pendentes'],['tratadas','NCs tratadas'],
 ['gps','Histórico GPSVISTA'],['cr','Indicadores por CR'],['avisos','Avisos automáticos'],['carteiras','Cobrança por carteira']
];
const niveis=[['diretor','Diretor'],['regional','Gerente regional'],['gerente','Gerente'],['supervisor','Supervisor']];
const normalizar=valor=>String(valor??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

export default function TratativasNC(){
 const {can}=useAuth();
 const editar=can('regulatorio','tratar'),cobrar=can('regulatorio','cobrar');
 const [auditorias,setAuditorias]=useState([]),[lista,setLista]=useState([]),[ultima,setUltima]=useState(null);
 const [visao,setVisao]=useState('pessoas'),[page,setPage]=useState(1);
 const [agrupar,setAgrupar]=useState('pessoa');
 const [q,setQ]=useState(''),[inicio,setInicio]=useState(''),[fim,setFim]=useState(''),[gestao,setGestao]=useState({});
 const [soUltima,setSoUltima]=useState(false);
 const [regrasOuro,setRegrasOuro]=useState(null);
 const [id,setId]=useState(null),[auditoriaAberta,setAuditoriaAberta]=useState(null);
 const [cobranca,setCobranca]=useState(null);
 const [busy,setBusy]=useState(false),[erro,setErro]=useState(''),[resumoSync,setResumoSync]=useState('');
 const tamanho=15;

 function abrir(idNc){setAuditoriaAberta(null);setId(idNc);}
 function abrirCobranca(auditoria){setAuditoriaAberta(null);setCobranca(auditoria);}
 function filtrar(setter,valor){setter(valor);setPage(1);}
 function alterarNivel(index,valor){
   filtrar(setGestao,{...Object.fromEntries(niveis.slice(0,index).map(([campo])=>[campo,gestao[campo]])),[niveis[index][0]]:valor});
 }
 async function load(){
   const {data}=await api.get(base);
   setAuditorias(data.auditorias||[]);setLista(data.itens);setUltima(data.ultima);
   setRegrasOuro(data.regrasOuro??null);
 }
 async function atualizar(){
   setErro('');setBusy(true);
   try{await load();}catch(e){setErro(messageOf(e));}finally{setBusy(false);}
 }
 async function sincronizar(){
   setBusy(true);setErro('');setResumoSync('');
   try{
     const {data}=await api.post(base+'/sincronizar',{}, {timeout:240000});
     await load();
     setResumoSync(`${data.copiadas??0} tarefas filhas copiadas. ${data.tratadas??0} baixas novas no painel. ${data.semVinculo??0} tarefas realizadas sem correspondência segura com a pergunta.`);
   }catch(error){setErro(messageOf(error));}finally{setBusy(false);}
 }
 useEffect(()=>{load().catch(e=>setErro(messageOf(e)));},[]);
 const nc=lista.find(n=>n.id===id);
 const termo=normalizar(q);
 const todas=useMemo(()=>consolidar(auditorias,lista).flatMap(g=>g.auditorias),[auditorias,lista]);
 const indice=useMemo(()=>indiceDeVigilantes(todas),[todas]);
 const noPeriodo=todas.filter(a=>{
   const dia=String(a.origem.execucao??'').slice(0,10);
   return (!soUltima||a.origem.mais_recente)&&(!inicio||dia>=inicio)&&(!fim||(dia&&dia<=fim));
 });
 const noEscopo=noPeriodo.filter(a=>niveis.every(([campo])=>!gestao[campo]||(a.origem[campo]||'Não informado')===gestao[campo]));
 const comBusca=noEscopo.filter(a=>!termo||normalizar([
   a.origem.colaborador,indice.get(a.auditoria)?.nome,indice.get(a.auditoria)?.re,a.contrato,a.numero,
   ...a.itens.flatMap(item=>[item.pergunta,item.responsavel_nome]),
   ...(a.origem.tarefas_nc||[]).flatMap(tarefa=>[tarefa.numero,tarefa.nome])
 ].join(' ')).includes(termo));
 const grupos=consolidar(comBusca,comBusca.flatMap(a=>a.itens));
 const pendentes=registrosDoAcompanhamento('pendentes',grupos);
 const tratadas=registrosDoAcompanhamento('tratadas',grupos);
 const historicoGps=registrosDoAcompanhamento('gps',grupos);
 const porPessoa=visao==='pessoas';
 const podeAgrupar=['pendentes','tratadas'].includes(visao);
 const porVigilante=porPessoa||(podeAgrupar&&agrupar==='pessoa');
 const registros=visao==='cr'?grupos:(porPessoa||visao==='vigilantes')?registrosDoAcompanhamento('vigilantes',grupos):
   ({pendentes,tratadas,gps:historicoGps}[visao]??[]);
 const agrupados=visao==='cr'?grupos:porVigilante?agruparPorVigilante(registros,indice):agruparRegistrosPorCr(registros);
 const paginas=Math.max(1,Math.ceil(agrupados.length/tamanho));
 const pagina=Math.min(page,paginas);
 const fatia=agrupados.slice((pagina-1)*tamanho,pagina*tamanho);

 return <div className="nc-page">
   <header className="page-heading nc-acompanhamento-topo">
     <div><h1>Tratativa NC</h1><p>{ultima?'GPSVISTA atualizado em '+new Date(ultima).toLocaleString('pt-BR'):'Aguardando a primeira sincronização do GPSVISTA.'}</p></div>
     <div className="nc-row-actions">
       <button className="button" disabled={busy} onClick={atualizar}><FiRefreshCw/> Atualizar painel</button>
       {editar&&<button className="button primary" disabled={busy} onClick={sincronizar}>Sincronizar GPSVISTA</button>}
     </div>
   </header>
   {erro&&<p role="alert" className="notice error">{erro}</p>}
   {resumoSync&&<p role="status" className="notice success">{resumoSync}</p>}
   <div className="nc-stats nc-resumo-operacional">{[
     ['NCs pendentes',pendentes.length,'pendentes',FiAlertCircle],['NCs tratadas',tratadas.length,'tratadas',FiCheckCircle],
     ['Tarefas filhas no histórico',historicoGps.length,'gps',FiClock],['Auditorias no recorte',comBusca.length,'pessoas',FiClipboard],
   ].map(([rotulo,total,destino,Icon])=><button key={destino} type="button" onClick={()=>filtrar(setVisao,destino)}>
       <span><Icon aria-hidden="true"/> {rotulo}</span><strong>{total.toLocaleString('pt-BR')}</strong>
   </button>)}</div>
   <nav className="nc-acompanhamento-nav" aria-label="Visões da Tratativa NC">
     {visoes.filter(([destino])=>!['carteiras','avisos'].includes(destino)||cobrar).map(([destino,rotulo])=>
       <button className="button" key={destino} aria-pressed={visao===destino} onClick={()=>filtrar(setVisao,destino)}>{rotulo}</button>)}
   </nav>
   <section className="panel nc-list nc-filtros-acompanhamento" aria-label="Filtros do acompanhamento">
     <div className="nc-hierarchy">
       <label><span><FiSearch/> Buscar</span><input value={q} placeholder="Vigilante, CR, auditoria ou tarefa" onChange={e=>filtrar(setQ,e.target.value)}/></label>
       <label>Auditoria de<input type="date" value={inicio} max={fim||undefined} onChange={e=>filtrar(setInicio,e.target.value)}/></label>
       <label>Auditoria até<input type="date" value={fim} min={inicio||undefined} onChange={e=>filtrar(setFim,e.target.value)}/></label>
     </div>
     {inicio&&fim&&inicio>fim&&<p role="alert">A data final deve ser igual ou posterior à inicial.</p>}
     <label className="nc-opcao"><input type="checkbox" checked={soUltima}
       onChange={e=>filtrar(setSoUltima,e.target.checked)}/> Só a última auditoria de cada CR</label>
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
   {nc&&<ModalNC onClose={()=>setId(null)}><Detalhe key={nc.id} nc={nc} close={()=>setId(null)} reload={load} editar={editar}/></ModalNC>}
   {auditoriaAberta&&<ModalNC onClose={()=>setAuditoriaAberta(null)}><DetalheAuditoria auditoria={auditoriaAberta}
     fechar={()=>setAuditoriaAberta(null)} abrir={abrir} enviar={cobrar?abrirCobranca:null}/></ModalNC>}
   {cobranca&&<ModalNC onClose={()=>setCobranca(null)}><CobrancaAuditoriaNC
     auditoria={cobranca} fechar={()=>setCobranca(null)}/></ModalNC>}
   {visao==='avisos'&&cobrar?<AvisosWhatsAppNC auditorias={todas} editar={editar}/>:
     visao==='carteiras'&&cobrar?<CarteirasNC auditorias={comBusca} pendentes={pendentes.map(r=>r.nc)} editar={editar}/>:<>
     {visao==='cr'&&<IndicadoresNC grupos={grupos} regrasOuro={regrasOuro}/>}
     <section className="panel nc-list">
       <div className="nc-title nc-lista-cabecalho">
         <h2>{porPessoa?'Vigilantes auditados':visao==='cr'?'Auditorias por contrato':visoes.find(([chave])=>chave===visao)?.[1]}</h2>
         <span>{agrupados.length} {porVigilante?'grupo(s) por vigilante':'CR(s)'}{visao!=='cr'&&' · '+registros.length+' registro(s)'}</span>
         {podeAgrupar&&<label>Agrupar por<select value={agrupar} onChange={e=>filtrar(setAgrupar,e.target.value)}>
           <option value="pessoa">Vigilante</option><option value="cr">CR</option>
         </select></label>}
       </div>
       {visao==='gps'&&<p>Tarefas filhas preservadas pelo número da auditoria pai.</p>}
       {porPessoa?<PainelVigilantesNC grupos={fatia} abrirAuditoria={setAuditoriaAberta} enviar={cobrar?abrirCobranca:null}/>:
         visao==='cr'?<ConsolidadoNC grupos={fatia} abrir={abrir} faixa={faixa} editar={editar}/>:
         <AcompanhamentoAgrupado visao={visao} grupos={fatia} porVigilante={porVigilante} abrir={abrir} abrirAuditoria={setAuditoriaAberta}
           abrirCobranca={abrirCobranca} cobrar={cobrar} editar={editar}/>}
       {paginas>1&&<footer><span>Página {pagina} de {paginas}</span>
         <button className="button" disabled={pagina<=1} onClick={()=>setPage(pagina-1)}>Anterior</button>
         <button className="button" disabled={pagina>=paginas} onClick={()=>setPage(pagina+1)}>Próxima</button></footer>}
     </section>
   </>}
 </div>;
}
