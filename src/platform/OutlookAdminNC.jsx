import TesteSessao from './TesteSessao';
import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const endpoint='/regulatorio/outlook-web';

export default function OutlookAdminNC(){
  const [outlook,setOutlook]=useState(null);
  const [erro,setErro]=useState('');
  const [ocupado,setOcupado]=useState(false);
  const estado=outlook?.estado;
  const verificando=['abrindo','autenticando','mfa'].includes(estado);
  const sala=estado==='pareando';
  const carregado=outlook!==null;
  const acompanhar=verificando||sala||estado==='ocupado';

  useEffect(()=>{
    if(ocupado||(!acompanhar&&carregado))return;
    const controle=new AbortController();
    const {signal}=controle;
    let id;
    async function consultar(){
      try{
        const {data}=verificando?
          await api.post(endpoint+'/verificar',{},{signal,timeout:60000}):
          await api.get(endpoint+'/admin',{signal});
        if(!signal.aborted){setOutlook(data);setErro('');}
      }catch(e){if(!signal.aborted)setErro(messageOf(e));}
      if(!signal.aborted&&acompanhar)id=setTimeout(consultar,2500);
    }
    id=setTimeout(consultar,estado?1200:0);
    return ()=>{controle.abort();clearTimeout(id);};
  },[ocupado,acompanhar,estado,verificando,carregado]);

  async function acao(rota,body={}){
    setOcupado(true);setErro('');
    try{
      const {data}=await api.post(endpoint+rota,body,{timeout:60000});
      setOutlook(data);
    }catch(e){setErro(messageOf(e));}finally{setOcupado(false);}
  }

  return <section className="panel permission-panel">
    <div className="panel-heading"><h2>Outlook da plataforma</h2></div>
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {!outlook&&!erro&&<p role="status">Consultando a conexão…</p>}
    {outlook&&<p role="status">{outlook.mensagem||(outlook.ativo?
      'Verifique a sessão salva ou entre pelo Chromium do servidor.':'Envio pelo Outlook desativado.')}</p>}
    {sala&&<div>
      <p>Janela disponível até {new Date(outlook.expira).toLocaleTimeString('pt-BR')}.</p>
      {outlook.url&&outlook.chave&&<>
        <ol>
          <li>Abra a sala privada. Em nome, use <strong>Operador</strong>. Em senha da sala, use a chave temporária abaixo.</li>
          <li>Assuma o controle do Chromium. Confira o endereço da Microsoft antes de entrar. Se solicitado, escolha manter a sessão iniciada.</li>
          <li>Quando a caixa abrir, volte aqui e finalize. O acesso remoto será encerrado e o servidor verificará a conta.</li>
        </ol>
        <details><summary>Mostrar chave temporária da sala</summary>
          <code style={{overflowWrap:'anywhere',userSelect:'all'}}>{outlook.chave}</code>
        </details>
        <p>Não compartilhe a chave. Quem entrar na sala poderá ver e controlar este navegador.</p>
        <a className="button" href={outlook.url} target="_blank" rel="noopener noreferrer">Abrir Chromium do servidor ↗</a>
        <button className="button primary" disabled={ocupado} onClick={()=>acao('/finalizar')}>Finalizar e verificar conta</button>
      </>}
      <button className="button" disabled={ocupado} onClick={()=>acao('/finalizar',{cancelar:true})}>Fechar janela</button>
    </div>}
    {outlook?.ativo&&!acompanhar&&<>
      <button className="button" disabled={ocupado} onClick={()=>estado==='acao_necessaria'?
        acao('/verificar',{manual:true}):acao('/conectar')}>
        {outlook.permiteSala?'Verificar sessão salva':'Conectar Outlook'}
      </button>
      {outlook.permiteSala&&<button className="button primary" disabled={ocupado} onClick={()=>acao('/parear')}>Iniciar login no servidor</button>}
    </>}
    {ocupado&&<p role="status">Aguarde a atualização da conexão…</p>}
    {outlook?.central&&estado==='conectado'&&<TesteSessao url={endpoint} email/>}
  </section>;
}
