import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const url='/regulatorio/whatsapp-web';
const mensagens={
  iniciando:'Iniciando o WhatsApp Web…',
  parear:'No celular da operação, abra o WhatsApp, acesse Aparelhos conectados e toque em Conectar um aparelho.',
  pronto:'WhatsApp conectado. As cobranças serão enviadas pelo número da operação.',
  desconectado:'Conecte o número da operação para enviar cobranças.',
  'numero-incorreto':'O número lido não é o configurado para a operação. Tente novamente com o celular correto.',
  erro:'Falha ao iniciar o WhatsApp. Verifique o Chromium e o volume da sessão no servidor.'
};

export default function WhatsAppAdminNC(){
  const [sessao,setSessao]=useState(null);
  const [erro,setErro]=useState('');
  const [tentativa,setTentativa]=useState(0);
  useEffect(()=>{
    const controle=new AbortController();
    const {signal}=controle;
    let timer;
    async function atualizar(conectar){
      try{
        const {data}=conectar?await api.post(url+'/conectar',{},{signal}):await api.get(url,{signal});
        if(signal.aborted)return;
        setSessao(data);
        setErro('');
        if(data.ativo)timer=setTimeout(()=>atualizar(false),data.estado==='pronto'?15000:3000);
      }catch(e){
        if(!signal.aborted){setSessao(null);setErro(messageOf(e));}
      }
    }
    atualizar(tentativa>0);
    return ()=>{controle.abort();clearTimeout(timer);};
  },[tentativa]);

  return <section className="panel permission-panel">
    <div className="panel-heading"><h2>WhatsApp da Tratativa NC</h2></div>
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {!sessao&&!erro&&<p role="status">Consultando conexão…</p>}
    {sessao&&<p role="status">{sessao.ativo?mensagens[sessao.estado]:'WhatsApp Web desativado no servidor.'}</p>}
    {sessao?.estado==='parear'&&<div>
      {sessao.qr?<img src={sessao.qr} width="320" style={{maxWidth:'100%',imageRendering:'pixelated'}} alt="QR Code para vincular o WhatsApp da operação"/>:<p>Gerando QR Code…</p>}
      <p>O código se atualiza sozinho. Não compartilhe esta tela.</p>
    </div>}
    {(erro||(sessao?.ativo&&['desconectado','numero-incorreto','erro'].includes(sessao.estado)))&&
      <button type="button" className="button primary" onClick={()=>{setSessao(null);setErro('');setTentativa(n=>n+1);}}>Conectar WhatsApp</button>}
  </section>;
}
