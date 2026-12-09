import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const endpoint='/regulatorio/avisos-whatsapp';
const estados={pendente:'Na fila',enviado:'Enviado ao WhatsApp',incerto:'Sem confirmação',falhou:'Falhou',cancelado:'Cancelado'};
const data=valor=>valor?new Date(valor).toLocaleString('pt-BR'):'—';

function numerosDoCampo(valor){
  return valor.split(/[\n,;]+/).map(texto=>texto.trim()).filter(Boolean).map(texto=>{
    if(!/^\+?[\d\s().-]+$/.test(texto))throw new Error('Informe apenas telefones separados por vírgula ou linha.');
    let numero=texto.replace(/\D/g,'');
    if(!texto.startsWith('+')&&[10,11].includes(numero.length))numero='55'+numero;
    if(!/^[1-9]\d{9,14}$/.test(numero))throw new Error('Confira os telefones e inclua o DDI e o DDD.');
    return numero;
  });
}

export default function AvisosWhatsAppNC({auditorias,editar}){
  const [situacao,setSituacao]=useState(null),[cr,setCr]=useState('');
  const [gerente,setGerente]=useState(''),[supervisor,setSupervisor]=useState('');
  const [ocupado,setOcupado]=useState(false),[erro,setErro]=useState(''),[aviso,setAviso]=useState('');
  const [teste,setTeste]=useState(null),[enviandoTeste,setEnviandoTeste]=useState(false);
  const crs=new Map();
  for(const a of auditorias){
    const id=a.origem.cr_id;
    if(id&&(!crs.has(id)||String(a.origem.execucao)>String(crs.get(id).origem.execucao)))crs.set(id,a);
  }
  const contratos=[...crs].sort(([,a],[,b])=>String(a.contrato).localeCompare(b.contrato,'pt-BR',{numeric:true}));
  const atual=crs.get(cr);
  const carregar=async()=>{const {data}=await api.get(endpoint);setSituacao(data);};
  useEffect(()=>{carregar().catch(e=>setErro(messageOf(e)));},[]);

  function escolher(id){
    setCr(id);setErro('');setAviso('');
    const contato=situacao?.contatos.find(c=>c.cr===id);
    setGerente(contato?.gerente.join('\n')||'');
    setSupervisor(contato?.supervisor.join('\n')||'');
  }

  async function salvar(evento){
    evento.preventDefault();setErro('');setAviso('');
    let contatos;
    try{contatos={cr,gerente:numerosDoCampo(gerente),supervisor:numerosDoCampo(supervisor)};}
    catch(e){setErro(e.message);return;}
    setOcupado(true);
    try{await api.put(endpoint,contatos);await carregar();setAviso('Destinatários salvos.');}
    catch(e){setErro(messageOf(e));}finally{setOcupado(false);}
  }

  async function testar(){
    setErro('');setTeste(null);setEnviandoTeste(true);
    try{
      const {data}=await api.post(endpoint+'/testar',{},{timeout:90000});
      setTeste(data);
    }catch(e){setErro(messageOf(e));}finally{setEnviandoTeste(false);}
  }

  return <section className="panel nc-list">
    <div className="nc-title nc-lista-cabecalho"><h2>Avisos automáticos pelo WhatsApp</h2>
      <button className="button" onClick={()=>carregar().catch(e=>setErro(messageOf(e)))}>Atualizar situação</button>
    </div>
    {erro&&<p className="notice error" role="alert">{erro}</p>}
    {aviso&&<p className="notice success" role="status">{aviso}</p>}
    {situacao&&<>
      {situacao.testeLocal&&<section className="nc-envio-card">
        <h3>Teste real de e-mail e WhatsApp</h3>
        <p>Os dois canais enviam uma mensagem de teste para os destinos configurados no terminal.</p>
        {!situacao.sessao&&<p>Pareie o WhatsApp pelo QR Code em Cobrança por carteira. Depois, volte aqui.</p>}
        <button className="button primary" onClick={testar} disabled={enviandoTeste||!situacao.sessao}>
          {enviandoTeste?'Enviando teste…':'Enviar teste real'}
        </button>
        {teste&&<div role="status"><p>E-mail · {teste.email}</p><p>WhatsApp · {teste.whatsapp}</p></div>}
      </section>}
      <p>{situacao.ativo?(situacao.inicio&&situacao.configurado?'Avisos ativos desde '+data(situacao.inicio):'Confira a data inicial, a URL da plataforma e a configuração do WhatsApp.'):
        'Avisos automáticos desativados no servidor.'} · WhatsApp {situacao.sessao?'conectado':'desconectado'} · Última consulta automática {data(situacao.ultima)}</p>
      <form className="nc-aviso-form" onSubmit={salvar}>
        <label>CR<select value={cr} disabled={ocupado} onChange={e=>escolher(e.target.value)}>
          <option value="">Selecione o CR</option>
          {contratos.map(([id,a])=><option key={id} value={id}>{a.contrato||id}</option>)}
        </select></label>
        {atual&&<>
          {(!gerente.trim()||!supervisor.trim())&&<p>Preencha os dois campos para avisar gerente e supervisão.</p>}
          <div className="nc-hierarchy">
            <label>WhatsApp do gerente <small>{atual.origem.gerente||'Gerente sem nome no GPSVISTA'}</small>
              <textarea value={gerente} onChange={e=>setGerente(e.target.value)} readOnly={!editar||ocupado} rows={3} placeholder="Um número por linha"/></label>
            <label>WhatsApp da supervisão <small>{atual.origem.supervisor||'Supervisor sem nome no GPSVISTA'}</small>
              <textarea value={supervisor} onChange={e=>setSupervisor(e.target.value)} readOnly={!editar||ocupado} rows={3} placeholder="Um número por linha"/></label>
          </div>
          {editar&&<button className="button primary" disabled={ocupado}>Salvar destinatários</button>}
        </>}
      </form>
      <h3>Últimos avisos</h3>
      {situacao.ultimos.length?<div className="nc-scroll"><table><thead><tr>
        {['Auditoria PF','CR','WhatsApp','Situação','Atualizado em'].map(t=><th key={t} scope="col">{t}</th>)}
      </tr></thead><tbody>{situacao.ultimos.map(a=><tr key={a.numero+'/'+a.telefone}>
        <td>#{a.numero}</td><td>{a.contrato}</td><td>+{a.telefone}</td>
        <td>{estados[a.estado]}{a.detalhe&&<small className="nc-aviso-detalhe">{a.detalhe}</small>}</td><td>{data(a.atualizado)}</td>
      </tr>)}</tbody></table></div>:<p>Nenhum aviso registrado.</p>}
    </>}
  </section>;
}
