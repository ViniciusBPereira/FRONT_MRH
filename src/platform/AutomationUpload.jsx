import { useState } from 'react';
import { prepareAnalysisForm } from './automationForm';
export default function AutomationUpload({agents,busy,progress,onAnalyze,serverErrors}){
 const [mode,setMode]=useState('manual'),[errors,setErrors]=useState({});
 const merged={...serverErrors,...errors};
 const message=key=>merged[key]&&<small id={'upload-error-'+key} className="auto-field-error" role="alert">{merged[key]}</small>;
 const attrs=key=>({ 'aria-invalid':Boolean(merged[key]),'aria-describedby':merged[key]?'upload-error-'+key:undefined });
 async function submit(e){
  e.preventDefault();const form=e.currentTarget;const prepared=prepareAnalysisForm(new FormData(form));setErrors(prepared.errors);
  if(Object.keys(prepared.errors).length){form.elements.namedItem(Object.keys(prepared.errors)[0])?.focus();return;}
  await onAnalyze(prepared.payload);
 }
 return <form className="auto-form" onSubmit={submit}><fieldset disabled={busy} className="auto-upload-fields">
  <label>Nome<input name="name" required maxLength={160} placeholder="Nome da automação" autoFocus {...attrs('name')}/>{message('name')}</label>
  <label>Pacote ZIP (até 1 GB)<input name="package" type="file" accept=".zip,application/zip" required/></label>
  <label>Executor<select name="agent_id" required defaultValue={agents.find(a=>a.enabled&&a.connected&&a.health?.ready)?.id||''} {...attrs('agent_id')}><option value="" disabled>Selecione um executor</option>{agents.filter(a=>a.enabled).map(a=><option value={a.id} key={a.id}>{a.name} · {a.platform}{!a.last_seen?' · nunca conectado':''}</option>)}</select>{message('agent_id')}</label>
  <small>Escolha Este computador para testar no Windows ou um executor Linux para usar o Chromium do servidor.</small>
  <details><summary>Meu robô precisa de login</summary><p>Envie o ZIP sem cookies ou perfil do seu computador. No primeiro Play, abra Acompanhar → Abrir tela do robô. No Linux, faça login nessa tela. No Windows, use a janela local. Para manter a sessão, o robô deve reutilizar um perfil dentro da sua pasta de trabalho.</p></details>
  {!agents.some(a=>a.enabled)&&<p>Cadastre um executor para continuar.</p>}
  <details onInvalidCapture={event=>{event.currentTarget.open=true;}} open={['description','runtime','entrypoint','arguments','timeout_seconds','interval_seconds','timeout_minutes','interval_minutes','schedule_mode'].some(key=>merged[key])||undefined}>
  <summary>Opções de execução</summary>
  <label>Descrição<textarea name="description" maxLength={2000} {...attrs('description')}/>{message('description')}</label>
  <div className="auto-form-row"><label>Runtime<select name="runtime" {...attrs('runtime')}><option value="python">Python</option><option value="node">Node.js</option></select>{message('runtime')}</label><label>Arquivo inicial<input name="entrypoint" placeholder="main.py" {...attrs('entrypoint')}/>{message('entrypoint')}</label></div>
  <small>Deixe o arquivo inicial vazio para tentar detectar automaticamente.</small>
  <label>Repetição<select name="schedule_mode" value={mode} onChange={e=>setMode(e.target.value)} {...attrs('schedule_mode')}><option value="manual">Manual — iniciar pelo Play</option><option value="internal">Agenda do próprio robô</option><option value="repeat">Repetir após cada execução</option></select>{message('schedule_mode')}</label>
  <div className="auto-form-row">{mode==='repeat'&&<label>Intervalo (minutos)<input name="interval_minutes" type="number" min="1" max="10080" step="1" defaultValue="60" required {...attrs('interval_minutes')}/>{message('interval_minutes')}{message('interval_seconds')}</label>}{mode!=='internal'&&<label>Tempo máximo por execução (minutos)<input name="timeout_minutes" type="number" min="0.5" max="1440" step="0.5" defaultValue="60" required {...attrs('timeout_minutes')}/>{message('timeout_minutes')}{message('timeout_seconds')}</label>}{mode==='internal'&&<small>O robô permanece em execução até sair ou receber Parar. O executor Windows atende um robô por vez.</small>}</div>
  <label>Argumentos (opcional)<input name="arguments" placeholder='["--modo", "teste"]' {...attrs('arguments')}/>{message('arguments')}</label>
  </details>
 </fieldset>{busy&&<div role="status"><progress value={progress} max="100"/> {progress}% {progress===100?'· Analisando…':''}</div>}<button className="button primary" disabled={busy||!agents.some(a=>a.enabled)}>{busy?'Analisando…':'Enviar para análise'}</button></form>;
}
