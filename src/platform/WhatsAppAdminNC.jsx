import TesteSessao from './TesteSessao';
import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const url='/regulatorio/whatsapp-web';
const mensagens={
  iniciando:'Iniciando o WhatsApp Web…',
  parear:'No celular da operação, abra o WhatsApp, acesse Aparelhos conectados e toque em Conectar um aparelho.',
  pronto:'WhatsApp conectado. As mensagens serão enviadas pelo número da operação.',
  desconectado:'Conecte o número da operação para enviar cobranças.',
  'numero-incorreto':'O número lido não é o configurado para a operação. Tente novamente com o celular correto.',
  erro:'Falha ao iniciar o WhatsApp. Verifique o Chromium e o volume da sessão no servidor.'
};

export default function WhatsAppAdminNC(){
  const [sessao,setSessao]=useState(null);
  const [erro,setErro]=useState('');
  const [tentativa,setTentativa]=useState({rota:''});
  const [ocupado,setOcupado]=useState(false);
  function agir(rota){setOcupado(true);setErro('');setTentativa({rota});}
  useEffect(()=>{
    const controle=new AbortController();
    const {signal}=controle;
    let timer;
    async function atualizar(conectar){
      try{
        const {data}=conectar?await api.post(url+tentativa.rota,{},{signal,timeout:45000}):await api.get(url,{signal});
        if(signal.aborted)return;
        setOcupado(false);setSessao(data);
        setErro('');
        if(data.ativo)timer=setTimeout(()=>atualizar(false),data.estado==='pronto'&&!data.sala?15000:2500);
      }catch(e){
        if(!signal.aborted){setOcupado(false);setErro(messageOf(e));timer=setTimeout(()=>atualizar(false),4000);}
      }
    }
    atualizar(Boolean(tentativa.rota));
    return ()=>{controle.abort();clearTimeout(timer);};
  },[tentativa]);

  return <section className="panel permission-panel">
    <div className="panel-heading"><h2>WhatsApp da plataforma</h2></div>
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {!sessao&&!erro&&<p role="status">Consultando conexão…</p>}
    {sessao&&<p role="status">{sessao.ativo?mensagens[sessao.estado]:'WhatsApp Web desativado no servidor.'}</p>}
    {sessao?.estado==='parear'&&<div>
      {sessao.qr?<img src={sessao.qr} width="320" style={{maxWidth:'100%',imageRendering:'pixelated'}} alt="QR Code para vincular o WhatsApp da operação"/>:<p>Gerando QR Code…</p>}
      <p>O código se atualiza sozinho. Não compartilhe esta tela.</p>
    </div>}
    {(erro||(sessao?.ativo&&['desconectado','numero-incorreto','erro'].includes(sessao.estado)))&&
      <button type="button" className="button primary" disabled={ocupado} onClick={()=>agir('/conectar')}>Conectar WhatsApp</button>}
    {sessao?.permiteSala&&(!sessao.sala?
      <button type="button" disabled={ocupado} className="button" onClick={()=>agir('/parear')}>Abrir sala do WhatsApp</button>:
      <div>
        <p>{sessao.sala.mensagem}</p>
        {sessao.sala.chave&&<>
          <p>Use o nome Operador e a chave da sala até {new Date(sessao.sala.expira).toLocaleTimeString('pt-BR')}. A sala permite ver conversas e controlar a conta. Não compartilhe o acesso.</p>
          <details><summary>Mostrar chave temporária</summary><code style={{overflowWrap:'anywhere',userSelect:'all'}}>{sessao.sala.chave}</code></details>
          <a className="button" href={sessao.sala.url} target="_blank" rel="noopener noreferrer">Entrar no n.eko ↗</a>
        </>}
        {sessao.sala.estado==='pareando'&&<button disabled={ocupado} type="button" className="button primary" onClick={()=>agir('/finalizar')}>Fechar sala e liberar envios</button>}
      </div>)}
    {sessao?.permiteSala&&!sessao.sala&&sessao.estado==='pronto'&&<TesteSessao url={url}/>}
  </section>;
}
