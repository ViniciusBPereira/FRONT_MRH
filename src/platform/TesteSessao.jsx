import {useState} from 'react';
import {api,messageOf} from '../services/api';

export default function TesteSessao({url,email=false}){
  const [enviando,setEnviando]=useState(false);
  const [resultado,setResultado]=useState('');
  const [relatorio,setRelatorio]=useState('');
  async function diagnosticar(){
    if(enviando)return;
    setEnviando(true);setResultado('');setRelatorio('');
    try{
      const {data}=await api.post(url+'/diagnosticar',{},{timeout:120000});
      setResultado(data.mensagem);
      if(data.amostras)setRelatorio(JSON.stringify(data.amostras));
    }catch(e){setResultado(messageOf(e));}
    finally{setEnviando(false);}
  }
  async function testar(){
    if(enviando||!window.confirm(email?'Enviar um e-mail de teste para a própria caixa conectada?':'Enviar uma mensagem de teste para o próprio número conectado?'))return;
    setEnviando(true);
    setResultado('');setRelatorio('');
    try{
      const {data}=await api.post(url+'/testar',{confirmar:true},{timeout:120000});
      setResultado(data.mensagem);
    }catch(e){setResultado(messageOf(e)+' Confira a conta antes de repetir.');}
    finally{setEnviando(false);}
  }
  return <>
    {email&&<button type="button" className="button" disabled={enviando} onClick={diagnosticar}>Diagnosticar sem enviar</button>}
    <button type="button" className="button" disabled={enviando} onClick={testar}>{enviando?'Aguarde…':'Enviar teste para mim'}</button>
    {resultado&&<p role="status">{resultado}</p>}
    {relatorio&&<div>
      <p>Dados do campo Para sem nomes ou e-mails. Os números identificam endereços apenas nesta leitura.</p>
      <textarea readOnly aria-label="Diagnóstico do Outlook" rows={5} style={{width:'100%'}} value={relatorio} onFocus={e=>e.target.select()}/>
      <button type="button" className="button" onClick={async()=>{
        try{await navigator.clipboard.writeText(relatorio);setResultado('Diagnóstico copiado.');}
        catch{setResultado('Selecione o texto do diagnóstico e copie com Ctrl+C.');}
      }}>Copiar diagnóstico</button>
    </div>}
  </>;
}
