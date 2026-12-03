// The UI uses minutes; the API and existing persisted schedules continue to use seconds.
export function prepareAnalysisForm(form){
 const errors={};
 const mode=form.get('schedule_mode');
 const minutes=Number(form.get('interval_minutes'));
 const timeoutMinutes=mode==='internal'?60:Number(form.get('timeout_minutes'));
 const interval=mode==='repeat'?minutes*60:0;
 const timeout=timeoutMinutes*60;
 if(!['manual','repeat','internal'].includes(mode))errors.schedule_mode='Selecione como a automação deve executar.';
 if(mode==='repeat'&&(!Number.isInteger(minutes)||minutes<1||minutes>10080))errors.interval_minutes='Informe de 1 a 10.080 minutos inteiros (até 7 dias).';
 if(!Number.isInteger(timeout)||timeout<30||timeout>86400)errors.timeout_minutes='Informe de 0,5 a 1.440 minutos (30 segundos a 24 horas).';
 const args=String(form.get('arguments')??'').trim()||'[]';
 try{const parsed=JSON.parse(args);if(!Array.isArray(parsed)||parsed.length>30||parsed.some(v=>typeof v!=='string'||v.length>1000))throw new Error();}
 catch{errors.arguments='Use uma lista JSON de textos ou deixe vazio. Exemplo: ["--modo", "teste"].';}
 if(Object.keys(errors).length)return {errors};
 const payload=new FormData();
 for(const key of ['name','description','agent_id','runtime','entrypoint','package'])if(form.has(key))payload.set(key,form.get(key));
 if(mode==='internal')payload.set('internal_schedule','true');
 payload.set('interval_seconds',String(interval));payload.set('timeout_seconds',String(timeout));payload.set('arguments',args);
 return {errors,payload};
}
