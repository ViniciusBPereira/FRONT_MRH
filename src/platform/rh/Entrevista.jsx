import {useEffect,useState} from 'react';
import axios from 'axios';
import {FiCheckCircle,FiChevronRight,FiLock} from 'react-icons/fi';
import './rh.css';

const publico=axios.create({baseURL:import.meta.env.VITE_API_BASE||'/api',timeout:30000});
const etapas=['Seu trabalho','Sua experiência','Sua saída','Sua opinião'];
const grupos=[['genero','escala','horario','funcao','posto','tempo'],['recepcao','treinamento','atividades','lideranca','relacao','materiais','estrutura'],['tipo','esclarecido','motivo'],['retorno','melhoria','indicacao','comentario']];
const token=window.location.hash.slice(1);
function Identificacao({abrir}){
  const [erro,falha]=useState(''),[ocupado,esperar]=useState(false);
  async function buscar(event){
    event.preventDefault();
    if(ocupado)return;
    const campos=new FormData(event.currentTarget);
    esperar(true);falha('');
    try{
      const {data}=await publico.post('/entrevista/identificar',{nome:campos.get('nome'),matricula:campos.get('matricula')});
      abrir(data);
      window.scrollTo(0,0);
    }catch(e){falha(e.response?.data?.mensagem||'Não foi possível consultar a entrevista. Verifique sua conexão.');}
    finally{esperar(false);}
  }
  return <form onSubmit={buscar} autoComplete="off">
    <h2>Encontre sua entrevista</h2>
    <p>Confirme seus dados para abrir o formulário com as informações do seu contrato já preenchidas.</p>
    <label className="rh-field">Nome completo
      <input name="nome" autoCapitalize="words" maxLength={200} required placeholder="Como consta no seu cadastro"/>
    </label>
    <label className="rh-field">Matrícula
      <input name="matricula" inputMode="numeric" maxLength={20} required placeholder="Inclua os zeros à esquerda"/>
    </label>
    {erro&&<p role="alert">{erro}</p>}
    <div className="rh-actions"><button className="rh-primary" disabled={ocupado}>{ocupado?'Buscando…':'Abrir minha entrevista'} <FiChevronRight/></button></div>
    <p className="rh-note"><FiLock/> Sem a matrícula? Peça ao RH o QR Code individual. Suas respostas são identificadas.</p>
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
  function alterar(id,v){setR(atual=>({...atual,[id]:v,...(id==='tipo'?{esclarecido:''}:{})}));}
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
        <progress value={passo+1} max={4}/>
        <form onSubmit={enviar}>
          {form.perguntas.filter(q=>grupos[passo].includes(q.id)).map(({id,titulo,opcoes,opcional})=>{
            if(id==='esclarecido'&&(!r.tipo||['3','4','5','11','17'].includes(r.tipo.split(' ')[0])))return null;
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
