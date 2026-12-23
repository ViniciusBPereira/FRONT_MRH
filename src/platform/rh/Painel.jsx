import {useEffect,useRef,useState} from 'react';
import {FiBarChart2,FiCheckCircle,FiClock,FiCopy,FiDownload,FiLink,FiList,FiRefreshCw,FiUsers,FiX} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';
import {useAuth} from '../Auth';
import Importar from './Importar';
import Contato from './Contato';
import Exportar from './Exportar';
import Indicadores from './Indicadores';
import './rh.css';

const data=d=>d?new Date(d.length===10?d+'T12:00:00Z':d).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const hora=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const padrao={contato:'',funcao:'',busca:'',de:'',ate:'',cr:'',diretor:'',gerente:'',tempo:'',status:'',pagina:1};

function Modal({titulo,fechar,children}){
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el.showModal();return()=>el.close();},[]);
  return <dialog ref={ref} className="rh-modal" aria-label={titulo} onCancel={fechar}>
    <div className="rh-between"><h2>{titulo}</h2><button aria-label="Fechar" onClick={fechar}><FiX/></button></div>{children}
  </dialog>;
}
function Respostas({linha,itens}){
  const dados=linha.dados;
  const blocos=[['Trabalho e contrato',['genero','escala','horario','funcao','posto','tipo']],['Experiência',['recepcao','treinamento','atividades','lideranca','relacao','materiais','estrutura']],['Desligamento',['esclarecido','motivo']],['Opinião e melhorias',['retorno','melhoria','indicacao','comentario']]];
  return <>
    <p>Matrícula {linha.dados.matricula} · {linha.dados.posto}</p><div className="rh-summary">Admissão {data(dados.admissao)} · Último dia {data(linha.dia)}
      <strong>{linha.tempoCasa||'Tempo de casa indisponível'}</strong>
      <div>{dados.tipo}</div><small>Entrevista recebida em {hora(linha.respondido)}</small>
    </div>
    <Exportar ids={[linha.mrh]}/>
    {blocos.map(([titulo,ids])=><section key={titulo}><h3>{titulo}</h3><dl>
      {itens.filter(q=>ids.includes(q.id)).map(q=><div key={q.id}><dt>{q.titulo}</dt>
        <dd>{Array.isArray(q.valor)?q.valor.map(v=><span className="rh-chip" key={v}>{v}</span>):q.valor||'—'}</dd>
      </div>)}
    </dl></section>)}
  </>;
}
function Geral({fechar}){
  const [resultado,set]=useState(),[erro,falha]=useState(''),[copiado,copiar]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    api.get('/rh/qr-geral',{signal:controller.signal}).then(({data})=>set(data))
      .catch(e=>{if(!controller.signal.aborted)falha(messageOf(e));});
    return ()=>controller.abort();
  },[]);
  return <Modal titulo="QR Code geral" fechar={fechar}>
    {erro&&<p role="alert">{erro}</p>}
    {!resultado?!erro&&<p>Carregando…</p>:<>
      <img className="rh-qr" src={resultado.qr} alt="QR Code geral para a entrevista de desligamento"/>
      <p>Imprima este código para o atendimento do RH. O colaborador informa apenas o nome completo. Se houver homônimos, escolhe pela matrícula, CR e função. Use em local reservado, pois quem souber o nome poderá ver esses dados e abrir a entrevista.</p>
      <input readOnly aria-label="Link geral" value={resultado.link} onFocus={e=>e.target.select()}/>
      <div className="rh-actions">
        <button className="rh-primary" onClick={async()=>{try{await navigator.clipboard.writeText(resultado.link);copiar(true);}catch{falha('Selecione e copie o link acima.');}}}><FiCopy/>{copiado?'Copiado':'Copiar link'}</button>
        <a className="rh-download" href={resultado.qr} download="entrevista-geral.png"><FiDownload/> Baixar QR Code</a>
      </div>
    </>}
  </Modal>;
}
function Detalhe({linha,fechar,atualizar}){
  const [resultado,set]=useState(),[erro,falha]=useState(''),[copiado,copiar]=useState(false);
  const respondeu=!!linha.respondido,url='/rh/'+linha.mrh;
  const iniciado=useRef(false);
  useEffect(()=>{
    if(iniciado.current)return;
    iniciado.current=true;
    (respondeu?api.get(url+'/respostas'):api.post(url+'/convite',{}))
      .then(({data})=>set(data)).catch(e=>falha(messageOf(e)));
  },[url,respondeu]);
  async function revogar(){
    if(!window.confirm('Invalidar o link e o QR Code entregues para esta MRH?'))return;
    try{await api.delete(url+'/convite',{data:{chave:resultado.link.split('#')[1]}});atualizar();fechar();}
    catch(e){falha(messageOf(e));}
  }
  return <Modal titulo={respondeu?'Entrevista respondida':'Convite individual'} fechar={fechar}>
    <h3>{linha.dados.nome}</h3><p>MRH {linha.mrh} · CR {linha.dados.cr} · {linha.dados.funcao}</p>
    {erro&&<p role="alert">{erro}</p>}
    {!resultado?!erro&&<p>Carregando…</p>:respondeu?<Respostas linha={linha} itens={resultado}/>:<>
        <img className="rh-qr" src={resultado.qr} alt="QR Code para responder à entrevista"/>
      <p>Mostre o código somente a este colaborador. Válido até {hora(resultado.validade)} ou até o envio da resposta.</p>
      <input readOnly aria-label="Link individual" value={resultado.link} onFocus={e=>e.target.select()}/>
      <div className="rh-actions">
        <button className="rh-primary" onClick={async()=>{try{await navigator.clipboard.writeText(resultado.link);copiar(true);}catch{falha('Selecione e copie o link acima.');}}}><FiCopy/>{copiado?'Copiado':'Copiar link'}</button>
        <a className="rh-download" href={resultado.qr} download={'entrevista-'+linha.mrh+'.png'}><FiDownload/> Baixar QR Code</a>
      </div>
      <button className="rh-text" onClick={revogar}>Invalidar convite</button>
    </>}
  </Modal>;
}
export default function Painel(){
  const {can}=useAuth();
  const [f,mudar]=useState(padrao),[dados,set]=useState(),[erro,falha]=useState(''),[modal,abrir]=useState(),[versao,atualizar]=useState(0),[analise,mostrar]=useState(false),[msg,avisar]=useState(''),[busy,esperar]=useState(false);
  const [ids,selecionar]=useState([]);
  const paginaIds=dados?.linhas.filter(l=>l.respondido).map(l=>l.mrh)||[];
  const marcar=id=>selecionar(atual=>atual.includes(id)?atual.filter(x=>x!==id):[...atual,id]);
  const recarregar=()=>atualizar(v=>v+1);
  useEffect(()=>{
    const controller=new AbortController();
    const buscar=async()=>{
      esperar(true);
      try{const r=await api.get('/rh',{params:f,signal:controller.signal});if(!controller.signal.aborted){set(r.data);falha('');}}
      catch(e){if(!controller.signal.aborted){falha(messageOf(e));if([401,403].includes(e.response?.status))set(null);}}
      finally{if(!controller.signal.aborted)esperar(false);}
    };
    const inicio=setTimeout(buscar,280),timer=setInterval(()=>{if(!document.hidden)buscar();},30000);
    return ()=>{controller.abort();clearTimeout(inicio);clearInterval(timer);};
  },[f,versao]);
  const filtro=k=>({value:f[k],onChange:e=>{selecionar([]);mudar({...f,[k]:e.target.value,pagina:1});}});
  const opcoes=k=>[...new Set((dados?.opcoes||[]).map(o=>o[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
  const lista=(k,t,itens=opcoes(k))=><label>{t}<select {...filtro(k)}><option value="">Todos</option>{itens.map(v=><option key={v}>{v}</option>)}</select></label>;
  const r=dados?.resumo,base=r?r.feitas+r.pendentes:0;
  const fechar=()=>abrir(null);
  return <div className="rh rh-panel">
    <div className="rh-between"><div><span className="eyebrow">RH · GESTÃO DE PESSOAS</span><h1>Entrevistas de desligamento</h1>
      <p>{dados?.ultima?'Última importação em '+hora(dados.ultima.criado)+' · '+dados.ultima.gravadas+' rescisões elegíveis ou futuras':'Acompanhe as rescisões encerradas do Portal GPS.'}</p></div>
      <div className="rh-actions"><button disabled={busy} onClick={recarregar}><FiRefreshCw/> Atualizar</button>
      {can('rh','operar')&&<button onClick={()=>abrir('geral')}><FiLink/> QR Code geral</button>}
      {can('rh','sincronizar')&&<button className="rh-primary" onClick={()=>abrir('importar')}>Sincronizar MRHs</button>}</div></div>
    {erro&&<p role="alert">{erro}</p>}{msg&&<p role="status">{msg}</p>}
    {r&&<>
      <div className="rh-kpis">{[[FiUsers,'Rescisões',r.total,r.futuras+' com data futura'],[FiClock,'Pendentes',r.pendentes,'Disponíveis para entrevista'],[FiCheckCircle,'Respondidas',r.feitas,'Entrevistas concluídas'],[FiBarChart2,'Participação',base?Math.round(100*r.feitas/base)+'%':'—','Exclui datas futuras']].map(([Icon,t,v,desc])=><section key={t}><Icon/><span>{t}</span><b>{v}</b><small>{desc}</small></section>)}</div>
      <section className="rh-card rh-filters">
        <label>Buscar<input type="search" {...filtro('busca')} placeholder="Nome, matrícula, MRH, CR ou posto"/></label>
        <label>Último dia de<input type="date" {...filtro('de')}/></label>
        <label>Até<input type="date" {...filtro('ate')}/></label>
        {lista('cr','CR')}{lista('diretor','Diretoria')}{lista('gerente','Gerência')}{lista('tempo','Tempo de empresa',['Até 3 meses','Até 1 ano','De 1 a 3 anos','Acima de 3 anos'])}
        {lista('funcao','Função')}{lista('contato','Último contato',['Sem registro','Tentativa de WhatsApp','Sem sucesso','Contato realizado'])}
        <button className="rh-text" onClick={()=>{selecionar([]);mudar(padrao);}}>Limpar filtros</button>
      </section>
      <div className="rh-actions rh-tabs"><button aria-pressed={!analise} onClick={()=>mostrar(false)}><FiList/> Acompanhamento</button>
        {can('rh','respostas')&&<button aria-pressed={analise} onClick={()=>mostrar(true)}><FiBarChart2/> Indicadores</button>}</div>
      {can('rh','respostas')&&<section className="rh-card rh-between rh-export">
        <div><b>{ids.length===1?'1 entrevista selecionada':ids.length?ids.length+' entrevistas selecionadas':'Todas as respostas dos filtros'}</b>
          <small>{ids.length?'A seleção permanece ao trocar de página e vale só para a exportação.':r.feitas===1?'Uma resposta disponível.':'Inclui as '+r.feitas+' entrevistas respondidas em todas as páginas.'}</small></div>
        <div className="rh-actions">
          {!analise&&paginaIds.length>0&&<button onClick={()=>selecionar([...new Set([...ids,...paginaIds])])}>Selecionar página</button>}
          {ids.length>0&&<button className="rh-text" onClick={()=>selecionar([])}>Limpar seleção</button>}
          <Exportar ids={ids} filtros={f} quantidade={ids.length||r.feitas}/>
        </div></section>}
      {analise?<Indicadores dados={dados.indicadores} macro={dados.macro}/>:<section className="rh-card">
        <div className="rh-between"><h2>{dados.total} {dados.total===1?'registro':'registros'}</h2>{lista('status','Situação',['Pendente','Respondida','Futura'])}</div>
        <div className="rh-scroll rh-lista"><table><thead><tr>{['Colaborador','Contrato e função','Último dia','Tipo de saída','Entrevista','Contato','Ações'].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{dados.linhas.map(l=>{const d=l.dados;return <tr key={l.mrh}>
            <td>{l.respondido&&can('rh','respostas')&&<input type="checkbox" className="rh-pick" checked={ids.includes(l.mrh)} aria-label={'Selecionar '+d.nome+' MRH '+l.mrh} onChange={()=>marcar(l.mrh)}/>}<strong>{d.nome}</strong><small>{d.filial} / {d.matricula} · MRH {l.mrh}</small></td>
            <td>CR {d.cr} · {d.posto}<small>{d.funcao}</small></td>
            <td>{data(l.dia)}<small>{l.tempoCasa||'Tempo indisponível'}</small></td><td>{d.tipo}</td>
            <td><span className={'rh-badge '+l.status}>{l.status}</span><small>{l.respondido?hora(l.respondido):l.validade?'Link ativo':''}</small></td>
            <td><span>{l.contato||'Sem registro'}</span><small>{l.data_contato&&data(l.data_contato)}</small></td>
            <td><div className="rh-row-actions">
              {l.respondido&&can('rh','respostas')?<button onClick={()=>abrir(l)}>Respostas</button>:l.status==='Pendente'&&can('rh','operar')?<button onClick={()=>abrir(l)}><FiLink/> Link e QR</button>:null}
              {can('rh','operar')&&<button onClick={()=>abrir({contatar:l})}>Contato</button>}
            </div></td>
          </tr>;})}</tbody></table></div>
        {!dados.total&&<p className="rh-empty">{dados.ultima?'Nenhuma rescisão encontrada com esses filtros.':'Sincronize as rescisões do Portal para começar.'}</p>}
        {dados.total>25&&<div className="rh-actions"><button disabled={dados.pagina<=1} onClick={()=>mudar({...f,pagina:dados.pagina-1})}>Anterior</button>
          Página {dados.pagina} de {Math.ceil(dados.total/25)}<button disabled={dados.pagina*25>=dados.total} onClick={()=>mudar({...f,pagina:dados.pagina+1})}>Próxima</button></div>}
      </section>}
    </>}
    {modal?.contatar?<Modal titulo="Contato com o colaborador" fechar={fechar}><Contato linha={modal.contatar} atualizar={recarregar}/></Modal>:modal==='geral'?<Geral fechar={fechar}/>:modal==='importar'?<Modal titulo="Sincronizar rescisões" fechar={fechar}><Importar concluir={v=>{avisar(v.gravadas+' rescisões processadas. '+v.bloqueadas+' fora do acompanhamento.');fechar();selecionar([]);mudar(padrao);recarregar();}}/></Modal>:
      modal&&<Detalhe linha={modal} fechar={()=>{fechar();recarregar();}} atualizar={recarregar}/>}
  </div>;
}
