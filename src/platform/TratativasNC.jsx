import {useEffect,useState} from 'react';
import {FiRefreshCw,FiMail,FiSearch} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import {useAuth} from './Auth';
import {NavLink} from 'react-router-dom';
import {ConsolidadoNC,consolidar} from './ConsolidadoNC';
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
export default function TratativasNC(){
 const {can}=useAuth();const editar=can('regulatorio','tratar'),cobrar=can('regulatorio','cobrar');
 const [auditorias,setAuditorias]=useState([]),[lista,setLista]=useState([]),[ultima,setUltima]=useState(null),[q,setQ]=useState(''),[f,setF]=useState('Todas'),[id,setId]=useState(null),[busy,setBusy]=useState(false),[erro,setErro]=useState(''),[page,setPage]=useState(1);
 const [resumoSync,setResumoSync]=useState('');
 const [somenteGps,setSomenteGps]=useState(false);
 const [periodo,setPeriodo]=useState('recentes'),[gestao,setGestao]=useState({}),[modo,setModo]=useState('tratar');
 const niveis=[['diretor','Diretor'],['regional','Gerente regional'],['gerente','Gerente'],['supervisor','Supervisor']];
 function abrir(id,acao){setModo(acao);setId(id);}
 function alterarNivel(index,valor){setGestao({...Object.fromEntries(niveis.slice(0,index).map(([k])=>[k,gestao[k]])),[niveis[index][0]]:valor});setPage(1);}
 async function load(){const {data}=await api.get(base);setAuditorias(data.auditorias||[]);setLista(data.itens);setUltima(data.ultima);}
 useEffect(()=>{load().catch(e=>setErro(messageOf(e)));},[]);
 const nc=lista.find(n=>n.id===id);
 const [inicio,setInicio]=useState(''),[fim,setFim]=useState(''),[colaborador,setColaborador]=useState('');
 function alterarFiltro(setter,valor){
   setter(valor);setPage(1);
   if(valor)setPeriodo('todas');
 }
 const normalizar=valor=>String(valor??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function corresponde(origem){
   const dia=String(origem.execucao??'').slice(0,10);
   return (!inicio||dia>=inicio)&&(!fim||(dia&&dia<=fim))&&normalizar(origem.colaborador).includes(normalizar(colaborador));
 }
 const gestaoCorresponde=origem=>niveis.every(([campo])=>!gestao[campo]||(origem[campo]||'Não informado')===gestao[campo]);
 const recentes=periodo==='recentes';
 const baseNC=lista.filter(n=>corresponde(n.origem)&&(!recentes||(n.presente&&n.origem.mais_recente))&&
   (!somenteGps||n.presente&&n.origem.realizada_gps));
 const auditoriasComBaixa=somenteGps?new Set(baseNC.map(n=>n.auditoria)):null;
 const baseAuditorias=auditorias.filter(a=>corresponde(a.origem)&&(!recentes||a.origem.mais_recente)&&
   (!auditoriasComBaixa||auditoriasComBaixa.has(a.auditoria)));
 const escopo=consolidar(baseAuditorias,baseNC).flatMap(g=>g.auditorias);
 const selecionados=consolidar(baseAuditorias.filter(a=>gestaoCorresponde(a.origem)),baseNC.filter(n=>gestaoCorresponde(n.origem)));
 if(somenteGps){
   const pendenciasPorAuditoria=new Map();
   for(const item of lista){
     if(item.presente&&item.estado!=='Tratada')pendenciasPorAuditoria.set(item.auditoria,(pendenciasPorAuditoria.get(item.auditoria)||0)+1);
   }
   for(const grupo of selecionados){
     for(const auditoria of grupo.auditorias)auditoria.pendenciasTotal=pendenciasPorAuditoria.get(auditoria.auditoria)||0;
     grupo.abertas=grupo.ultima.pendenciasTotal;
   }
 }
 const termo=q.trim().toLowerCase();
 const grupos=selecionados.filter(g=>{
  if(f==='Conforme'&&g.abertas||f==='NC abertas'&&!g.abertas)return false;
  return !termo||g.auditorias.some(a=>[a.contrato,a.numero,...a.itens.flatMap(n=>[
    n.pergunta,n.responsavel_nome,...(n.origem.realizada_gps?.tarefas||[])
  ])].join(' ').toLowerCase().includes(termo));
 });
 const pendentes=grupos.flatMap(g=>g.auditorias.flatMap(a=>a.itens)).filter(n=>n.presente&&n.estado!=='Tratada');
 const paginas=Math.max(1,Math.ceil(grupos.length/10));
 const pg=Math.min(page,paginas);
 return <div className="nc-page"><div className="page-heading"><div><h1>Regulatório</h1><p>{ultima?'GPSVISTA atualizado em '+new Date(ultima).toLocaleString('pt-BR'):'Aguardando a primeira sincronização do GPSVISTA.'}</p></div>{editar&&<button className="button primary" disabled={busy} onClick={async()=>{setBusy(true);setErro('');setResumoSync('');try{const {data}=await api.post(base+'/sincronizar',{}, {timeout:240000});await load();if(data.tratadas!=null)setResumoSync(`NCs com realização identificada: ${data.realizadas??data.tratadas}. Baixas novas: ${data.tratadas}. Tarefas concluídas sem vínculo seguro: ${data.semVinculo}.`);}catch(e){setErro(messageOf(e));}finally{setBusy(false);}}}><FiRefreshCw/>{busy?'Sincronizando…':'Sincronizar GPSVISTA'}</button>}</div>
 <nav aria-label="Seções do Regulatório" className="nc-nav"><NavLink to="/regulatorio/tratativa-nc">Tratativa NC</NavLink></nav>
 {erro&&<p role="alert" className="notice error">{erro}</p>}
 {resumoSync&&<p role="status">{resumoSync}</p>}
 {nc&&<ModalNC onClose={()=>setId(null)}><Detalhe key={nc.id} nc={nc} modo={modo} close={()=>setId(null)} reload={load} editar={editar} cobrar={cobrar}/></ModalNC>}
 <section className="panel nc-list"><div className="nc-title"><h2>Acompanhamento por CR</h2><label>Auditorias<select value={periodo} onChange={e=>{setPeriodo(e.target.value);setPage(1);setGestao({});}}><option value="recentes">Última finalizada por CR</option><option value="todas">Todo o histórico</option></select></label></div>
 {ultima&&!auditorias.length&&<p role="status">Sincronize o GPSVISTA para incluir as auditorias conformes.</p>}
 <div className="nc-hierarchy">
   <label>Auditoria de<input type="date" value={inicio} max={fim||undefined} onChange={e=>alterarFiltro(setInicio,e.target.value)}/></label>
   <label>Auditoria até<input type="date" value={fim} min={inicio||undefined} onChange={e=>alterarFiltro(setFim,e.target.value)}/></label>
   <label>Colaborador auditado<input value={colaborador} placeholder="Nome ou matrícula" onChange={e=>alterarFiltro(setColaborador,e.target.value)}/></label>
   <label>Origem da conclusão<select value={somenteGps?'gps':'todas'} onChange={e=>{
     const gps=e.target.value==='gps';setSomenteGps(gps);setF('Todas');setPage(1);
     if(gps)setPeriodo('todas');
   }}><option value="todas">Todas</option><option value="gps">Realizadas no GPSVISTA</option></select></label>
 </div>
 {inicio&&fim&&inicio>fim&&<p role="alert">A data final deve ser igual ou posterior à inicial.</p>}
 <div className="nc-hierarchy">{niveis.map(([k,titulo],i)=>{
 const anteriores=niveis.slice(0,i);
 const opcoes=[...new Set(escopo.filter(n=>anteriores.every(([a])=>!gestao[a]||(n.origem[a]||'Não informado')===gestao[a])).map(n=>n.origem[k]||'Não informado'))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 return <label key={k}>{titulo}<select value={gestao[k]||''} onChange={e=>alterarNivel(i,e.target.value)}><option value="">Todos</option>{opcoes.map(x=><option key={x}>{x}</option>)}</select></label>;})}</div><header><label><FiSearch/> Buscar<input placeholder="CR, auditoria, pergunta ou responsável" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/></label><label>Exibir<select value={f} onChange={e=>{setF(e.target.value);setPage(1);}}>{['Todas','NC abertas','Conforme'].map(x=><option key={x}>{x}</option>)}</select></label></header>
 </section>
 <IndicadoresNC grupos={grupos}/>
 {cobrar&&<CarteirasNC auditorias={grupos.flatMap(g=>g.auditorias)} pendentes={pendentes} editar={editar}/>}
 <section className="panel nc-list"><h2>Contratos e auditorias</h2>
 <ConsolidadoNC grupos={grupos.slice((pg-1)*10,pg*10)} abrir={abrir} faixa={faixa} editar={editar} cobrar={cobrar}/>
 {!grupos.length&&<p>Nenhum CR para os filtros selecionados.</p>}<footer><span>{grupos.length} CRs · Página {pg} de {paginas}</span><button className="button" disabled={pg<=1} onClick={()=>setPage(pg-1)}>Anterior</button><button className="button" disabled={pg>=paginas} onClick={()=>setPage(pg+1)}>Próxima</button></footer></section>
 </div>;
}
