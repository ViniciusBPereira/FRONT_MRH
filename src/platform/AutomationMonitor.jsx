import { useEffect,useState } from 'react';
import { api,messageOf } from '../services/api';
export default function AutomationMonitor({item,canLogs,canOperate}){
 const [frame,setFrame]=useState(null),[error,setError]=useState(''),[logs,setLogs]=useState(''),[interacting,setInteracting]=useState(false),[text,setText]=useState(''),[sending,setSending]=useState(false),[notice,setNotice]=useState('');
 async function send(event){setSending(true);setError('');try{await api.post(`/automations/${item.id}/runs/${item.run_id}/input`,event);setNotice('Comando enviado. Aguarde a tela atualizar.');if(event.type==='text')setText('');}catch(e){setError(messageOf(e));}finally{setSending(false);}}
 function click(event){if(!interacting||sending||!frame?.interactive)return;const rect=event.currentTarget.getBoundingClientRect();send({type:'click',x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))});}
 useEffect(()=>{
  let cancelled=false,timer;
  async function update(){
   if(document.hidden){timer=setTimeout(update,3000);return;}
   try{
    const {data}=await api.post(`/automations/${item.id}/runs/${item.run_id}/monitor`);
    if(cancelled)return;setFrame(data);setError('');
    if(canLogs){try{const r=await api.get(`/automations/${item.id}/runs/${item.run_id}/logs`);if(!cancelled)setLogs(r.data.logs);}catch{if(!cancelled)setLogs('Não foi possível carregar os logs.');}}
   }catch(e){if(!cancelled){setError(messageOf(e));setFrame(null);}}
   finally{if(!cancelled)timer=setTimeout(update,3000);}
  }
  update();return()=>{cancelled=true;clearTimeout(timer);};
 },[item.id,item.run_id,canLogs]);
 return <div className="auto-monitor">{error&&<p role="alert" className="auto-error">{error}</p>}<div className="auto-screen">{frame?.image?<img src={frame.image} alt="Tela atual do robô" onClick={click} style={{cursor:interacting&&frame.interactive?'crosshair':'default'}}/>:<div role="status">{frame?.message||'Conectando ao executor…'}</div>}</div><div className="auto-monitor-meta"><span>{frame?.captured_at?`Atualização: ${new Date(frame.captured_at).toLocaleTimeString('pt-BR')}`:'Sem imagem recente'}</span><span>{frame?.status==='paused'?'Execução pausada':'Atualização periódica'}</span></div>{frame?.image&&<small>{frame.message}</small>}
 {canOperate&&frame?.interactive&&<div className="auto-desktop-controls"><label><input type="checkbox" checked={interacting} onChange={e=>setInteracting(e.target.checked)}/> Habilitar interação com esta tela</label>{interacting&&<><p>Clique no campo da tela e use os controles abaixo. Aguarde cada atualização antes do próximo comando.</p><form onSubmit={e=>{e.preventDefault();send({type:'text',text});}}><input aria-label="Texto para inserir na tela" type="password" autoComplete="off" value={text} maxLength={1000} onChange={e=>setText(e.target.value)} placeholder="Texto ou senha"/><button className="button" disabled={sending||!text}>Inserir texto</button></form><div className="auto-actions">{[['Tab','Tab'],['Enter','Enter'],['Backspace','Apagar'],['Escape','Esc'],['SelectAll','Selecionar tudo'],['ArrowDown','Abaixo']].map(([key,label])=><button className="button" disabled={sending} key={key} onClick={()=>send({type:'key',key})}>{label}</button>)}</div>{notice&&<small role="status">{notice}</small>}</>}</div>}
 {canLogs&&<details open><summary>Logs recentes</summary><pre>{logs||'Aguardando saída do robô…'}</pre></details>}</div>;
}
