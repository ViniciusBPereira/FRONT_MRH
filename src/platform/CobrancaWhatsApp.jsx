import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

export function CobrancaWhatsApp({nc,aoPreparar}){
  const [telefone,setTelefone]=useState('');
  const [mensagem,setMensagem]=useState(
    `Olá! Solicito uma atualização da tratativa da NC da auditoria PF #${nc.numero} (${nc.contrato}).\n${nc.pergunta}\nPode informar a providência e a previsão de conclusão?`
  );
  const [pedido,setPedido]=useState(()=>crypto.randomUUID());
  const [url,setUrl]=useState(''),[erro,setErro]=useState(''),[busy,setBusy]=useState(false);
  const [direto,setDireto]=useState(false),[resultado,setResultado]=useState('');
  useEffect(()=>{api.get('/regulatorio/whatsapp-web').then(({data})=>setDireto(data.ativo)).catch(()=>{});},[]);

  function alterar(setter,valor){
    setter(valor);setUrl('');setErro('');setResultado('');setPedido(crypto.randomUUID());
  }
  async function preparar(e){
    e.preventDefault();
    setErro('');
    if(!/^\+?[\d\s().-]+$/.test(telefone)){
      setErro('Informe um número de WhatsApp com DDD.');return;
    }
    let destino=telefone.replace(/\D/g,'');
    if(!telefone.trim().startsWith('+') && [10,11].includes(destino.length)) destino='55'+destino;
    setBusy(true);
    try{
      const {data}=await api.post(`/regulatorio/${nc.id}/cobrar-whatsapp`,{pedido,destino,mensagem});
      setUrl(data.url||'');
      setResultado(data.resultado||'');
      await aoPreparar();
    }catch(e){setErro(messageOf(e));}finally{setBusy(false);}
  }
  return <form onSubmit={preparar}><fieldset disabled={busy}>
    <label>WhatsApp do destinatário<input type="tel" required value={telefone} placeholder="+55 (11) 99999-9999" onChange={e=>alterar(setTelefone,e.target.value)}/></label>
    <label>Mensagem<textarea required maxLength={3000} rows={4} value={mensagem} onChange={e=>alterar(setMensagem,e.target.value)}/></label>
    {erro&&<p role="alert">{erro}</p>}
    {resultado?<p role="status">{resultado}</p>:url?
      <><a className="button primary" href={url} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a><p>Confirme o envio na conversa do WhatsApp.</p></>:
      <button className="button primary">{busy?'Aguarde…':direto?'Enviar no WhatsApp':'Preparar cobrança'}</button>}
  </fieldset></form>;
}
