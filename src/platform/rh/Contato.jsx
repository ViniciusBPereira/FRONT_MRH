import {useState,useEffect} from 'react';
import {FaWhatsapp} from 'react-icons/fa';
import {FiSearch} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';

const hoje=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const exibir=n=>n?'('+n.slice(2,4)+') '+n.slice(4,-4)+'-'+n.slice(-4):'';

export async function convidar(linha,telefone){
  const janela=window.open('about:blank','_blank');
  if(!janela)throw Error('Permita a abertura de uma nova aba para o WhatsApp.');
  janela.opener=null;
  try{
    if(linha.status!=='Pendente'){
      const {data}=await api.post('/rh/'+linha.mrh+'/contato',{telefone,situacao:'Tentativa de WhatsApp'});
      janela.location.replace('https://wa.me/'+telefone);
      return data;
    }
    const {data}=await api.post('/rh/'+linha.mrh+'/whatsapp',{telefone});
    const nome=linha.dados.nome.trim().split(/\s+/)[0];
    const texto=[
      'Olá, '+nome.charAt(0).toUpperCase()+nome.slice(1).toLowerCase()+'! Aqui é a equipe de RH do Grupo GPS.',
      'Você pode preencher nossa entrevista de desligamento? Sua opinião nos ajuda a melhorar a experiência de quem trabalha conosco.',
      'Para responder, acesse seu link individual abaixo. Por favor, não o compartilhe.',
      data.link,
      'Agradecemos pela sua contribuição!'
    ].join('\n\n');
    janela.location.replace('https://wa.me/'+data.telefone+'?text='+encodeURIComponent(texto));
    return data.registro;
  }catch(e){janela.close();throw e;}
}

export default function Contato({linha,atualizar}){
  const url='/rh/'+linha.mrh;
  const [dados,set]=useState(),[telefone,editar]=useState(''),[opcoes,listar]=useState([]);
  const [data,datar]=useState(hoje),[situacao,escolher]=useState(''),[erro,falha]=useState(''),[msg,avisar]=useState(''),[ocupado,esperar]=useState('');
  const alterado=telefone!==exibir(dados?.telefone);
  useEffect(()=>{
    const ctrl=new AbortController();
    api.get(url+'/contato',{signal:ctrl.signal}).then(({data})=>{set(data);editar(exibir(data.telefone));})
      .catch(e=>{if(!ctrl.signal.aborted)falha(messageOf(e));});
    return ()=>ctrl.abort();
  },[url]);
  async function executar(acao){
    if(ocupado)return;
    esperar(acao);falha('');avisar('');
    try{
      if(acao==='buscar'){
        listar([]);
        const {data}=await api.post(url+'/g360',{},{timeout:155000});
        listar(data.telefones);
        if(data.telefones.length===1)editar(exibir(data.telefones[0]));
        avisar('Confira o telefone encontrado e salve para usar no WhatsApp.');
      }else if(acao==='salvar'){
        if(!telefone.trim()&&dados.telefone&&!window.confirm('Remover o telefone deste cadastro?'))return;
        const {data}=await api.put(url+'/telefone',{telefone:telefone.trim(),anterior:dados.telefone});
        set({...dados,...data});editar(exibir(data.telefone));listar([]);avisar(data.telefone?'Telefone salvo.':'Telefone removido.');
      }else{
        const wpp=acao==='whatsapp';
        const r=wpp?await convidar(linha,dados.telefone):(await api.post(url+'/contato',{situacao,data})).data;
        set({...dados,historico:[r,...dados.historico].sort((a,b)=>b.dia.localeCompare(a.dia))});
        atualizar();escolher('');datar(hoje());
        avisar(wpp?'Tentativa registrada. Confirme o resultado depois da conversa.':'Resultado registrado.');
      }
    }catch(e){falha(e.response?messageOf(e):e.message);}
    finally{esperar('');}
  }
  return <>
    <h3>{linha.dados.nome}</h3><p>Matrícula {linha.dados.matricula} · CR {linha.dados.cr} · {linha.dados.funcao}</p>
    {!dados&&!erro&&<p>Carregando…</p>}
    {dados&&<fieldset disabled={!!ocupado} className="rh-contact">
      <label>Telefone com DDD<input type="tel" value={telefone} onChange={e=>editar(e.target.value)} placeholder="(11) 90000-0000" maxLength={28}/></label>
      {opcoes.length>1&&<div className="rh-actions">{opcoes.map(n=><button key={n} onClick={()=>editar(exibir(n))}>{exibir(n)}</button>)}</div>}
      <div className="rh-actions"><button onClick={()=>executar('buscar')}><FiSearch/>{ocupado==='buscar'?'Consultando o Portal…':dados.telefone?'Atualizar pelo G360':'Consultar G360'}</button>
        <button disabled={!alterado} onClick={()=>executar('salvar')}>{telefone.trim()||!dados.telefone?'Salvar telefone':'Remover telefone'}</button></div>
      {linha.status==='Pendente'?<><button className="rh-wa" disabled={!dados.telefone||alterado} onClick={()=>executar('whatsapp')}><FaWhatsapp/> Abrir WhatsApp com convite</button>
      <p><small>O clique registra a tentativa de hoje. Confira o número e envie a mensagem com o link individual no WhatsApp.</small></p></>:<button className="rh-wa" disabled={!dados.telefone||alterado} onClick={()=>executar('whatsapp')}><FaWhatsapp/> Abrir WhatsApp sem convite e registrar tentativa</button>}
      <hr/><h3>Resultado do contato</h3>
      <div className="rh-dates"><label>Data<input type="date" value={data} max={hoje()} onChange={e=>datar(e.target.value)}/></label>
      <label>Conseguiu contato?<select value={situacao} onChange={e=>escolher(e.target.value)}><option value="">Selecione</option><option value="Contato realizado">Sim</option><option value="Sem sucesso">Não</option></select></label></div>
      <button disabled={!situacao||!data||data>hoje()} onClick={()=>executar('registrar')}>Registrar resultado</button>
    </fieldset>}
    {erro&&<p role="alert">{erro}</p>}{msg&&<p role="status">{msg}</p>}
    {dados&&<><hr/><h3>Histórico de contato</h3>
      {!dados.historico.length&&<p>Nenhum contato registrado.</p>}
      {dados.historico.map((h,i)=><div className="rh-history" key={i}><b>{h.situacao}</b><span>{h.dia.split('-').reverse().join('/')}</span><small>{h.nome}</small></div>)}</>}
  </>;
}
