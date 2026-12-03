import { useEffect,useState } from 'react';
import { FiPlay,FiPause,FiSquare } from 'react-icons/fi';
import { api,messageOf } from '../services/api';
import AutomationMonitor from './AutomationMonitor';

const date=value=>value?new Date(value).toLocaleString('pt-BR'):'—';
const duration=value=>value==null?'—':`${Math.floor(value/60)} min ${Math.floor(value%60)} s`;
const phases={queued:'Fila',checking:'Verificação',downloading:'Download do pacote',extracting:'Extração do ZIP',environment:'Ambiente',dependencies:'Dependências',starting:'Inicialização',running:'Processamento',waiting_input:'Ação necessária',paused:'Pausa',finished:'Encerramento'};
export default function AutomationExecution({item,canLogs,canMonitor,canOperate,onCommand,busy}){
 const [logs,setLogs]=useState(null),[error,setError]=useState(''),[screen,setScreen]=useState(false);
 const t=item.telemetry||{},state=item.execution||{},active=['queued','starting','running','paused'].includes(item.status);
 const running=['starting','running','paused'].includes(item.status)&&state.code!=='offline';
 useEffect(()=>{
  if(!canLogs||!item.run_id)return;
  let cancelled=false,timer;
  async function update(){
   try{const response=await api.get(`/automations/${item.id}/runs/${item.run_id}/logs`);if(!cancelled){setLogs(response.data);setError('');}}
   catch(e){if(!cancelled)setError(messageOf(e));}
   finally{if(!cancelled)timer=setTimeout(update,3000);}
  }
  setLogs(null);update();return()=>{cancelled=true;clearTimeout(timer);};
 },[item.id,item.run_id,canLogs]);
 const progress=t.progress&&t.progress.total>0&&t.progress.current<=t.progress.total?t.progress:null;
 return <div className="auto-execution">
  <section className={`auto-execution-state ${state.code}`} aria-live="polite"><span className={`auto-status ${state.code}`}>{state.label||'Aguardando'}</span><p>{state.message}</p>{t.diagnosis&&<p><strong>Diagnóstico:</strong> {t.diagnosis}</p>}</section>
  {canOperate&&item.enabled&&<div className="auto-actions">
   <button className="button" disabled={busy||(active&&item.desired_state==='running')} onClick={()=>onCommand(item,'play')}><FiPlay/>{item.desired_state==='paused'?'Retomar':'Play'}</button>
   <button className="button" disabled={busy||!active||item.desired_state==='paused'} onClick={()=>onCommand(item,'pause')}><FiPause/>Pausar</button>
   <button className="button" disabled={busy||!active} onClick={()=>onCommand(item,'stop')}><FiSquare/>Parar</button>
  </div>}
  <dl className="auto-execution-metrics">
   <div><dt>Etapa</dt><dd>{phases[t.phase]||phases[item.status]||'—'}</dd></div>
   <div><dt>Tempo decorrido</dt><dd>{duration(t.elapsed_seconds)}</dd></div>
   <div><dt>Memória dos processos</dt><dd>{t.memory_mb==null?'—':`${Math.round(t.memory_mb)} MB`}</dd></div>
   <div><dt>Código de saída</dt><dd>{item.exit_code??'—'}</dd></div>
   <div><dt>Avisos / erros observados</dt><dd>{t.warning_count||0} / {t.error_count||0}</dd></div>
   <div><dt>Executor</dt><dd>{item.agent_name}</dd></div>
  </dl>
  {t.phase==='downloading'&&t.package_bytes>0&&<label className="auto-run-progress">Baixado: {Math.round((t.downloaded_bytes||0)/1024**2)} de {Math.round(t.package_bytes/1024**2)} MB<progress value={t.downloaded_bytes||0} max={t.package_bytes}/></label>}
  {progress&&<label className="auto-run-progress">Progresso informado pelo robô: {progress.current} / {progress.total}<progress value={progress.current} max={progress.total}/></label>}
  {Object.keys(t.counters||{}).length>0&&<div className="auto-observed"><strong>Informações encontradas nos logs</strong><div>{Object.entries(t.counters).map(([key,value])=><span key={key}>{{pending:'Pesquisas pendentes',new_items:'Pesquisas novas',drafts:'Rascunhos registrados',messages:'Mensagens registradas'}[key]}: <b>{value}</b></span>)}</div></div>}
  <div className="auto-timestamps"><span>Solicitada: {date(item.queued_at)}</span><span>Início: {date(item.started_at)} · Fim: {date(item.finished_at)}</span><span>Último contato do executor: {date(item.last_seen)}</span><span>Último registro recebido: {date(t.last_output_at)}</span></div>
  {canMonitor&&<><button className="button" onClick={()=>setScreen(!screen)}>{screen?'Recolher tela':'Abrir tela do robô'}</button>{screen&&(running?<><p className="auto-screen-hint">{item.platform==='windows'?'No teste Windows, faça login na janela do robô aberta neste computador. A imagem abaixo acompanha essa janela.':'Este robô tem uma tela própria. Use os controles para realizar login quando necessário.'}</p><AutomationMonitor item={item} canLogs={false} canOperate={canOperate}/></>:<div className="auto-screen"><div>{active?'A tela estará disponível quando o executor iniciar o robô e abrir uma janela.':'A execução encerrou. Os logs e o resultado permanecem disponíveis abaixo.'}</div></div>)}</>}
  {canLogs&&<section className="auto-execution-logs"><h3>Logs da execução</h3>{error&&<p role="alert" className="auto-error">{error}</p>}{logs?.log_truncated&&<p>Exibindo o trecho mais recente dos logs.</p>}<pre aria-label="Logs da execução">{logs?.logs||'Nenhuma saída recebida do robô até o momento.'}</pre></section>}
 </div>;
}
