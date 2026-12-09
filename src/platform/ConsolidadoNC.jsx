import {Fragment,useEffect,useState} from 'react';
import {FiCamera} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import {identificarVigilante} from './vigilantesNC';

export function Checklist({auditoria}){
 const [rows,setRows]=useState(null),[erro,setErro]=useState(''),[tentativa,setTentativa]=useState(0);
 useEffect(()=>{
   let atual=true;
   setRows(null);setErro('');
   api.get('/regulatorio/auditorias/'+auditoria+'/checklist',{timeout:60000})
     .then(r=>{if(atual)setRows(r.data);}).catch(e=>{if(atual)setErro(messageOf(e));});
   return ()=>{atual=false;};
 },[auditoria,tentativa]);
 if(erro)return <p role="alert">{erro} <button className="button" onClick={()=>setTentativa(tentativa+1)}>Tentar novamente</button></p>;
 if(!rows)return <p role="status">Consultando checklist…</p>;
 if(!rows.length)return <p>Nenhuma resposta ou evidência disponível.</p>;
 return <div className="nc-check">{rows.map(r=><article key={r.id}><strong>{r.pergunta}</strong>
 {r.resposta!==null&&<p>Resposta: {r.resposta||'Em branco'}</p>}
 {r.fotos.length>0&&<div className="nc-fotos">{r.fotos.map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><img loading="lazy" referrerPolicy="no-referrer" src={url} alt={'Evidência '+(i+1)} onError={e=>{e.currentTarget.hidden=true;}}/><span><FiCamera/> Abrir foto {i+1}</span></a>)}</div>}</article>)}</div>;
}

function Auditoria({auditoria:n,itens,abrir,faixa,cobrar,editar}){
 const [check,setCheck]=useState(itens.length===0);
 return <section className="nc-audit"><header><strong>PF - Auditoria #{n.numero}</strong><span>{identificarVigilante(n.origem.colaborador).nome||'Colaborador não informado'}</span><span>{n.origem.execucao?String(n.origem.execucao).slice(0,10).split('-').reverse().join('/'):'Data indisponível'}</span><button className="button" onClick={()=>setCheck(!check)} aria-expanded={check}><FiCamera/>Checklist e fotos</button></header>
 {check&&<Checklist auditoria={n.auditoria}/>}
 {itens.length>0&&<div className="nc-scroll"><table><thead><tr><th>Pergunta</th><th>Resposta</th><th>Tratativa</th><th>Ações</th></tr></thead><tbody>{itens.map(item=><tr key={item.id}><td>{item.pergunta}</td><td><b className="nc-negative">{item.origem.resposta||'Não'}</b></td><td>{item.estado} · {faixa(item)}{item.origem.realizada_gps&&<small className="nc-gps-origem">GPSVISTA · {item.origem.realizada_gps.tarefas.map(numero=>'#'+numero).join(', ')}</small>}<small>{item.responsavel_nome||'Sem responsável'}</small></td><td><div className="nc-row-actions"><button className="button" onClick={()=>abrir(item.id,'tratar')}>{editar?'Tratar / anexar':'Consultar'}</button>{cobrar&&item.presente&&item.estado!=='Tratada'&&<><button className="button" onClick={()=>abrir(item.id,'email')}>Cobrar por e-mail</button><button className="button" onClick={()=>abrir(item.id,'whatsapp')}>Cobrar por WhatsApp</button></>}</div></td></tr>)}</tbody></table></div>}</section>;
}

export const chaveDoCr=audit=>audit.origem.cr_id||audit.contrato||audit.auditoria;

export function consolidar(auditorias,ncs){
 const porId=new Map(auditorias.map(a=>[a.auditoria,{...a,itens:[]}]));
 for(const nc of ncs){
  if(!porId.has(nc.auditoria))porId.set(nc.auditoria,{...nc,itens:[]});
  porId.get(nc.auditoria).itens.push(nc);
 }
 const grupos=new Map();
 for(const audit of porId.values()){
  const chave=chaveDoCr(audit);
  if(!grupos.has(chave))grupos.set(chave,{chave,auditorias:[]});
  grupos.get(chave).auditorias.push(audit);
 }
 for(const grupo of grupos.values()){
  grupo.auditorias.sort((a,b)=>String(b.origem.execucao||'').localeCompare(String(a.origem.execucao||''))||b.numero-a.numero);
  grupo.ultima=grupo.auditorias[0];
  grupo.abertas=grupo.ultima.itens.filter(n=>n.presente&&n.estado!=='Tratada').length;
 }
 return [...grupos.values()].sort((a,b)=>(a.ultima.contrato||'').localeCompare(b.ultima.contrato||'','pt-BR',{numeric:true}));
}

export function ConsolidadoNC({grupos,abrir,faixa,cobrar,editar}){
 const [aberto,setAberto]=useState(null);
 return <div className="nc-scroll"><table className="nc-resumo"><thead><tr>{['CR','Gerente regional','Gerente','Supervisor','Status','Data da auditoria','Colaborador auditado'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{grupos.map(g=>{
  const n=g.ultima,o=n.origem,expandido=aberto===g.chave;
  return <Fragment key={g.chave}><tr className="nc-cr-resumo" onClick={()=>setAberto(expandido?null:g.chave)}>
   <td><button type="button" className="nc-cr-toggle" aria-expanded={expandido}><span aria-hidden="true">{expandido?'▾':'▸'}</span> {n.contrato||'CR sem descrição'}</button></td>
   <td>{o.regional||'—'}</td><td>{o.gerente||'—'}</td><td>{o.supervisor||'—'}</td>
   <td><span className={g.abertas?'nc-status-pendente':'nc-status-conforme'}>{g.abertas?'NC abertas ('+g.abertas+')':'Conforme'}</span></td>
   <td>{o.execucao?String(o.execucao).slice(0,10).split('-').reverse().join('/'):'—'}</td><td>{identificarVigilante(o.colaborador).nome||'—'}</td></tr>
   {expandido&&<tr><td colSpan={7}><p>Diretor: {o.diretor||'Não informado'}</p>{g.auditorias.map(a=><div key={a.auditoria}>{!a.itens.length&&<p>Auditoria sem NC.</p>}<Auditoria auditoria={a} itens={a.itens} abrir={abrir} faixa={faixa} editar={editar} cobrar={cobrar}/></div>)}</td></tr>}</Fragment>;
 })}</tbody></table></div>;
}
