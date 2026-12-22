import {useCallback,useEffect,useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {FiRefreshCw,FiSettings} from 'react-icons/fi';
import {useAuth} from '../Auth';
import {api,messageOf} from '../../services/api';
import Caso from './Caso';
import Config from './Config';
import './ssma.css';

const data=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const dia=v=>new Date(+new Date(v)-10800000).toISOString().slice(0,10);
function cat(c,feriados){
  if(c.obito==='Sim')return 'Imediata';
  const d=new Date(dia(c.ocorrido)+'T12:00:00Z');
  do{d.setUTCDate(d.getUTCDate()+1);}while([0,6].includes(d.getUTCDay())||feriados.includes(dia(d)));
  return dia(d);
}
const horas=(a,b)=>(+new Date(a)-new Date(b))/3600000;
function prazo(c,feriados){
  const catAberta=!c.cat&&(c.aplicaveis?.includes('CAT')||c.obito==='Sim');
  if(c.encerrado)return 'Encerrado';
  if(c.obito==='Sim'&&!c.cat)return 'CAT imediata';
  if(catAberta&&dia(Date.now())>cat(c,feriados))return 'CAT em atraso';
  if(!c.classificado&&horas(Date.now(),c.criado)>12)return 'Classificação em atraso';
  if(!c.depoimento&&(c.aplicaveis?.includes('Depoimento')||!c.classificado)&&horas(Date.now(),c.ocorrido)>24)return 'Depoimento em atraso';
  if(!c.classificado)return 'Classificar até '+data(+new Date(c.criado)+43200000);
  if(catAberta)return 'CAT até '+cat(c,feriados).split('-').reverse().join('/');
  if(!c.depoimento&&c.aplicaveis?.includes('Depoimento'))return 'Depoimento até '+data(+new Date(c.ocorrido)+86400000);
  return 'Em acompanhamento';
}
const media=valores=>valores.length?Math.round(valores.reduce((a,b)=>a+b,0)*60/valores.length)+' min':'—';
const percentual=(n,t)=>t?Math.round(n/t*100)+'%':'—';
export default function Painel(){
  const {can}=useAuth(),[p,setP]=useSearchParams(),id=p.get('caso'),config=p.has('config')&&can('seguranca','configurar');
  const [fluxo,set]=useState(null),[erro,falha]=useState(''),[busca,buscar]=useState(''),[etapa,filtrar]=useState(''),[tipo,classificar]=useState(''),[prioridade,priorizar]=useState('');
  const carregar=useCallback(async()=>{
    try{set((await api.get('/seguranca')).data);falha('');}catch(e){falha(messageOf(e));}
  },[]);
  useEffect(()=>{carregar();const timer=setInterval(carregar,30000);return()=>clearInterval(timer);},[carregar]);
  if(!fluxo)return <p>{erro||'Carregando ocorrências…'}</p>;
  const feriados=fluxo.feriados.split(/[,\s]+/);
  const todos=fluxo.casos.map(c=>({...c,prazo:prazo(c,feriados),alerta:Object.values(c.alertas||{}).some(a=>a!=='Confirmado')}));
  const linhas=todos.filter(c=>(!etapa||c.etapa===etapa)&&(!tipo||c.tipo===tipo)&&
    (!prioridade||(prioridade==='alertas'?c.alerta:prioridade==='abertos'?!c.encerrado:/atraso|imediata/.test(c.prazo)))&&
    [c.protocolo,c.colaborador,c.cliente,c.cr,c.responsavel].join(' ').toLowerCase().includes(busca.toLowerCase().trim()));
  const catCasos=linhas.filter(c=>c.obito!=='Sim'&&(c.cat||(c.aplicaveis?.includes('CAT')&&cat(c,feriados)<dia(Date.now()))));
  const metricas=[
    ['Tempo até comunicar',media(linhas.map(c=>horas(c.criado,c.ocorrido))),'Meta de até 1 hora'],
    ['Tempo até classificar',media(linhas.filter(c=>c.classificado).map(c=>horas(c.classificado,c.criado))),'Meta de até 12 horas'],
    ['CAT no prazo',percentual(catCasos.filter(c=>c.cat&&c.cat.slice(0,10)<=cat(c,feriados)).length,catCasos.length),'Emitidas ou vencidas, exceto óbitos'],
    ['Sem complemento',percentual(linhas.filter(c=>!c.complemento).length,linhas.length),'Sem solicitação de correção']
  ];
  return <div className="st">
    <div className="page-heading"><div><span className="eyebrow">SSMA · Segurança do Trabalho</span>
      <h1>{config?'Configurar comunicação':id?'Detalhes da ocorrência':'Acompanhamento de acidentes'}</h1></div>
      {config?<button className="button" onClick={()=>setP({})}>← Voltar ao painel</button>:!id&&<div className="st-row">
        <button className="button" onClick={carregar}><FiRefreshCw/> Atualizar</button>
        {can('seguranca','configurar')&&<button className="button primary" onClick={()=>setP({config:1})}><FiSettings/> Configurar</button>}</div>}
    </div>
    {erro&&<p role="alert">{erro}</p>}
    {config?<Config/>:id?<Caso key={id} id={id} fluxo={fluxo} editar={can('seguranca','tratar')} voltar={()=>setP({})} atualizar={carregar}/>:<>
      <div className="st-stats">{metricas.map(([nome,valor,nota])=><div key={nome}><span>{nome}</span><strong>{valor}</strong><small>{nota}</small></div>)}</div>
      <section className="st-card">
        <div className="st-row">{[['','Todas',todos.length],['abertos','Em aberto',todos.filter(c=>!c.encerrado).length],['prazo','Prazos críticos',todos.filter(c=>/atraso|imediata/.test(c.prazo)).length],['alertas','Alertas a conferir',todos.filter(c=>c.alerta).length]].map(([k,l,n])=>
          <button key={k} className={'button '+(prioridade===k?'primary':'')} onClick={()=>priorizar(k)}>{l} · {n}</button>)}</div>
        <div className="st-grid"><input type="search" placeholder="Protocolo, colaborador, cliente ou CR" aria-label="Buscar acidente" value={busca} onChange={e=>buscar(e.target.value)}/>
          <select aria-label="Etapa" value={etapa} onChange={e=>filtrar(e.target.value)}><option value="">Todas as etapas</option>{fluxo.etapas.map(e=><option key={e}>{e}</option>)}</select>
          <select aria-label="Tipo" value={tipo} onChange={e=>classificar(e.target.value)}><option value="">Todas as classificações</option>{fluxo.tipos.map(e=><option key={e}>{e}</option>)}</select></div>
        <div className="st-table"><table><thead><tr><th>Ocorrência</th><th>Colaborador e contrato</th><th>Etapa e responsável</th><th>Próximo prazo</th><th>Alertas ao SSMA</th></tr></thead>
        <tbody>{linhas.map(c=><tr key={c.id} onClick={()=>setP({caso:c.id})}><td><button className="button" onClick={e=>{e.stopPropagation();setP({caso:c.id});}}>#{c.protocolo} →</button><small>{data(c.ocorrido)}</small></td>
        <td><strong>{c.colaborador}</strong><small>{c.cliente} · CR {c.cr}</small></td><td><span className="st-pill">{c.etapa}</span><small>{c.tipo||'A classificar'} · {c.responsavel||'Sem responsável'}</small></td>
        <td className={/atraso|imediata/.test(c.prazo)?'st-error':''}>{c.prazo}{horas(c.criado,c.ocorrido)>1&&<small>Registro após 1 h</small>}</td>
        <td>E-mail · {c.alertas?.email}<small>WhatsApp · {c.alertas?.whatsapp}</small></td></tr>)}</tbody></table></div>
        {!linhas.length&&<p className="st-empty">{todos.length?'Nenhuma ocorrência atende aos filtros.':'Nenhuma ocorrência registrada. Configure o responsável e o link da liderança para começar.'}</p>}
        <p>Horários de Brasília. A previsão da CAT considera fins de semana e feriados cadastrados. Em caso de óbito, a comunicação é imediata. O painel acompanha o processo interno e não emite a CAT.</p>
      </section></>}
  </div>;
}