import {useEffect,useState} from 'react';
import {api,messageOf} from '../../services/api';
import {Copiar} from './Comunicar';
const url='/seguranca';
export default function Config(){
  const [c,set]=useState(null),[grupos,lista]=useState([]),[msg,avisar]=useState(''),[busy,esperar]=useState(false),[alterado,editar]=useState(false);
  const [carregando,carregar]=useState(false),[erroGrupos,erroLista]=useState('');
  async function consultar(signal){
    carregar(true);erroLista('');
    try{
      const {data}=await api.get(url+'/grupos',{signal,timeout:110000});
      if(!signal?.aborted)lista(data);
    }catch(e){
      if(!signal?.aborted)erroLista(messageOf(e));
    }finally{if(!signal?.aborted)carregar(false);}
  }
  useEffect(()=>{
    api.get(url+'/config').then(r=>set(r.data)).catch(e=>avisar(messageOf(e)));
    const controller=new AbortController();
    consultar(controller.signal);
    return ()=>controller.abort();
  },[]);
  if(!c)return <p>{msg||'Carregando…'}</p>;
  function campo(nome,check=false){
    return {[check?'checked':'value']:c[nome]??(check?false:''),onChange:e=>{set({...c,[nome]:check?e.target.checked:e.target.value});editar(true);avisar('');}};
  }
  async function salvar(e){
    e.preventDefault();
    const digitos=c.telefone.replace(/\D/g,'');
    if(digitos.length<12&&!c.telefone.trim().startsWith('+')){
      avisar('Inclua o DDI antes do DDD. Para o Brasil, use 55 seguido do DDD e do número.');return;
    }
    if((c.robo||c.avisarGrupo||c.renovar)&&!window.confirm([
      'Salvar as alterações?',
      c.avisarGrupo&&'O grupo selecionado receberá um aviso a cada nova ocorrência.',
      c.robo&&'O robô responderá às mensagens dos líderes com o link.',
      c.renovar&&'O link anterior será invalidado.'
    ].filter(Boolean).join('\n')))return;
    esperar(true);
    try{
      const {data}=await api.put(url+'/config',c);
      set({...c,renovar:false,link:data.link});editar(false);avisar('Configuração salva.');
    }catch(ex){avisar(messageOf(ex));}finally{esperar(false);}
  }
  async function publicar(){
    if(!window.confirm('Enviar o link agora para o grupo selecionado?'))return;
    esperar(true);
    try{avisar((await api.post(url+'/publicar',{confirmar:true},{timeout:120000})).data.estado);}
    catch(ex){avisar(messageOf(ex));}finally{esperar(false);}
  }
  return <form className="st-card" onSubmit={salvar}>
    <h2>Responsável geral do SSMA</h2>
    <p>As duas notificações usam as contas conectadas em Administração. Apenas o protocolo e o link do painel são enviados.</p>
    <div className="st-grid">
      <label>Nome<input required {...campo('nome')}/></label>
      <label>E-mail<input type="email" required {...campo('email')}/></label>
      <label>WhatsApp com DDI e DDD<input placeholder="55 + DDD + número" type="tel" required {...campo('telefone')}/></label>
    </div>
    <details><summary>Feriados locais da CAT (opcional)</summary>
      <p>O painel pula sábados, domingos e as datas informadas ao calcular o próximo dia útil.</p>
      <label>Datas em AAAA-MM-DD, separadas por espaço<input placeholder="2026-12-25 2027-01-01" {...campo('feriados')}/></label>
    </details>
    <h2>Formulário da liderança</h2>
    <label className="st-check"><input type="checkbox" {...campo('ativo',true)}/>Receber comunicações e notificar o responsável</label>
    {c.link&&<><Copiar url={c.link}/><label className="st-check"><input type="checkbox" {...campo('renovar',true)}/>Gerar outro link e invalidar o atual ao salvar</label></>}
    <h2>Grupo de líderes</h2>
    <label>Grupo da conta conectada<select {...campo('grupo')}><option value="">Sem grupo</option>
      {c.grupo&&!grupos.find(g=>g.id===c.grupo)&&<option value={c.grupo}>Grupo salvo</option>}
      {grupos.map(g=><option key={g.id} value={g.id}>{g.nome}</option>)}</select></label>
    <button type="button" className="button" disabled={busy||carregando} onClick={()=>consultar()}>{carregando?'Consultando grupos…':'Atualizar grupos'}</button>
    {erroGrupos?<p role="alert">{erroGrupos}</p>:!carregando&&!grupos.length&&<p>Nenhum grupo encontrado. Inclua o número da plataforma no grupo de líderes e clique em Atualizar grupos.</p>}
    <label className="st-check"><input type="checkbox" disabled={!c.robo&&(!c.grupo||!c.ativo)} {...campo('robo',true)}/>Responder às mensagens dos líderes com o link</label>
    <label className="st-check"><input type="checkbox" disabled={!c.avisarGrupo&&(!c.grupo||!c.ativo)} {...campo('avisarGrupo',true)}/>Avisar o grupo a cada nova ocorrência</label>
    <p>O grupo receberá um aviso com o link do formulário, sem nomes, contrato, protocolo ou dados de saúde. Os alertas privados continuam separados.</p>
    {!c.grupo&&<p>Você pode salvar o formulário e receber avisos privados sem selecionar um grupo.</p>}
    <p>Qualquer pessoa com o link poderá se cadastrar e registrar uma ocorrência. Mantenha o grupo restrito às lideranças.</p>
    <div className="st-row"><button className="button primary" disabled={busy}>Salvar configuração</button>
    <button className="button" disabled={busy||alterado||!c.link||!c.grupo} type="button" onClick={publicar}>Publicar link no grupo</button></div>
    {msg&&<p role="status">{msg}</p>}
  </form>;
}