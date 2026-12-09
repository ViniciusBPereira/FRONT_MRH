import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const endpoint='/regulatorio/outlook-web';

export default function OutlookAdminNC(){
  const [outlook,setOutlook]=useState(null);
  const [erro,setErro]=useState('');
  const [conectando,setConectando]=useState(false);
  const verificando=['abrindo','autenticando','mfa'].includes(outlook?.estado);
  const acaoNecessaria=outlook?.estado==='acao_necessaria';

  useEffect(()=>{
    const cancelar=new AbortController();
    api.get(endpoint+'/admin',{signal:cancelar.signal})
      .then(({data})=>setOutlook(data))
      .catch(e=>{if(!cancelar.signal.aborted)setErro(messageOf(e));});
    return ()=>cancelar.abort();
  },[]);

  useEffect(()=>{
    if(!verificando)return;
    const cancelar=new AbortController();
    let id;
    const acompanhar=async()=>{
      try{
        const {data}=await api.post(endpoint+'/verificar',{}, {signal:cancelar.signal,timeout:45000});
        if(!cancelar.signal.aborted){setOutlook(data);setErro('');}
      }catch(e){if(!cancelar.signal.aborted)setErro(messageOf(e));}
      if(!cancelar.signal.aborted)id=setTimeout(acompanhar,2000);
    };
    id=setTimeout(acompanhar,1200);
    return ()=>{cancelar.abort();clearTimeout(id);};
  },[verificando]);

  async function conectar(){
    setConectando(true);setErro('');
    try{
      const {data}=acaoNecessaria?
        await api.post(endpoint+'/verificar',{manual:true},{timeout:45000}):
        await api.post(endpoint+'/conectar',{});
      setOutlook(data);
    }catch(e){setErro(messageOf(e));}finally{setConectando(false);}
  }

  return <section className="panel permission-panel">
    <div className="panel-heading"><h2>Outlook da Tratativa NC</h2></div>
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {!outlook&&!erro&&<p role="status">Consultando a conexão…</p>}
    {outlook&&<p role="status">{outlook.mensagem||(outlook.ativo?
      'Conecte a conta usada para enviar as cobranças.':'Envio pelo Outlook está desativado.')}</p>}
    {outlook?.senhaVnc&&<p>Senha temporária do VNC: <code>{outlook.senhaVnc}</code></p>}
    {outlook?.ativo&&<button type="button" className="button primary" onClick={conectar}
      disabled={conectando||verificando||outlook.estado==='conectado'}>
      {outlook.estado==='conectado'?'Outlook conectado':verificando||conectando?'Aguardando Outlook…':
        acaoNecessaria?'Verificar conexão':'Conectar Outlook'}
    </button>}
  </section>;
}
