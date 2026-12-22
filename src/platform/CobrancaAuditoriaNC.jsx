import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';
import {identificarVigilante} from './vigilantesNC';

export function CobrancaAuditoriaNC({auditoria,fechar}){
 const [pedido]=useState(()=>crypto.randomUUID());
 const [ocupado,setOcupado]=useState(false);
 const [resposta,setResposta]=useState(null);
 const [erro,setErro]=useState('');
 const [copiado,setCopiado]=useState('');
 const [canalEmail,setCanalEmail]=useState('');
 const [outlookAtivo,setOutlookAtivo]=useState(false);
 const [central,setCentral]=useState(false);
 const modoEmail=central?'outlook-web':canalEmail||(outlookAtivo?'outlook-web':'outlook');
 useEffect(()=>{
   const cancelar=new AbortController();
   api.get('/regulatorio/outlook-web',{signal:cancelar.signal}).then(({data})=>{setOutlookAtivo(Boolean(data.ativo));setCentral(Boolean(data.central));}).catch(()=>{});
   return ()=>cancelar.abort();
 },[]);
 const pendentes=auditoria.itens.filter(nc=>nc.presente&&nc.estado!=='Tratada').length;
 const assunto='Tratativa NC · Auditoria PF #'+auditoria.numero;
 const corpo=resposta&&[
   assunto,auditoria.contrato,'Vigilante auditado: '+(identificarVigilante(auditoria.origem.colaborador).nome||'não identificado'),
   '', 'Acesse o link para consultar as NCs e registrar as tratativas e evidências:',
   resposta.url,'','O link é válido por 7 dias. Compartilhe apenas com a equipe responsável.'
 ].join('\n');

 async function enviar(evento){
   evento.preventDefault();
   const campos=new FormData(evento.currentTarget);
   const email=campos.get('email').trim();
   const telefone=campos.get('whatsapp').trim();
   const whatsapp=telefone.replace(/\D/g,'');
   if(telefone&&!/^[1-9]\d{9,14}$/.test(whatsapp)){setErro('Informe DDI, DDD e número do WhatsApp.');return;}
   setOcupado(true);setErro('');
   try{
     const {data}=await api.post('/regulatorio/auditorias/'+auditoria.auditoria+'/link',
       {pedido,email:modoEmail==='outlook'?'':email,modoEmail:modoEmail==='outlook-web'?'outlook-web':'smtp',whatsapp},{timeout:120000});
     setResposta({...data,destinoOutlook:modoEmail==='outlook'?email:''});
   }catch(e){setErro(messageOf(e));}finally{setOcupado(false);}
 }

 async function copiar(texto,confirmacao){
   setErro('');setCopiado('');
   try{await navigator.clipboard.writeText(texto);setCopiado(confirmacao);}
   catch{setErro('Selecione o texto no campo e copie manualmente.');}
 }

 return <section className="nc-detail">
   <header><div><small>Auditoria PF #{auditoria.numero} · {auditoria.contrato}</small>
     <h2>{identificarVigilante(auditoria.origem.colaborador).nome||'Vigilante não identificado'}</h2>
     <p>Um link para as {pendentes} NC(s) pendentes desta auditoria.</p></div>
     <button className="button" onClick={fechar} disabled={ocupado}>Fechar</button>
   </header>
   {erro&&<p role="alert" className="notice error">{erro}</p>}
   {resposta?<div className="nc-detail">
     {resposta.resultados.email&&<p>E-mail · {resposta.resultados.email}</p>}
     {resposta.resultados.whatsapp&&<p>WhatsApp · {resposta.resultados.whatsapp}</p>}
     {resposta.destinoOutlook&&<>
       <label>Mensagem para o Outlook<textarea readOnly rows={7} value={corpo} onFocus={e=>e.target.select()}/></label>
       <p>No Outlook Web, cole a mensagem no corpo do e-mail, confira o destinatário e clique em Enviar.</p>
       <a className="button primary" target="_blank" rel="noopener noreferrer"
         href={'https://outlook.office.com/mail/deeplink/compose?to='+encodeURIComponent(resposta.destinoOutlook)+'&subject='+encodeURIComponent(assunto)}
         onClick={()=>copiar(corpo,'Mensagem copiada. Cole no Outlook Web.')}>Copiar mensagem e abrir no Outlook Web</a>
     </>}
     <label>Link para a operação<input readOnly value={resposta.url} onFocus={e=>e.target.select()}/></label>
     <p>Válido até {new Date(resposta.expira_em).toLocaleString('pt-BR')}.</p>
     <button type="button" className="button" onClick={()=>copiar(resposta.url,'Link copiado.')}>Copiar link</button>
     {copiado&&<p role="status">{copiado}</p>}
   </div>:<form onSubmit={enviar}>
     <fieldset disabled={ocupado}>
       <label>E-mail<input type="email" name="email" maxLength={254}/></label>
       <label>Como enviar o e-mail<select value={modoEmail} onChange={e=>setCanalEmail(e.target.value)}>
         {outlookAtivo&&<option value="outlook-web">Enviar pelo painel</option>}
         {!central&&<option value="outlook">Abrir no Outlook para revisar</option>}
         {!outlookAtivo&&<option value="smtp">Enviar pelo painel</option>}
       </select></label>
       <label>WhatsApp com DDI e DDD<input type="tel" name="whatsapp" placeholder="+55 11 99999-9999" maxLength={30}/></label>
       <p>Preencha um ou os dois canais. Você também pode gerar o link e copiá-lo.</p>
       <button className="button primary">{ocupado?'Processando…':modoEmail==='outlook-web'?'Enviar cobrança':'Preparar cobrança'}</button>
     </fieldset>
   </form>}
 </section>;
}
