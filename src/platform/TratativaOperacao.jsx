import {useEffect,useState} from 'react';
import axios from 'axios';
import {useLocation} from 'react-router-dom';
import {messageOf} from '../services/api';
import {identificarVigilante} from './vigilantesNC';
import './tratativasNC.css';

const publico=axios.create({baseURL:import.meta.env.VITE_API_BASE||'/api',timeout:45000});
const caminho='/tratativas-operacao';
const limite=8*1024*1024;

function FormularioNC({nc,token,nome,setNome,aoConcluir}){
 const [enviando,setEnviando]=useState(false);
 const [erro,setErro]=useState('');

 async function salvar(evento){
   evento.preventDefault();
   const form=new FormData(evento.currentTarget);
   if(form.get('arquivo').size>limite){setErro('A evidência deve ter até 8 MB.');return;}
   form.set('versao',nc.versao);
   setEnviando(true);setErro('');
   try{
     await publico.post(caminho+'/'+nc.id,form,{headers:{'X-NC-Link':token}});
     aoConcluir(nc.id);
   }catch(e){setErro(messageOf(e));}finally{setEnviando(false);}
 }

 return <form onSubmit={salvar}>
   <fieldset disabled={enviando}>
     <label>Seu nome<input name="operador" autoComplete="name" required maxLength={150} value={nome} onChange={e=>setNome(e.target.value)}/></label>
     <label>O que foi feito?<textarea name="nota" required rows={3} maxLength={5000}/></label>
     <label>Evidência (JPG, PNG ou PDF, até 8 MB)<input name="arquivo" type="file" accept="image/jpeg,image/png,application/pdf" required/></label>
     {erro&&<p role="alert" className="notice error">{erro}</p>}
     <button className="button primary">{enviando?'Registrando…':'Registrar tratativa'}</button>
   </fieldset>
 </form>;
}

export default function TratativaOperacao(){
 const token=useLocation().hash.slice(1);
 const [auditoria,setAuditoria]=useState(null);
 const [erro,setErro]=useState('');
 const [nome,setNome]=useState('');
 const [aviso,setAviso]=useState('');
 const [aberta,setAberta]=useState(null);
 useEffect(()=>{
   const abort=new AbortController();
   setAuditoria(null);setErro('');setAberta(null);setAviso('');
   if(!token){setErro('Abra o link enviado pelo Regulatório.');return;}
   publico.get(caminho,{headers:{'X-NC-Link':token},signal:abort.signal})
     .then(r=>setAuditoria(r.data)).catch(e=>{if(!abort.signal.aborted)setErro(messageOf(e));});
   return ()=>abort.abort();
 },[token]);

 function concluir(id){
   setAuditoria(atual=>({...atual,itens:atual.itens.map(nc=>nc.id===id?{...nc,estado:'Tratada'}:nc)}));
   setAberta(null);
   setAviso('Tratativa e evidência registradas.');
 }

 const abertas=auditoria?.itens.filter(nc=>nc.estado!=='Tratada').length;
 return <main className="nc-page nc-operacao">
   <header className="nc-detail">
     <div><small>{auditoria?'Auditoria PF #'+auditoria.numero:'Regulatório'}</small>
       <h1>{auditoria?(identificarVigilante(auditoria.vigilante).nome||'Vigilante não identificado'):'Tratativa NC'}</h1>
       {auditoria&&<p>{auditoria.contrato} · {abertas} pendente(s)</p>}
     </div>
   </header>
   {erro&&<p role="alert" className="notice error">{erro}</p>}
   {aviso&&<p role="status" className="notice success">{aviso}</p>}
   {!auditoria&&!erro&&<p role="status">Carregando auditoria…</p>}
   {auditoria&&abertas===0&&<p>Esta auditoria está sem NCs pendentes.</p>}
   {auditoria?.itens.map(nc=><section className="nc-detail" key={nc.id}>
     <header><div><h2>{nc.pergunta}</h2><small>Resposta da auditoria: Não</small></div>
       <span className={nc.estado==='Tratada'?'nc-status-conforme':'nc-status-pendente'}>{nc.estado}</span>
     </header>
     {nc.estado!=='Tratada'&&<button type="button" className="button" aria-expanded={aberta===nc.id}
       onClick={()=>{setAviso('');setAberta(aberta===nc.id?null:nc.id);}}>
       {aberta===nc.id?'Ocultar formulário':'Tratar NC'}
     </button>}
     {aberta===nc.id&&<FormularioNC nc={nc} token={token} nome={nome} setNome={setNome} aoConcluir={concluir}/>}
   </section>)}
 </main>;
}
