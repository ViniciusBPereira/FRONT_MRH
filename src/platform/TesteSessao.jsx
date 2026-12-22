import {useState} from 'react';
import {api,messageOf} from '../services/api';

export default function TesteSessao({url,email=false}){
  const [enviando,setEnviando]=useState(false);
  const [resultado,setResultado]=useState('');
  async function testar(){
    if(enviando||!window.confirm(email?'Enviar um e-mail de teste para a própria caixa conectada?':'Enviar uma mensagem de teste para o próprio número conectado?'))return;
    setEnviando(true);
    setResultado('');
    try{
      const {data}=await api.post(url+'/testar',{confirmar:true},{timeout:120000});
      setResultado(data.mensagem);
    }catch(e){setResultado(messageOf(e)+' Confira a conta antes de repetir.');}
    finally{setEnviando(false);}
  }
  return <>
    <button type="button" className="button" disabled={enviando} onClick={testar}>{enviando?'Enviando…':'Enviar teste para mim'}</button>
    {resultado&&<p role="status">{resultado}</p>}
  </>;
}
