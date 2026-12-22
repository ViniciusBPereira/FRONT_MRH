import {useEffect,useRef,useState} from 'react';
import {FiShield,FiCheckCircle} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';
import './ssma.css';

const base='/ssma-publico';
const saudes=['Em atendimento','Liberado','Com restrição','Afastado','Retorno','Sem atendimento médico','A confirmar'];
const chave=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
export function Escolha({label,opcoes,...props}){
  return <label>{label}<select required {...props}><option value="">Selecione</option>{opcoes.map(o=><option key={o}>{o}</option>)}</select></label>;
}
export function Copiar({url}){
  const [aviso,set]=useState('');
  return <div className="st-link"><input readOnly value={url} aria-label="Link" onFocus={e=>e.target.select()}/><button type="button" className="button" onClick={async()=>{
    try{await navigator.clipboard.writeText(url);set('Copiado');}catch{set('Selecione e copie o link');}
  }}>{aviso||'Copiar link'}</button></div>;
}
function Contrato({token}){
  const [q,buscar]=useState(''),[cr,escolher]=useState(''),[itens,listar]=useState([]),[info,avisar]=useState('');
  const [aberto,abrir]=useState(false),[indice,marcar]=useState(-1);
  const campo=useRef(null);
  const visivel=aberto&&itens.length>0;
  function selecionar(item){
    buscar(item);escolher(item);listar([]);abrir(false);marcar(-1);avisar('CR selecionado.');
    campo.current.setCustomValidity('');
  }
  useEffect(()=>{
    if(!q.trim()||cr)return;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const {data}=await api.get(base+'/crs',{params:{q:q.trim()},headers:{'X-SSMA-Link':token},signal:controller.signal});
        if(controller.signal.aborted)return;
        const exato=data.crs.find(item=>item===q.trim().toUpperCase());
        if(exato&&data.crs.length===1){selecionar(exato);return;}
        listar(data.crs);
        if(exato)campo.current.setCustomValidity('');
        avisar(data.crs.length?'Escolha o CR na lista.':'Nenhum CR encontrado. Confira o código ou avise o SSMA.');
      }catch(e){if(!controller.signal.aborted)avisar(messageOf(e));}
    },300);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[q,cr,token]);
  function digitar(e){
    const valor=e.target.value;
    e.target.setCustomValidity(valor?'Escolha um CR cadastrado.':'');
    buscar(valor);escolher('');listar([]);marcar(-1);abrir(true);avisar(valor.trim()?'Pesquisando…':'');
  }
  function navegar(e){
    if(e.key==='Escape'){abrir(false);marcar(-1);return;}
    if(!itens.length)return;
    if(e.key==='Enter'&&visivel&&indice>=0){e.preventDefault();selecionar(itens[indice]);return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();abrir(true);
    const proximo=e.key==='ArrowDown'?(indice+1)%itens.length:indice<=0?itens.length-1:indice-1;
    marcar(proximo);
    requestAnimationFrame(()=>document.getElementById('cr-opcao-'+proximo)?.scrollIntoView({block:'nearest'}));
  }
  return <div className="st-cr">
    <label htmlFor="cr-contrato">CR do contrato</label>
    <input id="cr-contrato" ref={campo} name="cr" type="text" autoComplete="off" placeholder="Digite o código e escolha o CR"
      value={q} maxLength={40} required role="combobox" aria-autocomplete="list" aria-expanded={visivel}
      aria-controls="cr-opcoes" aria-describedby="cr-info" aria-activedescendant={visivel&&indice>=0?'cr-opcao-'+indice:undefined}
      onChange={digitar} onFocus={()=>abrir(true)} onBlur={()=>abrir(false)} onKeyDown={navegar}/>
    <ul id="cr-opcoes" role="listbox" aria-label="CRs encontrados" hidden={!visivel}>
      {itens.map((item,i)=><li key={item} id={'cr-opcao-'+i} role="option" aria-selected={i===indice}
        onMouseDown={e=>e.preventDefault()} onClick={()=>selecionar(item)}>{item}</li>)}
    </ul>
    <small id="cr-info" role="status">{info}</small>
  </div>;
}

export default function Comunicar(){
  const token=location.hash.slice(1),acompanhamento=location.pathname==='/acompanhar-acidente';
  const [passo,mudar]=useState(0),[lider,setLider]=useState(''),[fim,setFim]=useState('');
  const [pedido]=useState(()=>crypto.randomUUID()),[acesso]=useState(chave);
  const [erro,setErro]=useState(''),[ocupado,setOcupado]=useState(false),[trajeto,local]=useState(false),[foto,setFoto]=useState(false);
  const titulos=['Cadastro rápido','Identificação','Ocorrência','Acidente e atendimento'];
  async function enviar(e){
    e.preventDefault();
    if(ocupado)return;
    const form=e.currentTarget,body=new FormData(form);
    setOcupado(true);setErro('');
    try{
      const config={headers:{'X-SSMA-Link':token},timeout:60000};
      if(acompanhamento){
        await api.post(base+'/saude',{acesso:token,...Object.fromEntries(body)});
        setFim('Atualização recebida');
      }else if(passo===0){
        const {data}=await api.post(base+'/cadastro',{nome:body.get('nome'),telefone:body.get('telefone')},config);
        setLider(data.id);mudar(1);
      }else if(passo<3)mudar(passo+1);
      else{
        body.set('pedido',pedido);body.set('acesso',acesso);body.set('liderId',lider);
        if(!foto)body.delete('arquivo');
        const {data}=await api.post(base+'/comunicar',body,config);
        setFim('Comunicação #'+data.protocolo+' registrada');
      }
      window.scrollTo(0,0);
    }catch(ex){setErro(messageOf(ex));}finally{setOcupado(false);}
  }
  const campo=(nome,label,props={})=><label>{label}<input name={nome} required maxLength={160} {...props}/></label>;
  const saude=<Escolha name="saude" label="Situação atual do colaborador" opcoes={saudes}/>;
  return <main className="st st-public"><section className="st-card">
    <header><FiShield/> Segurança do Trabalho</header>
    {fim?<div className="st-done"><FiCheckCircle/><h1>{fim}</h1>{!acompanhamento&&<>
      <p>Guarde o protocolo. Para atualizar a situação do colaborador, salve este link privado. Não o compartilhe no grupo.</p>
      <Copiar url={location.origin+'/acompanhar-acidente#'+acesso}/>
      <a href={'/acompanhar-acidente#'+acesso}>Atualizar acompanhamento</a>
    </>}</div>:<>
    <h1>{acompanhamento?'Acompanhamento de saúde':'Comunicar acidente'}</h1>
    <p>{acompanhamento?'Informe a situação atual ao SSMA.':'Priorize o atendimento ao colaborador. Depois, comunique o ocorrido ao SSMA. Não envie fotos ou dados de saúde pelo grupo.'}</p>
    {!acompanhamento&&<><progress max="4" value={passo+1}/><h2>{passo+1} de 4 · {titulos[passo]}</h2></>}
    <form onSubmit={enviar}>
      {acompanhamento?<>{saude}<label>Observação<textarea name="nota" required maxLength={800}/></label></>:<>
        <fieldset hidden={passo!==0} disabled={passo!==0}>
          {campo('nome','Seu nome completo',{autoComplete:'name',minLength:3})}
          {campo('telefone','Telefone com DDD',{type:'tel',autoComplete:'tel',maxLength:20})}
          <p>Esse cadastro identifica quem comunica a ocorrência. O painel de acidentes é restrito ao SSMA.</p>
        </fieldset>
        <fieldset hidden={passo!==1} disabled={passo<1}>
          {campo('colaborador','Nome do colaborador')}{campo('matricula','Matrícula',{maxLength:40})}
          {campo('cliente','Cliente')}<Contrato token={token}/>
        </fieldset>
        <fieldset hidden={passo!==2} disabled={passo<2}>
          {campo('ocorrido','Data e hora do acidente (Brasília)',{type:'datetime-local'})}
          {campo('inicio','Início da jornada',{type:'time'})}
          <Escolha name="local" label="Onde aconteceu?" opcoes={['Na unidade','No trajeto','Outro local']} onChange={e=>local(e.target.value==='No trajeto')}/>
          {campo('ponto',trajeto?'Rua e referência':'Ponto exato da ocorrência',{maxLength:400})}
          {trajeto&&campo('cidade','Cidade',{maxLength:120})}
        </fieldset>
        <fieldset hidden={passo!==3} disabled={passo<3}>
          <label>O que aconteceu?<textarea required name="descricao" maxLength={3000} placeholder="Descreva os fatos, sem atribuir culpa."/></label>
          {campo('parte','Parte do corpo atingida')}
          <Escolha name="lado" label="Lado atingido" opcoes={['Direito','Esquerdo','Ambos','Não se aplica','A confirmar']}/>
          {campo('atendimento','Onde foi atendido?',{placeholder:'Se não houve, informe sem atendimento',maxLength:300})}
          {saude}
          {campo('observacao','Observação sobre o atendimento (opcional)',{required:false,maxLength:800})}
          <Escolha name="obito" label="Houve óbito?" opcoes={['Não','Sim','A confirmar']}/>
          {campo('testemunhas','Testemunhas e contato',{placeholder:'Se não houve, informe sem testemunhas',maxLength:500})}
          <label>Foto do local · JPG ou PNG até 8 MB<input type="file" name="arquivo" accept="image/jpeg,image/png" onChange={e=>setFoto(!!e.target.files.length)}/></label>
          {!foto&&campo('semFoto','Se não houver foto, informe o motivo',{maxLength:300})}
        </fieldset>
      </>}
      {erro&&<p className="st-error" role="alert">{erro}</p>}
      <div className="st-row">{!acompanhamento&&passo>0&&<button className="button" disabled={ocupado} type="button" onClick={()=>{mudar(passo-1);setErro('');}}>Voltar</button>}
      <button className="button primary" disabled={ocupado}>{ocupado?'Aguarde…':acompanhamento?'Atualizar SSMA':passo===3?'Comunicar ao SSMA':'Continuar'}</button></div>
    </form></>}
  </section></main>;
}
