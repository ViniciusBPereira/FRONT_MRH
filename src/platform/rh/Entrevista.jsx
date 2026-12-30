import {useEffect,useState} from 'react';
import axios from 'axios';
import {FiCheckCircle,FiChevronRight,FiLock} from 'react-icons/fi';
import './rh.css';

const publico=axios.create({baseURL:import.meta.env.VITE_API_BASE||'/api',timeout:30000});
const etapas=['Seu trabalho','Sua experiência','Sua saída','Sua opinião'];
const grupos=[['genero','escala','horario','funcao','posto'],['recepcao','treinamento','atividades','lideranca','relacao','materiais','estrutura'],['conhecimentoPrevio','esclarecido','motivo'],['retorno','melhoria','indicacao','comentario']];
const token=window.location.hash.slice(1);
function Identificacao({abrir}){
  const [erro,falha]=useState(''),[ocupado,esperar]=useState(false);
  const [nome,digitar]=useState(''),[opcoes,listar]=useState(null);
  async function buscar(escolha){
    if(ocupado)return;
    esperar(true);falha('');
    try{
      const {data}=await publico.post('/entrevista/identificar',{nome,escolha});
      if(data.opcoes)listar(data.opcoes);
      else abrir(data);
      window.scrollTo(0,0);
    }catch(e){
      if(e.response?.status===404)listar(null);
      falha(e.response?.data?.mensagem||'Não foi possível consultar a entrevista. Verifique sua conexão.');
    }finally{esperar(false);}
  }
  if(opcoes)return <section aria-label="Seleção de cadastro">
    <h2>Qual é o seu cadastro?</h2>
    <p>Encontramos mais de um cadastro com esse nome. Confira a matrícula, o CR e a função antes de continuar.</p>
    <div className="rh-opcoes" aria-busy={ocupado}>
      {opcoes.map(o=><button type="button" key={o.escolha} disabled={ocupado} onClick={()=>buscar(o.escolha)}>
        <span><strong>{o.nome} · Matrícula {o.matricula}</strong>
        <small>CR {o.cr} · {o.funcao||'Função não informada'}</small></span><FiChevronRight aria-hidden="true"/>
      </button>)}
    </div>
    {ocupado&&<p role="status">Abrindo sua entrevista…</p>}
    {erro&&<p role="alert">{erro}</p>}
    <button type="button" disabled={ocupado} onClick={()=>{listar(null);falha('');}}>Voltar</button>
    <p className="rh-note">Em caso de dúvida, peça o QR Code individual ao RH.</p>
  </section>;
  return <form onSubmit={e=>{e.preventDefault();buscar();}} autoComplete="off">
    <h2>Encontre sua entrevista</h2>
    <p>Digite seu nome completo como consta no cadastro do RH.</p>
    <label className="rh-field">Nome completo
      <input name="nome" disabled={ocupado} value={nome} onChange={e=>digitar(e.target.value)} autoCapitalize="words" maxLength={200} required placeholder="Como consta no seu cadastro"/>
    </label>
    {erro&&<p role="alert">{erro}</p>}
    <div className="rh-actions"><button className="rh-primary" disabled={ocupado}>{ocupado?'Buscando…':'Abrir minha entrevista'} <FiChevronRight/></button></div>
    <p className="rh-note"><FiLock/> Suas respostas serão vinculadas ao seu desligamento. Se precisar de ajuda, procure o RH.</p>
  </form>;
}
export default function Entrevista(){
  const [chave,acessar]=useState(token);
  const [form,setForm]=useState(),[r,setR]=useState({}),[passo,ir]=useState(0),[erro,falha]=useState(''),[fim,finalizar]=useState(false),[ocupado,esperar]=useState(false);
  useEffect(()=>{
    if(!token)return;
    if(!/^[a-f0-9]{64}$/.test(token)){falha('Abra o link individual ou leia o QR Code fornecido pelo RH.');return;}
    const controller=new AbortController();
    publico.get('/entrevista',{headers:{'X-Entrevista':token},signal:controller.signal}).then(({data})=>{setForm(data);setR(data.iniciais);})
      .catch(e=>{if(!controller.signal.aborted)falha(e.response?.data?.mensagem||'Não foi possível abrir a entrevista. Verifique sua conexão.');});
    return ()=>controller.abort();
  },[]);
  function alterar(id,v){setR(atual=>({...atual,[id]:v}));}
  function mover(indice){falha('');ir(indice);window.scrollTo(0,0);}
  async function enviar(e){
    e.preventDefault();
    if(ocupado)return;
    if(passo<3){mover(passo+1);return;}
    esperar(true);falha('');
    try{await publico.post('/entrevista',{respostas:r},{headers:{'X-Entrevista':chave}});finalizar(true);acessar('');setR({});setForm(null);window.scrollTo(0,0);}
    catch(ex){falha(ex.response?.data?.mensagem||'Não foi possível salvar. Verifique a conexão.');}
    finally{esperar(false);}
  }
  return <main className="rh rh-public">
    <section className="rh-paper">
      <header><span>GRUPO GPS &nbsp; / &nbsp; RH</span><h1>Entrevista de desligamento</h1></header>
      {fim?<div className="rh-success"><FiCheckCircle/><h2>Entrevista recebida</h2><p>Agradecemos por compartilhar sua experiência. Você já pode fechar esta página.</p></div>:!chave?<Identificacao abrir={({chave,form})=>{acessar(chave);setForm(form);setR(form.iniciais);}}/>:!form?<p role="status">{erro||'Abrindo sua entrevista…'}</p>:<>
        <p>Olá, <b>{form.primeiroNome}</b>. {passo===0?'Revise os campos preenchidos e responda com sua opinião.':''}</p>
        <div className="rh-between"><h2>{etapas[passo]}</h2><span>{passo+1} de 4</span></div>
        {passo===0&&form.tempoCasa&&<p className="rh-tenure">Tempo de casa · <strong>{form.tempoCasa}</strong></p>}
        <progress value={passo+1} max={4}/>
        <form onSubmit={enviar}>
          {form.perguntas.filter(q=>grupos[passo].includes(q.id)).map(({id,titulo,opcoes,opcional})=>{
            if(id==='melhoria'){
              const escolhas=r.melhoria||[];
              return <fieldset key={id} className="rh-multi"><legend>{titulo}</legend>
                <p>Marque uma ou mais opções.</p>
                {opcoes.map((v,i)=><label key={v}><input type="checkbox" checked={escolhas.includes(v)}
                  required={i===0&&!escolhas.length}
                  onChange={e=>alterar(id,e.target.checked?[...escolhas,v]:escolhas.filter(x=>x!==v))}/>{v}</label>)}
              </fieldset>;
            }
            const props={name:id,value:r[id]||'',required:!opcional,onChange:e=>alterar(id,e.target.value)};
            const label=<>{titulo}{opcional&&<small> (opcional)</small>}</>;
            if(opcoes&&opcoes.length<=4)return <fieldset key={id}><legend>{label}</legend><div className="rh-choices">{opcoes.map(v=>
              <label key={v}><input type="radio" {...props} checked={r[id]===v} value={v}/>{v}</label>)}</div></fieldset>;
            return <label className="rh-field" key={id}>{label}
              {opcoes?<select {...props}><option value="">Selecione uma opção</option>{opcoes.map(v=><option key={v}>{v}</option>)}</select>:
              id==='comentario'?<textarea {...props} rows={4} maxLength={2000}/>:<input {...props} maxLength={250} placeholder={id==='escala'?'Ex. 6 × 1':id==='horario'?'Ex. 8h às 17h':''}/>}</label>;
          })}
          {erro&&<p role="alert">{erro}</p>}
          <div className="rh-actions">{!token&&passo===0&&<button type="button" onClick={()=>{acessar('');setForm(null);setR({});falha('');}}>Trocar pessoa</button>}{passo>0&&<button type="button" disabled={ocupado} onClick={()=>mover(passo-1)}>Voltar</button>}
          <button className="rh-primary" disabled={ocupado}>{ocupado?'Enviando…':passo===3?'Enviar entrevista':'Continuar'} <FiChevronRight/></button></div>
        </form>
        <p className="rh-note"><FiLock/> Suas respostas serão vinculadas à sua rescisão e poderão ser consultadas pelo RH autorizado. Se este convite não for seu, feche a página e avise o RH.</p>
      </>}
    </section>
  </main>;
}
