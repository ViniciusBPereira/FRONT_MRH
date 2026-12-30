import {useCallback,useEffect,useState} from 'react';
import {FiDownload,FiPause,FiPlay,FiSearch,FiX} from 'react-icons/fi';
import {useAuth} from '../Auth';
import {api,messageOf} from '../../services/api';
import {VENCIDO,SEM_ASO,A_VENCER,agrupar,conferirListas,gerarPlanilha,hojeUtc,lerBase,lerBuscada,lerExportacao,lerLogin,montarAssunto,montarTexto,nomeArquivo,paraBase64} from './planilhas';
import Status from './Status';
import './asos.css';

const url='/asos';
const mensagemDe=e=>e.isAxiosError?messageOf(e):e.message;
const estados={pendente:'Na fila',criando:'Criando…',pronto:'Pronto',sem_para:'Conferir rascunho',enviado:'Enviado',incerto:'Conferir envio',erro:'Erro',cancelado:'Cancelado'};

function baixar(bytes,nome){
  const link=document.createElement('a'),endereco=URL.createObjectURL(new Blob([bytes]));
  link.href=endereco;link.download=nome;link.click();
  setTimeout(()=>URL.revokeObjectURL(endereco),1000);
}

export default function Painel(){
  const {can}=useAuth(),operar=can('asos','operar'),podeEnviar=can('asos','enviar');
  const [base,setBase]=useState(null),[lote,setLote]=useState(null),[resultado,setResultado]=useState(null);
  const [vencidos,setVencidos]=useState(null),[aVencer,setAVencer]=useState(null);
  const [marcados,marcar]=useState(new Set()),[modo,setModo]=useState('conferir'),[emailTeste,setEmailTeste]=useState(''),[busca,setBusca]=useState(null);
  const [ocupado,setOcupado]=useState(''),[erro,setErro]=useState(''),[aviso,setAviso]=useState('');

  const atualizar=useCallback(async()=>{
    try{setLote((await api.get(url+'/lote')).data);}catch(e){setErro(messageOf(e));}
  },[]);
  useEffect(()=>{
    api.get(url+'/gerentes').then(r=>setBase(r.data)).catch(e=>setErro(messageOf(e)));
    atualizar();
  },[atualizar]);
  const andamento=Boolean(lote?.trabalhando);
  useEffect(()=>{
    if(!andamento)return;
    const id=setInterval(atualizar,4000);
    return()=>clearInterval(id);
  },[andamento,atualizar]);

  async function executar(nome,fn){
    setOcupado(nome);setErro('');setAviso('');
    try{await fn();}catch(e){setErro(mensagemDe(e));}finally{setOcupado('');}
  }
  const importarBase=e=>{
    e.preventDefault();
    const form=e.currentTarget,dados=new FormData(form);
    executar('base',async()=>{
      const emails=dados.get('emails');
      const linhas=await lerBase(dados.get('base'),emails?.size?emails:null);
      if(base.length&&!window.confirm(`Substituir a base atual de ${base.length} CRs por ${linhas.length} CRs?`))return;
      await api.put(url+'/gerentes',{linhas},{timeout:60000});
      setBase(linhas);setResultado(null);form.reset();
      setAviso(linhas.length+' CRs salvos na base.');
    });
  };
  function mostrar(v,a){
    conferirListas(v,a);
    const r=agrupar([...v,...a],base);
    if(!r.gerentes.length)throw Error('Nenhum CR das listas está na base de gerentes.');
    setResultado({...r,vencidos:v.length,aVencer:a.length});
    marcar(new Set(r.gerentes.map(g=>g.nome)));
    return r.gerentes;
  }
  const montar=e=>{
    e.preventDefault();
    executar('montar',async()=>mostrar(...await Promise.all([lerExportacao(vencidos),lerExportacao(aVencer)])));
  };
  const buscar=e=>{
    e.preventDefault();
    if(modo==='enviar'&&!window.confirm('Buscar no SmartVC e ENVIAR um e-mail para cada gerente com pendências, sem outra confirmação?'))return;
    executar('buscar',async()=>{
      const inicio=Date.now();
      setResultado(null);setBusca({inicio,etapa:0});
      let gerentes;
      try{gerentes=await trazerListas();}
      catch(ex){setBusca({inicio,fim:Date.now(),erro:mensagemDe(ex)});return;}
      if(modo!=='conferir')await mandar(modo==='teste'?gerentes.slice(0,3):gerentes,modo);
    });
  };
  async function trazerListas(){
      await api.post(url+'/smartvc');
      let r;
      for(let falhas=0;;){
        await new Promise(resolve=>setTimeout(resolve,3000));
        try{r=(await api.get(url+'/smartvc')).data;falhas=0;}catch(ex){if(ex.response||++falhas>5)throw ex;continue;}
        if(r.estado!=='buscando')break;
        setBusca(b=>({...b,etapa:r.etapa||0}));
      }
      if(r.estado!=='pronto')throw Error(r.mensagem||'A busca foi interrompida. Tente de novo.');
      setBusca(b=>({...b,etapa:4}));
      const v=await lerBuscada(r.listas.vencidos,'Vencidos'),a=await lerBuscada(r.listas.aVencer,'A vencer em 60 dias');
      const gerentes=mostrar(v,a);
      setBusca(b=>({...b,fim:Date.now(),vencidos:v.length,aVencer:a.length}));
      return gerentes;
  }
  const enviarLogin=e=>{
    e.preventDefault();
    const form=e.currentTarget,arquivo=new FormData(form).get('login');
    executar('login',async()=>{
      const itens=lerLogin(await arquivo.text());
      await api.post(url+'/smartvc/sessao',{itens},{timeout:180000});
      form.reset();setBusca(null);
      setAviso('Login do SmartVC salvo no servidor. Já pode buscar.');
    });
  };
  const alternar=nome=>marcar(atual=>{const n=new Set(atual);if(!n.delete(nome))n.add(nome);return n;});
  // modo: rascunho, teste (envia para um único e-mail de teste) ou enviar.
  async function mandar(gerentes,modo){
    const teste=modo==='teste',rascunhos=[],hoje=hojeUtc();
    for(const g of gerentes)rascunhos.push({gerente:g.nome,email:teste?emailTeste.trim().toLowerCase():g.email,
      assunto:(teste?'[TESTE] ':'')+montarAssunto(g),texto:montarTexto(g),arquivo:nomeArquivo(g),base64:paraBase64(await gerarPlanilha(g,hoje))});
    const pedido={rascunhos,modo:modo==='rascunho'?'rascunho':'enviar',repetir:teste};
    const postar=dados=>api.post(url+'/lotes',dados,{timeout:120000});
    let resposta;
    try{resposta=await postar(pedido);}
    catch(e){
      const repetidos=e.response?.data?.repetidos;
      if(!repetidos||!window.confirm(`Já houve envio nas últimas 20 horas para: ${repetidos.join(', ')}. Enviar de novo?`))throw e;
      resposta=await postar({...pedido,repetir:true});
    }
    setLote(resposta.data);
  }
  const criar=()=>{
    const escolhidos=resultado.gerentes.filter(g=>marcados.has(g.nome)),n=escolhidos.length;
    if(!window.confirm(modo==='enviar'?`ENVIAR ${n} e-mail(s) para os gerentes marcados? Não dá para desfazer.`:
      modo==='teste'?`Enviar ${Math.min(n,3)} e-mail(s) de teste para ${emailTeste}?`:`Criar ${n} rascunho(s) na conta compartilhada do Outlook? Nenhum e-mail será enviado.`))return;
    executar('criar',()=>mandar(modo==='teste'?escolhidos.slice(0,3):escolhidos,modo==='conferir'?'rascunho':modo));
  };
  const comando=(caminho)=>executar('fila',async()=>{
    let {data}=await api.post(url+caminho);
    setLote(data);
    if(caminho!=='/continuar')return;
    // Dá tempo de a fila tentar o próximo item e avisa se ela parou de novo.
    await new Promise(resolve=>setTimeout(resolve,2500));
    ({data}=await api.get(url+'/lote'));
    setLote(data);
    if(!data.trabalhando&&data.aviso)throw Error('Tentei continuar às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+', mas a fila parou de novo pelo mesmo motivo.');
  });

  const itens=lote?.rascunhos||[],pendentes=itens.filter(r=>r.estado==='pendente').length;
  const problemas=itens.filter(r=>['sem_para','incerto','erro'].includes(r.estado)),terminou=!andamento&&!pendentes;
  const comErro=itens.filter(r=>r.estado==='erro'&&r.tem_arquivo).length;
  const tabela=lista=><div className="asos-tabela"><table><thead><tr><th>Gerente</th><th>Situação</th><th>Destinatário ou detalhe</th></tr></thead>
    <tbody>{lista.map(r=><tr key={r.id}><td>{r.gerente}</td><td><span className={'asos-estado '+r.estado}>{estados[r.estado]}</span></td>
      <td>{r.detalhe}{operar&&r.estado==='erro'&&r.tem_arquivo&&<button type="button" className="button" disabled={Boolean(ocupado)} onClick={()=>window.confirm('Conferiu a pasta Rascunhos? Tentar de novo pode criar um rascunho repetido.')&&comando(`/rascunhos/${r.id}/repetir`)}>Tentar de novo</button>}</td></tr>)}</tbody></table></div>;
  if(!base)return <p>{erro||'Carregando…'}</p>;
  const feitos=itens.filter(r=>['pronto','sem_para','enviado','incerto','erro'].includes(r.estado)).length;
  return <div className="asos">
    <div className="page-heading"><div><span className="eyebrow">SAÚDE OCUPACIONAL</span><h1>ASOs vencidos e a vencer</h1>
      <p>Busque as listas no SmartVC e mande a cada gerente a planilha dos seus colaboradores.</p></div></div>
    <Status busca={busca} lote={lote}>
      {operar&&pendentes>0&&<div className="asos-acoes">
        {pendentes>0&&!andamento&&<button type="button" className="button primary" disabled={Boolean(ocupado)} onClick={()=>comando('/continuar')}><FiPlay/> {ocupado==='fila'?'Tentando…':'Continuar'}</button>}
        {andamento&&!lote.aviso&&<button type="button" className="button" disabled={Boolean(ocupado)} onClick={()=>comando('/pausar')}><FiPause/> Pausar</button>}
        <button type="button" className="button" disabled={Boolean(ocupado)} onClick={()=>window.confirm(`Cancelar de vez os ${pendentes} que faltam? Não dá para retomar depois. Para só dar um tempo, use Pausar.`)&&comando('/parar')}><FiX/> Cancelar o que falta</button>
      </div>}
      {operar&&terminou&&comErro>0&&(lote.modo!=='enviar'||podeEnviar)&&<div className="asos-acoes">
        <button type="button" className="button primary" disabled={Boolean(ocupado)} onClick={()=>window.confirm(`${lote.modo==='enviar'?'Retomar o ENVIO':'Retomar a criação de rascunhos'} dos ${comErro} que deram erro? Se a mensagem já estiver nos Rascunhos, pode ficar repetida lá.`)&&comando('/repetir-erros')}><FiPlay/> {ocupado==='fila'?'Retomando…':`Retomar os ${comErro} com erro`}</button>
      </div>}
    </Status>
    {erro&&<p role="alert" className="asos-erro">{erro}</p>}
    {aviso&&<p role="status" className="asos-aviso">{aviso}</p>}

    <section className="asos-card"><h2>1. Base de gerentes</h2>
      <p>{base.length?`${base.length} CRs de ${new Set(base.map(b=>b.gerente)).size} gerentes.`:'A base ainda está vazia.'}</p>
      {can('asos','configurar')?<details open={!base.length}><summary>{base.length?'Substituir a base':'Importar a base'}</summary>
        <form onSubmit={importarBase}>
          <label>Base de gerentes (.xlsx)<input type="file" name="base" accept=".xlsx" required/><small>Colunas: Código do CR, Nome Gerente e, se houver, Email Gerente.</small></label>
          <label>E-mails dos gerentes (.xlsx, opcional)<input type="file" name="emails" accept=".xlsx"/><small>Colunas: Nome Gerente e Email Gerente.</small></label>
          <button className="button" disabled={Boolean(ocupado)}>{ocupado==='base'?'Salvando…':'Salvar base'}</button>
        </form></details>:!base.length&&<p>Peça a quem configura os ASOs para importar a base.</p>}
    </section>

    {operar&&base.length>0&&<section className="asos-card"><h2>2. Buscar no SmartVC</h2>
      <form onSubmit={buscar}>
        <fieldset disabled={Boolean(ocupado)}><legend>Quando a busca terminar</legend>
          {[['conferir','Só mostrar a relação para eu conferir'],['rascunho','Criar um rascunho para cada gerente'],
            ...(podeEnviar?[['teste','Enviar 3 e-mails de teste para um só endereço'],['enviar','Enviar o e-mail para cada gerente']]:[])]
            .map(([valor,rotulo])=><label key={valor} className="asos-check"><input type="radio" name="modo" checked={modo===valor} onChange={()=>setModo(valor)}/>{rotulo}</label>)}
        </fieldset>
        {modo==='teste'&&<label>E-mail que vai receber o teste<input type="email" required value={emailTeste} onChange={e=>setEmailTeste(e.target.value)}/></label>}
        <button className="button primary" disabled={Boolean(ocupado)||andamento||(modo!=='conferir'&&pendentes>0)}><FiSearch/> {ocupado==='buscar'?'Buscando…':'Buscar no SmartVC'}</button>
        {!ocupado&&(andamento||(modo!=='conferir'&&pendentes>0))&&<small>{andamento?'Botão bloqueado até a fila atual terminar.':'Botão bloqueado: há itens parados na fila. Clique em Continuar ou em Cancelar o que falta, no painel de status.'}</small>}
        <small>O CPF não é guardado no servidor nem vai para as planilhas.</small>
      </form>
      {can('asos','configurar')&&<details open={/pediu login/.test(busca?.erro||'')||undefined}><summary>Login do SmartVC</summary>
        <p>Use quando a busca pedir login. Entre no SmartVC no seu computador e envie aqui o arquivo sessao.json. Ele vale como uma senha: não mande para ninguém.</p>
        <form onSubmit={enviarLogin}>
          <label>Arquivo do login (sessao.json)<input type="file" name="login" accept=".json" required/></label>
          <button className="button" disabled={Boolean(ocupado)}>{ocupado==='login'?'Entrando no SmartVC…':'Enviar login ao servidor'}</button>
        </form></details>}
      <details><summary>O SmartVC está fora do ar? Envie os arquivos exportados</summary>
      <p>Na tela Vencidos, marque "Ver todos" no filtro antes de exportar. Sem isso, o SmartVC traz só os últimos 3 meses.</p>
      <form onSubmit={montar}>
        <label>Vencidos (.xlsx)<input type="file" accept=".xlsx" required onChange={e=>{setVencidos(e.target.files[0]);setResultado(null);}}/></label>
        <label>A vencer em 60 dias (.xlsx)<input type="file" accept=".xlsx" required onChange={e=>{setAVencer(e.target.files[0]);setResultado(null);}}/></label>
        <button className="button" disabled={Boolean(ocupado)}>{ocupado==='montar'?'Lendo as listas…':'Montar relação'}</button>
      </form></details></section>}

    {resultado&&<section className="asos-card"><h2>3. Conferir a relação</h2>
      <p>{resultado.vencidos} registros na lista de vencidos e {resultado.aVencer} na de a vencer.</p>
      {resultado.semGerente.length>0&&<details className="asos-atencao"><summary>{resultado.semGerente.length} CRs sem gerente na base ({resultado.semGerente.reduce((s,[,n])=>s+n,0)} registros ficam de fora)</summary>
        <ul>{resultado.semGerente.map(([cr,n])=><li key={cr}>{cr}: {n}</li>)}</ul></details>}
      <div className="asos-acoes">
        <button type="button" className="button" onClick={()=>marcar(new Set(resultado.gerentes.map(g=>g.nome)))}>Marcar todos</button>
        <button type="button" className="button" onClick={()=>marcar(new Set())}>Desmarcar todos</button>
      </div>
      <div className="asos-tabela"><table><thead><tr><th>Incluir</th><th>Gerente</th><th>Vencidos</th><th>Sem ASO</th><th>A vencer</th><th>Contratos</th><th>Planilha</th></tr></thead>
        <tbody>{resultado.gerentes.map(g=><tr key={g.nome}>
          <td><input type="checkbox" aria-label={'Incluir '+g.nome} checked={marcados.has(g.nome)} onChange={()=>alternar(g.nome)}/></td>
          <td>{g.nome}<small>{g.email||'Será procurado pelo nome no Outlook'}</small></td>
          <td>{g.total[VENCIDO]}</td><td>{g.total[SEM_ASO]}</td><td>{g.total[A_VENCER]}</td><td>{g.contratos}</td>
          <td><button type="button" className="button" aria-label={'Baixar planilha de '+g.nome} onClick={()=>executar('baixar',async()=>baixar(await gerarPlanilha(g,hojeUtc()),nomeArquivo(g)))}><FiDownload/></button></td>
        </tr>)}</tbody></table></div>
      <button type="button" className="button primary" disabled={Boolean(ocupado)||!marcados.size||andamento||pendentes>0||(modo==='teste'&&!emailTeste.includes('@'))} onClick={criar}>{ocupado==='criar'?'Pondo na fila…':modo==='enviar'?`Enviar ${marcados.size} e-mail(s)`:modo==='teste'?'Enviar teste':`Criar ${marcados.size} rascunho(s)`}</button>
    </section>}

    {lote&&<section className="asos-card"><h2>{lote.modo==='enviar'?'Último envio':'Últimos rascunhos'}</h2>
      <p>{feitos} de {itens.length} processados · {new Date(lote.criado_em).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})} · {lote.usuario}</p>
      <progress value={feitos} max={itens.length} aria-label="Andamento"/>
      {terminou&&problemas.length>0?<>
        <h3>Precisam da sua atenção ({problemas.length})</h3>{tabela(problemas)}
        {lote.modo==='enviar'&&<p>Se o e-mail de um gerente não foi encontrado, preencha o endereço dele na planilha de e-mails e importe de novo em "Substituir a base".</p>}
        {problemas.length<itens.length&&<><h3>Demais gerentes ({itens.length-problemas.length})</h3>{tabela(itens.filter(r=>!problemas.includes(r)))}</>}
      </>:tabela(itens)}
      <p>{lote.modo==='enviar'?'Os que ficaram em "Conferir rascunho" não foram enviados e estão nos Rascunhos da conta compartilhada.':'Confira o destinatário e a planilha em Rascunhos, na conta compartilhada, antes de enviar.'}</p>
    </section>}
  </div>;
}
