import {useEffect,useRef,useState} from 'react';
import {FiBarChart2,FiClipboard,FiBriefcase,FiMessageSquare,FiStar,FiLogOut,FiCheckCircle,FiClock,FiCopy,FiDownload,FiPhone,FiSliders,FiList,FiRefreshCw,FiUsers,FiX} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';
import {useAuth} from '../Auth';
import Importar from './Importar';
import {FaWhatsapp,FaQrcode} from 'react-icons/fa';
import Contato,{convidar} from './Contato';
import Exportar from './Exportar';
import Indicadores from './Indicadores';
import './rh.css';

const data=d=>d?new Date(d.length===10?d+'T12:00:00Z':d).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—';
const hora=d=>new Date(d).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const padrao={contato:'',funcao:'',busca:'',de:'',ate:'',cr:'',diretor:'',gerente:'',tempo:'',status:'',pagina:1};

function Modal({titulo,fechar,children,linha}){
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el.showModal();return()=>el.close();},[]);
  const d=linha?.dados;
  const nomes=d?.nome.trim().split(/\s+/);
  const Icone=titulo==='Entrevista respondida'?FiClipboard:FiPhone;
  return <dialog ref={ref} className={'rh-modal'+(d?' rh-ficha':'')} aria-label={titulo} onCancel={fechar}>
    <div className={'rh-between'+(d?' rh-ficha-top':'')}><h2>{d&&<Icone aria-hidden/>}{titulo}</h2><button aria-label="Fechar" onClick={fechar}><FiX/></button></div>
    {d?<div className="rh-ficha-body">
      <div className="rh-identity">
        <span className="rh-monogram" aria-hidden>{(nomes[0][0]+(nomes.length>1?nomes.at(-1)[0]:'')).toUpperCase()}</span>
        <div><strong>{d.nome}</strong><small>{d.funcao} · CR {d.cr}</small></div>
        <div className="rh-identifiers"><span>Matrícula <b>{d.matricula}</b></span><span>MRH <b>{linha.mrh}</b></span></div>
      </div>
      {children}
    </div>:children}
  </dialog>;
}

function Respostas({linha,itens}){
  const [grupo,exibir]=useState(0);
  const dados=linha.dados;
  const blocos=[
    ['Desligamento',FiLogOut,['motivo','conhecimentoPrevio','esclarecido','tipo','retorno','indicacao']],
    ['Experiência',FiStar,['recepcao','treinamento','atividades','lideranca','relacao','materiais','estrutura']],
    ['Melhorias',FiMessageSquare,['melhoria','comentario']],
    ['Contrato',FiBriefcase,['genero','escala','horario','funcao','posto']]
  ];
  const atuais=blocos[grupo][2].map(id=>itens.find(q=>q.id===id)).filter(Boolean);
  return <div className="rh-review">
    <div className="rh-contract">
      <div><small>Admissão</small><b>{data(dados.admissao)}</b></div>
      <div><small>Último dia</small><b>{data(linha.dia)}</b></div>
      <div><small>Tempo de casa</small><b>{linha.tempoCasa||'Não informado'}</b></div>
      <div><small>Tipo de saída</small><b>{dados.tipo||'Não informado'}</b></div>
    </div>
    <div className="rh-topics" role="group" aria-label="Seções da entrevista">
      {blocos.map(([nome,Icone],i)=><button key={nome} aria-pressed={grupo===i} onClick={()=>exibir(i)}><Icone aria-hidden/>{nome}</button>)}
    </div>
    <dl className="rh-answers" aria-label={blocos[grupo][0]}>
      {grupo===3&&<div><dt>Posto da MRH</dt><dd>{dados.posto||'Não informado'}</dd></div>}
      {atuais.map(({id,titulo,valor})=>{
        const tom=['Bom','Boa','Sim'].includes(valor)?'sim':['Ruim','Não'].includes(valor)?'nao':'';
        return <div className={'rh-answer '+id} key={id}><dt>{titulo}</dt><dd>
          {Array.isArray(valor)&&valor.length?valor.map(v=><span className="rh-choice" key={v}>{v}</span>):
          tom?<span className={'rh-eval '+tom}>{valor}</span>:valor?.length?valor:<small>Sem resposta</small>}
        </dd></div>;
      })}
    </dl>
    {!atuais.length&&<p>Não há respostas nesta seção.</p>}
    <div className="rh-between rh-review-foot"><small><FiCheckCircle/> Respondida em {hora(linha.respondido)}</small><Exportar ids={[linha.mrh]}/></div>
  </div>;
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
  return <Modal titulo={respondeu?'Entrevista respondida':'Convite individual'} fechar={fechar} linha={respondeu?linha:null}>
    {!respondeu&&<><h3>{linha.dados.nome}</h3><p>MRH {linha.mrh} · CR {linha.dados.cr} · {linha.dados.funcao}</p></>}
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
      try{const r=await api.get('/rh',{params:{...f,visao:analise?'indicadores':'lista'},signal:controller.signal});if(!controller.signal.aborted){set(r.data);falha('');}}
      catch(e){if(!controller.signal.aborted){falha(messageOf(e));if([401,403].includes(e.response?.status))set(null);}}
      finally{if(!controller.signal.aborted)esperar(false);}
    };
    const inicio=setTimeout(buscar,280),timer=setInterval(()=>{if(!document.hidden)buscar();},120000);
    return ()=>{controller.abort();clearTimeout(inicio);clearInterval(timer);};
  },[f,versao,analise]);
  const filtro=k=>({value:f[k],onChange:e=>{selecionar([]);mudar({...f,[k]:e.target.value,pagina:1});}});
  const opcoes=k=>[...new Set((dados?.opcoes||[]).map(o=>o[k]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
  const lista=(k,t,itens=opcoes(k))=><label>{t}<select {...filtro(k)}><option value="">Todos</option>{itens.map(v=><option key={v}>{v}</option>)}</select></label>;
  const r=dados?.resumo,base=r?r.feitas+r.pendentes:0;
  const fechar=()=>abrir(null);
  const [mais,expandir]=useState(false),[enviando,enviar]=useState('');
  const campos={busca:'Busca',de:'De',ate:'Até',cr:'CR',diretor:'Diretoria',gerente:'Gerência',funcao:'Função',tempo:'Tempo de casa',contato:'Contato',status:'Situação'};
  const ativos=Object.keys(campos).filter(k=>f[k]);
  function aplicar(alteracoes){
    selecionar([]);mudar({...f,...alteracoes,pagina:1});
  }
  function periodo(n){
    const atual=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
    const inicio=new Date(atual);
    if(n)inicio.setUTCDate(inicio.getUTCDate()-n+1);
    else inicio.setUTCDate(1);
    aplicar({de:inicio.toISOString().slice(0,10),ate:atual});
  }
  async function whats(l){
    if(!l.tem_telefone){abrir({contatar:l});return;}
    if(enviando)return;
    enviar(l.mrh);avisar('');falha('');
    try{
      await convidar(l);
      avisar('Tentativa registrada. Revise a mensagem e envie pelo WhatsApp.');
      recarregar();
    }catch(e){falha(e.response?messageOf(e):e.message);}
    finally{enviar('');}
  }
  const pendente=f.status==='Pendente'&&f.contato==='Sem registro';
  const participacao=base?Math.round(100*r.feitas/base):0;
  const trocar=v=>{if(v!==analise){mostrar(v);aplicar({status:''});}};
  const podeLer=can('rh','respostas'),operar=can('rh','operar');
  return <div className="rh rh-panel">
    <div className="rh-between rh-heading"><div><span className="eyebrow">RECURSOS HUMANOS</span><h1>Entrevistas de desligamento</h1>
      <small>{dados?.ultima?'Portal GPS · Sincronizado em '+hora(dados.ultima.criado):'Rescisões encerradas no Portal GPS'}</small></div>
      <div className="rh-actions"><button aria-label="Atualizar" title="Atualizar" disabled={busy} onClick={recarregar}><FiRefreshCw/></button>
      {operar&&<button className="rh-primary" onClick={()=>abrir('geral')}><FaQrcode/> QR Code geral</button>}
      {can('rh','sincronizar')&&<button onClick={()=>abrir('importar')}>Sincronizar MRHs</button>}</div></div>
    <div className="rh-nav">
      <button aria-pressed={!analise} onClick={()=>trocar(false)}><FiList/> Acompanhamento</button>
      {podeLer&&<button aria-pressed={analise} onClick={()=>trocar(true)}><FiBarChart2/> Indicadores</button>}
    </div>
    {erro&&<p role="alert">{erro}</p>}{msg&&<p role="status">{msg} <button className="rh-text" aria-label="Dispensar" onClick={()=>avisar('')}><FiX/></button></p>}
    {!r&&!erro&&<p>Carregando entrevistas…</p>}
    {r&&<>
      <section className="rh-card rh-controls" aria-label="Filtros">
        <div className="rh-searchbar">
          <label className="rh-query">Buscar colaborador<input type="search" {...filtro('busca')} placeholder="Nome, matrícula, MRH, CR ou posto"/></label>
          <label>Saída a partir de<input type="date" {...filtro('de')}/></label>
          <label>Até<input type="date" {...filtro('ate')}/></label>
          <button aria-expanded={mais} onClick={()=>expandir(!mais)}><FiSliders/> Filtros {ativos.length||''}</button>
        </div>
        {mais&&<div className="rh-more">
          <div className="rh-actions"><span>Período</span>{[0,7,30,90].map(n=><button key={n} onClick={()=>periodo(n)}>{n?'Últimos '+n+' dias':'Este mês'}</button>)}</div>
          {lista('diretor','Diretoria')}{lista('gerente','Gerência')}{lista('cr','CR')}{lista('funcao','Função')}
          {lista('tempo','Tempo de casa',['Até 3 meses','Até 1 ano','De 1 a 3 anos','Acima de 3 anos'])}
          {lista('contato','Último contato',['Sem registro','Tentativa de WhatsApp','Sem sucesso','Contato realizado'])}
        </div>}
        {!!ativos.length&&<div className="rh-tags">{ativos.map(k=><button key={k} onClick={()=>aplicar({[k]:''})}>{campos[k]} · {['de','ate'].includes(k)?data(f[k]):f[k]} <FiX/></button>)}
          <button className="rh-text" onClick={()=>aplicar(padrao)}>Limpar tudo</button></div>}
      </section>
      <div className="rh-overview">
        <section className="rh-rate"><div className="rh-ring" style={{'--valor':participacao+'%'}}><b>{base?participacao+'%':'—'}</b></div><div><strong>Participação</strong><small>{r.feitas} de {base} elegíveis</small></div></section>
        {[[FiUsers,'Rescisões',r.total,r.futuras+' futuras',''],[FiClock,'Pendentes',r.pendentes,(dados.semContato??0)+' sem registro de contato','Pendente'],[FiCheckCircle,'Respondidas',r.feitas,'Entrevistas concluídas','Respondida']].map(([Icon,t,v,desc,status])=>
          <button key={t} aria-pressed={!analise&&f.status===status} onClick={()=>{mostrar(false);aplicar({status:f.status===status?'':status});}}>
            <Icon/><span>{t}</span><b>{v}</b><small>{desc}</small></button>)}
      </div>
      <section className="rh-card rh-work">
        <div className="rh-between rh-tools">
          {analise?<h2>Análise das respostas</h2>:<div className="rh-actions">
            <h2>{dados.total} {dados.total===1?'registro':'registros'}</h2>
            <select aria-label="Situação da entrevista" {...filtro('status')}><option value="">Todas as situações</option>{['Pendente','Respondida','Futura'].map(s=><option key={s}>{s}</option>)}</select>
            <button aria-pressed={pendente} onClick={()=>aplicar(pendente?{status:'',contato:''}:{status:'Pendente',contato:'Sem registro'})}><FiPhone/> Pendentes sem contato</button>
          </div>}
          {podeLer&&<div className="rh-actions rh-files">
            {ids.length>0?<button className="rh-text" onClick={()=>selecionar([])}>{ids.length} selecionadas <FiX/></button>:<small>{!analise&&['Futura','Pendente'].includes(f.status)?0:r.feitas} respostas</small>}
            <Exportar ids={ids} filtros={f} quantidade={busy||!!erro||(!analise&&['Futura','Pendente'].includes(f.status))?0:ids.length||r.feitas}/>
          </div>}
        </div>
        {!analise&&<><div className="rh-scroll rh-lista"><table><thead><tr>
          <th>{podeLer&&<input type="checkbox" aria-label="Selecionar respondidas da página" className="rh-pick" disabled={!paginaIds.length} checked={!!paginaIds.length&&paginaIds.every(id=>ids.includes(id))} onChange={e=>selecionar(e.target.checked?[...new Set([...ids,...paginaIds])]:ids.filter(id=>!paginaIds.includes(id)))}/>}Colaborador</th>
          {['Contrato e função','Último dia','Entrevista','Último contato','Ações'].map(k=><th key={k}>{k}</th>)}</tr></thead>
          <tbody>{dados.linhas.map(l=>{const d=l.dados;return <tr key={l.mrh} className={ids.includes(l.mrh)?'rh-selected':''}>
            <td><div className="rh-person">{podeLer&&(l.respondido?<input type="checkbox" className="rh-pick" checked={ids.includes(l.mrh)} aria-label={'Selecionar '+d.nome+' MRH '+l.mrh} onChange={()=>marcar(l.mrh)}/>:<span className="rh-spacer"/>)}<div><strong>{d.nome}</strong><small>{d.filial} / {d.matricula} · MRH {l.mrh}</small></div></div></td>
            <td><b>CR {d.cr}</b> · {d.posto}<small>{d.funcao}</small></td>
            <td>{data(l.dia)}<small>{l.tempoCasa||'Tempo indisponível'}</small><details><summary>Tipo de saída</summary>{d.tipo||'Não informado'}</details></td>
            <td><span className={'rh-badge '+l.status}>{l.status}</span><small>{l.respondido?hora(l.respondido):l.validade?'Link ativo':''}</small></td>
            <td>{l.contato||'Sem registro'}<small>{l.data_contato&&data(l.data_contato)}</small></td>
            <td><div className="rh-row-actions">
              {l.respondido&&podeLer?<button onClick={()=>abrir(l)}>Respostas</button>:l.status==='Pendente'&&operar?<button title="Link e QR" aria-label={'Link e QR de '+d.nome} onClick={()=>abrir(l)}><FaQrcode/></button>:null}
              {operar&&<button title="Contato e histórico" aria-label={'Contato de '+d.nome} onClick={()=>abrir({contatar:l})}><FiPhone/></button>}
              {operar&&l.status==='Pendente'&&<button className="rh-wa" title={l.tem_telefone?'Abrir WhatsApp com convite':'Cadastrar telefone para WhatsApp'} aria-label={'WhatsApp de '+d.nome} disabled={!!enviando} onClick={()=>whats(l)}>{enviando===l.mrh?'…':<FaWhatsapp/>}</button>}
            </div></td>
          </tr>;})}</tbody></table></div>
        {!dados.total&&<p className="rh-empty">{dados.ultima?'Nenhuma rescisão encontrada com esses filtros.':'Sincronize as rescisões do Portal para começar.'}</p>}
        {dados.total>25&&<div className="rh-actions"><button disabled={dados.pagina<=1} onClick={()=>mudar({...f,pagina:dados.pagina-1})}>Anterior</button>
          Página {dados.pagina} de {Math.ceil(dados.total/25)}<button disabled={dados.pagina*25>=dados.total} onClick={()=>mudar({...f,pagina:dados.pagina+1})}>Próxima</button></div>}
        </>}
      </section>
      {analise&&podeLer&&(dados.macro?<Indicadores dados={dados.indicadores} macro={dados.macro} detalhar={(k,v)=>{mostrar(false);aplicar({[k]:v,status:''});}}/>:<p>Carregando indicadores…</p>)}
    </>}
    {modal?.contatar?<Modal linha={modal.contatar} titulo="Contato com o colaborador" fechar={()=>{fechar();recarregar();}}><Contato linha={modal.contatar} atualizar={recarregar}/></Modal>:modal==='geral'?<Geral fechar={fechar}/>:modal==='importar'?<Modal titulo="Sincronizar rescisões" fechar={fechar}><Importar concluir={v=>{avisar(v.gravadas+' rescisões processadas. '+v.bloqueadas+' fora do acompanhamento.');fechar();selecionar([]);mudar(padrao);recarregar();}}/></Modal>:
      modal&&<Detalhe linha={modal} fechar={()=>{fechar();recarregar();}} atualizar={recarregar}/>}
  </div>;
}
