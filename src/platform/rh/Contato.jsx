import {useState,useEffect} from 'react';
import {FaWhatsapp} from 'react-icons/fa';
import {FiCheck,FiCheckCircle,FiXCircle,FiClock,FiSearch} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';

const hoje=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const exibir=n=>n?'('+n.slice(2,4)+') '+n.slice(4,-4)+'-'+n.slice(-4):'';

function Registro({dia,registrado}){
  const timeZone='America/Sao_Paulo';
  const quando=registrado&&new Date(registrado);
  const mesmoDia=quando&&quando.toLocaleDateString('sv-SE',{timeZone})===dia;
  return <>
    <time dateTime={dia}>{dia.split('-').reverse().join('/')}{mesmoDia&&' · '+quando.toLocaleTimeString('pt-BR',{timeZone,timeStyle:'short'})}</time>
    {quando&&!mesmoDia&&<small>Registrado em {quando.toLocaleString('pt-BR',{timeZone,dateStyle:'short',timeStyle:'short'})}</small>}
  </>;
}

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
  const convite=linha.status==='Pendente';
  return <>
    {!dados&&!erro&&<p>Carregando contato…</p>}
    {erro&&<p role="alert">{erro}</p>}{msg&&<p role="status">{msg}</p>}
    {dados&&<div className="rh-touch">
      <fieldset disabled={!!ocupado} className="rh-contact">
        <section>
          <div className="rh-between"><h3>Telefone com DDD</h3>
            <button className="rh-text" onClick={()=>executar('buscar')}><FiSearch/>{ocupado==='buscar'?'Consultando…':dados.telefone?'Atualizar pelo G360':'Consultar G360'}</button>
          </div>
          <div className="rh-phone-line">
            <input aria-label="Telefone com DDD" type="tel" value={telefone} onChange={e=>editar(e.target.value)} placeholder="(11) 90000-0000" maxLength={28}/>
            <button disabled={!alterado} onClick={()=>executar('salvar')}>{telefone.trim()||!dados.telefone?'Salvar':'Remover'}</button>
          </div>
          {opcoes.length>1&&<div className="rh-actions">{opcoes.map(n=><button key={n} onClick={()=>editar(exibir(n))}>{exibir(n)}</button>)}</div>}
          <button className="rh-wa" disabled={!dados.telefone||alterado} onClick={()=>executar('whatsapp')}><FaWhatsapp/> {convite?'Abrir WhatsApp com convite':'Abrir WhatsApp sem convite'}</button>
          <small>{alterado?'Salve o telefone para abrir o WhatsApp.':!dados.telefone?'Consulte o G360 ou digite o número e salve para abrir a conversa.':convite?'O clique registra a tentativa. Confira o link individual e envie a mensagem no WhatsApp.':'O clique registra a tentativa de hoje. A conversa abre sem o link da entrevista.'}</small>
        </section>
        <section>
          <h3>Resultado do contato</h3>
          <div className="rh-outcome">
            <label>Data do contato<input type="date" value={data} max={hoje()} onChange={e=>datar(e.target.value)}/></label>
            <fieldset><legend>Conseguiu contato?</legend>
              <div>{[['Sim','Contato realizado',FiCheckCircle],['Não','Sem sucesso',FiXCircle]].map(([t,v,Icone])=>
                <button key={t} aria-pressed={situacao===v} onClick={()=>escolher(v)}><Icone/>{t}</button>)}</div>
            </fieldset>
          </div>
          <button className="rh-primary" disabled={!situacao||!data||data>hoje()} onClick={()=>executar('registrar')}><FiCheck/> {ocupado==='registrar'?'Registrando…':'Registrar resultado'}</button>
        </section>
      </fieldset>
      <section className="rh-log">
        <h3><FiClock/> Histórico de contato <span>{dados.historico.length}</span></h3>
        {!dados.historico.length&&<p>Nenhuma tentativa registrada.</p>}
        <ol>{dados.historico.map((h,i)=>{
          const whatsapp=h.situacao==='Tentativa de WhatsApp';
          const sucesso=h.situacao==='Contato realizado';
          const Icone=whatsapp?FaWhatsapp:sucesso?FiCheckCircle:FiXCircle;
          return <li key={i}>
            <span className={whatsapp?'wa':sucesso?'sim':'nao'}><Icone/></span>
            <div><b>{h.situacao}</b><small>{h.nome}</small>
              <Registro dia={h.dia} registrado={h.registrado}/>
            </div>
          </li>;
        })}</ol>
      </section>
    </div>}
  </>;
}
