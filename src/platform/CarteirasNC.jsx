import {useEffect,useState} from 'react';
import {FiDownload,FiPlus,FiSend,FiTrash2,FiUpload} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import {useAuth} from './Auth';
import modelo from './modelo-inspetores.xlsx?url';

const campos=['diretor','regional','gerente','supervisor'];
const endereco='/regulatorio/carteiras';
const limite=20;
const sessaoUrl='/regulatorio/whatsapp-web';
const estados={pronto:'Conectado',parear:'Aguardando leitura do QR Code',iniciando:'Conectando',
  desconectado:'Desconectado',erro:'Falha ao iniciar. Confira os logs do backend.',
  'numero-incorreto':'Número incorreto. Escaneie com o número separado da operação.'};

function normalizarTelefone(valor){
  const texto=String(valor).trim();
  if(!/^\+?[\d\s().-]+$/.test(texto))return null;
  let numero=texto.replace(/\D/g,'');
  if(!texto.startsWith('+')&&[10,11].includes(numero.length))numero='55'+numero;
  return /^[1-9]\d{9,14}$/.test(numero)?numero:null;
}

async function lerInspetores(arquivo){
  if(!/\.xlsx$/i.test(arquivo.name)||arquivo.size>1024*1024)throw new Error('Selecione um Excel .xlsx de até 1 MB.');
  const {default:ExcelJS}=await import('exceljs');
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(await arquivo.arrayBuffer());
  const folha=workbook.getWorksheet('Inspetores')??workbook.worksheets[0];
  if(folha?.getCell('A1').text.trim().toLowerCase()!=='nome'||folha.getCell('B1').text.trim().toLowerCase()!=='whatsapp'){
    throw new Error('Use o modelo com os cabeçalhos Nome e WhatsApp.');
  }
  const contatos=[];
  folha.eachRow((linha,indice)=>{
    if(indice===1)return;
    const [nome,valor]=[linha.getCell(1).text.trim(),linha.getCell(2).text.trim()];
    if(!nome&&!valor)return;
    const telefone=normalizarTelefone(valor);
    if(!nome||nome.length>120||!telefone)throw new Error(`Linha ${indice}: informe o nome do inspetor e um WhatsApp válido.`);
    contatos.push({nome,telefone});
  });
  if(!contatos.length)throw new Error('Preencha pelo menos uma linha no modelo.');
  return contatos;
}

export function CarteirasNC({auditorias,pendentes,editar}){
  const {user}=useAuth();
  const admin=user.role==='admin';
  const [nivel,setNivel]=useState('supervisor'),[selecionada,setSelecionada]=useState('');
  const [carteirasSalvas,setCarteirasSalvas]=useState({}),[whatsapp,setWhatsapp]=useState(false);
  const [sessao,setSessao]=useState({}),[buscarQR,setBuscarQR]=useState(false);
  const [grupos,setGrupos]=useState([]),[gruposSalvos,setGruposSalvos]=useState({});
  const [modo,setModo]=useState('');
  const [rascunho,setRascunho]=useState(null),[nome,setNome]=useState(''),[telefone,setTelefone]=useState('');
  const [envio,setEnvio]=useState(null),[confirmar,setConfirmar]=useState(false);
  const [erro,setErro]=useState(''),[aviso,setAviso]=useState(''),[ocupado,setOcupado]=useState(false);
  useEffect(()=>{
    api.get(endereco+'/inspetores').then(({data})=>{
      setCarteirasSalvas(data.carteiras);setWhatsapp(data.whatsapp);setGruposSalvos(data.grupos||{});
    }).catch(e=>setErro(messageOf(e)));
    let ativo=true;
    const atualizar=()=>api.get(sessaoUrl).then(({data})=>{if(ativo)setSessao(data);}).catch(()=>{});
    atualizar();
    const timer=setInterval(atualizar,3000);
    return ()=>{ativo=false;clearInterval(timer);};
  },[]);

  const carteiras=new Map();
  const grupoDe=origem=>campos.slice(0,campos.indexOf(nivel)+1).map(campo=>origem[campo]||'');
  for(const {origem} of auditorias){
    if(!origem[nivel])continue;
    const grupo=grupoDe(origem),chave=JSON.stringify(grupo);
    if(!carteiras.has(chave))carteiras.set(chave,{grupo,ids:[]});
  }
  for(const nc of pendentes)carteiras.get(JSON.stringify(grupoDe(nc.origem)))?.ids.push(nc.id);
  const atual=carteiras.get(selecionada);
  const contatos=rascunho??carteirasSalvas[selecionada]??[];
  const grupoSalvo=gruposSalvos[selecionada];
  const paraGrupo=sessao.ativo&&Boolean(grupoSalvo)&&modo!=='contatos';
  const conectado=sessao.ativo?sessao.estado==='pronto':whatsapp;

  function trocar(){
    setRascunho(null);setNome('');setTelefone('');setEnvio(null);setConfirmar(false);setErro('');setAviso('');setModo('');
  }
  async function agir(fn){
    setOcupado(true);setErro('');setAviso('');
    try{await fn();}catch(e){setErro(messageOf(e));}finally{setOcupado(false);}
  }
  function mesclar(novos){
    const lista=[...new Map([...contatos,...novos].map(c=>[c.telefone,c])).values()];
    if(lista.length>limite)throw new Error(`A carteira comporta até ${limite} contatos.`);
    setRascunho(lista);setConfirmar(false);
  }
  function adicionar(evento){
    evento.preventDefault();
    const numero=normalizarTelefone(telefone);
    if(!nome.trim()||!numero){setErro('Informe o nome e um telefone com DDD.');return;}
    setErro('');
    try{mesclar([{nome:nome.trim(),telefone:numero}]);setNome('');setTelefone('');}
    catch(e){setErro(e.message);}
  }
  function salvar(){
    agir(async()=>{
      const {data}=await api.put(endereco+'/inspetores',{carteira:atual.grupo,inspetores:contatos});
      setCarteirasSalvas(prev=>({...prev,[selecionada]:data}));setRascunho(null);setAviso('Contatos salvos na carteira.');
    });
  }
  function importar(evento){
    const arquivo=evento.target.files?.[0];
    evento.target.value='';
    if(arquivo)agir(async()=>{
      try{mesclar(await lerInspetores(arquivo));setAviso('Revise os contatos e clique em Salvar contatos.');}
      catch(e){setErro(e.message);}
    });
  }
  function enviar(){
    const pedido=crypto.randomUUID();
    setConfirmar(false);setEnvio({pedido,processando:true});
    agir(async()=>{
      try{
        const {data}=await api.post(endereco+'/cobrancas',{pedido,nivel,carteira:atual.grupo,ids:atual.ids,paraGrupo},{timeout:180000});
        setEnvio({pedido,...data});
      }catch(error){
        if([400,401,403,409,503].includes(error.response?.status))setEnvio(null);
        throw error;
      }
    });
  }
  function conectar(){
    setBuscarQR(true);
    agir(async()=>{const {data}=await api.post(sessaoUrl+'/conectar',{});setSessao(data);});
  }
  function carregarGrupos(){
    agir(async()=>{
      const {data}=await api.get(sessaoUrl+'/grupos');
      setGrupos(data);
      if(!data.length)setAviso('Adicione o número da operação ao grupo pelo WhatsApp e carregue novamente.');
    });
  }
  function salvarGrupo(grupo){
    agir(async()=>{
      const {data}=await api.put(endereco+'/grupo',{carteira:atual.grupo,grupo:grupo||null});
      setGruposSalvos(prev=>({...prev,[selecionada]:data.grupo}));setConfirmar(false);setModo('');
      setAviso('Destino da carteira atualizado.');
    });
  }
  function consultar(){
    agir(async()=>{
      const {data}=await api.get(endereco+'/envios/'+envio.pedido);
      setEnvio({pedido:envio.pedido,...data});
    });
  }
  function consultarUltimo(){
    agir(async()=>{
      const {data}=await api.get(endereco+'/ultimo-envio',{params:{carteira:selecionada}});
      setEnvio(data);
      if(!data)setAviso('Você ainda não tem envios registrados para esta carteira.');
    });
  }
  const podeEnviar=conectado&&atual?.ids.length>0&&atual.ids.length<=300&&(paraGrupo||contatos.length>0)&&rascunho===null;
  return <section className="nc-list nc-carteiras" aria-labelledby="nc-carteiras-titulo">
    <div className="nc-carteira-topo"><div><h2 id="nc-carteiras-titulo">Cobrança por WhatsApp</h2>
      <p>Gerencie os destinatários e cobre as NCs pendentes da carteira.</p></div>
      <span className={conectado?'nc-status-conforme':'nc-status-pendente'}>{sessao.ativo?estados[sessao.estado]:whatsapp?'Envio configurado':'Envio indisponível'}</span>
    </div>
    {sessao.ativo&&admin&&!conectado&&<div className="nc-envio-card">
      {!['iniciando','parear'].includes(sessao.estado)&&<button className="button" disabled={ocupado} onClick={conectar}>Conectar número da operação</button>}
      {sessao.estado==='parear'&&<><p>No WhatsApp do número separado, abra Aparelhos conectados e escolha Conectar um aparelho.</p>
        {sessao.qr&&(buscarQR?<img src={sessao.qr} alt="QR Code de pareamento do WhatsApp" width={240} height={240}/>:<button className="button" onClick={()=>setBuscarQR(true)}>Mostrar QR Code</button>)}
      </>}
    </div>}
    <div className="nc-hierarchy">
      <label>Agrupar por<select disabled={ocupado} value={nivel} onChange={e=>{setNivel(e.target.value);setSelecionada('');trocar();}}>
        <option value="supervisor">Supervisor</option><option value="gerente">Gerente</option>
      </select></label>
      <label>Carteira<select disabled={ocupado} value={atual?selecionada:''} onChange={e=>{setSelecionada(e.target.value);trocar();}}>
        <option value="">Selecione uma carteira</option>
        {[...carteiras].sort((a,b)=>a[1].grupo.at(-1).localeCompare(b[1].grupo.at(-1),'pt-BR')).map(([chave,{grupo,ids}])=>
          <option key={chave} value={chave}>{[...grupo].reverse().filter(Boolean).join(' · ')} ({ids.length})</option>)}
      </select></label>
    </div>
    {atual&&<div className="nc-carteira-grid">
      <section>
        <h3>{nivel==='supervisor'?'Inspetores da carteira':'Contatos da carteira'} <small>{contatos.length}/{limite}</small></h3>
        {editar&&<>
          <form className="nc-contato-form" onSubmit={adicionar}>
            <label>Nome<input required maxLength={120} value={nome} disabled={ocupado} onChange={e=>setNome(e.target.value)}/></label>
            <label>WhatsApp<input required type="tel" placeholder="+55 11 99999-9999" value={telefone} disabled={ocupado} onChange={e=>setTelefone(e.target.value)}/></label>
            <button className="button" disabled={ocupado}><FiPlus/> Adicionar</button>
          </form>
          <div className="nc-row-actions">
            <a className="button" href={modelo} download="modelo-inspetores.xlsx"><FiDownload/> Modelo Excel</a>
            <label className="button nc-upload-excel"><FiUpload/> Importar Excel<input type="file" accept=".xlsx" disabled={ocupado} onChange={importar}/></label>
          </div>
        </>}
        <ul className="nc-contato-lista">{contatos.map(c=><li key={c.telefone}>
          <div><strong>{c.nome||'Contato sem nome'}</strong><small>+{c.telefone}</small></div>
          {editar&&<button className="button" aria-label={'Remover '+(c.nome||c.telefone)} disabled={ocupado}
            onClick={()=>{setRascunho(contatos.filter(item=>item.telefone!==c.telefone));setConfirmar(false);}}><FiTrash2/></button>}
        </li>)}</ul>
        {!contatos.length&&<p>Nenhum contato cadastrado.</p>}
        {editar&&rascunho!==null&&<div className="nc-row-actions">
          <button className="button primary" disabled={ocupado} onClick={salvar}>Salvar contatos</button>
          <button className="button" disabled={ocupado} onClick={()=>setRascunho(null)}>Descartar alterações</button>
        </div>}
      </section>
      <section className="nc-envio-card">
        <h3>Enviar cobrança em lote</h3>
        <p><strong>{atual.ids.length}</strong> NCs pendentes nos filtros atuais</p>
        {sessao.ativo&&admin&&conectado&&<div className="nc-row-actions">
          <button className="button" disabled={ocupado} onClick={carregarGrupos}>Carregar grupos do WhatsApp</button>
          {(grupos.length>0||grupoSalvo)&&<label>Grupo vinculado<select value={grupoSalvo||''} disabled={ocupado} onChange={e=>salvarGrupo(e.target.value)}>
            <option value="">Sem grupo</option>
            {grupoSalvo&&!grupos.some(g=>g.id===grupoSalvo)&&<option value={grupoSalvo}>Grupo já vinculado</option>}
            {grupos.map(g=><option value={g.id} key={g.id}>{g.nome||g.id}</option>)}
          </select></label>}
        </div>}
        {sessao.ativo&&grupoSalvo&&<label>Enviar para<select value={paraGrupo?'grupo':'contatos'} disabled={ocupado}
          onChange={e=>{setModo(e.target.value);setConfirmar(false);}}>
          <option value="grupo">Grupo da carteira · uma mensagem</option>
          <option value="contatos">Contatos cadastrados · uma por número</option>
        </select></label>}
        <p><strong>{paraGrupo?1:contatos.length}</strong> {paraGrupo?'grupo':'destinatários'} · mensagem com total e referências das auditorias</p>
        {!conectado&&<p>Conecte o número da operação para liberar o envio direto.</p>}
        {atual.ids.length>300&&<p>Reduza os filtros para enviar até 300 NCs por vez.</p>}
        {confirmar&&podeEnviar?<><p>Destinatário(s): {paraGrupo?(grupos.find(g=>g.id===grupoSalvo)?.nome||'grupo vinculado'):
          contatos.map(c=>c.nome||'+'+c.telefone).join(', ')}.</p><div className="nc-row-actions">
          <button className="button primary" disabled={ocupado} onClick={enviar}>Confirmar envio</button>
          <button className="button" onClick={()=>setConfirmar(false)}>Cancelar</button>
        </div></>:<button className="button primary" disabled={ocupado||!podeEnviar||Boolean(envio)} onClick={()=>setConfirmar(true)}><FiSend/> Enviar no WhatsApp</button>}
        {!envio&&<button className="button" disabled={ocupado||confirmar} onClick={consultarUltimo}>Consultar meu último envio</button>}
        {envio?.processando&&<p>Envio em processamento ou aguardando confirmação. <button className="button" disabled={ocupado} onClick={consultar}>Consultar situação</button></p>}
        {envio?.interrompido&&<p role="alert">O envio parou de registrar progresso. Confira na conversa os destinatários sem confirmação antes de enviar de novo.</p>}
        {envio?.criado&&<p>Registrado em {new Date(envio.criado).toLocaleString('pt-BR')}</p>}
        {envio?.destinatarios&&<p role="status">{envio.destinatarios.filter(item=>item.mensagemId).length} de {envio.destinatarios.length} com registro de envio</p>}
        {envio?.destinatarios&&<ul className="nc-contato-lista">{envio.destinatarios.map(item=><li key={item.telefone}>
          <div><strong>{item.nome||'+'+item.telefone}</strong><small>{item.estado}{item.codigo?' · Código '+item.codigo:''}</small></div>
        </li>)}</ul>}
        {envio&&!envio.processando&&<button className="button" onClick={()=>setEnvio(null)}>Preparar nova cobrança</button>}
      </section>
    </div>}
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {aviso&&<p role="status">{aviso}</p>}
  </section>;
}
