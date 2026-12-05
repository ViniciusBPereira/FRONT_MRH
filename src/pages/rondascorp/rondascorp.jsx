import { useCallback,useEffect,useRef,useState } from 'react';
import { FiDownload,FiRefreshCw,FiActivity } from 'react-icons/fi';
import { api,messageOf } from '../../services/api';
import { useAuth } from '../../platform/Auth';
const initial={dataInicio:'',horaInicio:'',dataFim:'',horaFim:'',roteiro:''};
const format=value=>value?String(value).replace('T',' ').replace('Z','').split('.')[0].replace(/^(\d{4})-(\d{2})-(\d{2})/,'$3/$2/$1'):'—';
export default function Rondas(){
 const {can,user}=useAuth();const [filters,setFilters]=useState(initial),[applied,setApplied]=useState(initial),[page,setPage]=useState(0),[rows,setRows]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[exporting,setExporting]=useState(false);const serial=useRef(0);const size=100;
 const load=useCallback(async()=>{const request=++serial.current;setLoading(true);setError('');try{const {data}=await api.get('/rondas',{params:{...applied,limit:size,offset:page*size}});if(request===serial.current)setRows(data);}catch(e){if(request===serial.current)setError(messageOf(e));}finally{if(request===serial.current)setLoading(false);}},[applied,page]);
 const crs=user.crs ?? (user.cr ? [user.cr] : []);
 const temCrs=crs.length>0;
 const [sincronizando,setSincronizando]=useState(false),[revisao,setRevisao]=useState(0);
 const [erroGps,setErroGps]=useState(''),[avisoGps,setAvisoGps]=useState('');
 useEffect(()=>{
   if(!temCrs){setLoading(false);return;}
   load();
   const intervalo=setInterval(load,300000);
   return()=>{clearInterval(intervalo);serial.current++;};
 },[load,temCrs,revisao]);
 async function atualizarDaGps(){
   setSincronizando(true);
   setErroGps('');setAvisoGps('');
   try{
     const {data}=await api.post('/rondas/sincronizar',{}, {timeout:300000});
     setAvisoGps(data.total===0?'A GPS não retornou rondas no período.':`Atualização concluída. ${data.total} ronda(s) processada(s).`);
     setPage(0);
     setRevisao(valor=>valor+1);
   }catch(e){setErroGps(messageOf(e));}
   finally{setSincronizando(false);}
 }
 async function download(){
   setExporting(true);setError('');
   try{
     const {dataInicio,horaInicio,dataFim,horaFim,roteiro}=filters;
     const params={};
     if(dataInicio) Object.assign(params,{dataInicio,horaInicio:horaInicio || '00:00'});
     if(dataFim) Object.assign(params,{dataFim,horaFim:horaFim || '23:59'});
     if(roteiro) params.roteiro=roteiro;
     const {data}=await api.get('/rondas/export/csv',{params,responseType:'blob'});
     const url=URL.createObjectURL(data);
     const link=document.createElement('a');
     link.href=url;
     link.download='XRLssj_DLGA.csv';
     link.click();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   }catch(e){setError(messageOf(e));}finally{setExporting(false);}
 }
 if(!temCrs)return <div className="empty-state"><FiActivity/><h2>Configure o CR de acesso</h2><p>O administrador precisa vincular um CR à sua conta antes da consulta.</p></div>;
 return <div className="rondas-page"><div className="page-heading"><div><span className="eyebrow">HOSPITAL DA MULHER · CRs {crs.join(', ')}</span><h1>Rondas Inova</h1><p>Acompanhe os roteiros e os registros da operação hospitalar.</p></div><div className="heading-actions"><button className="button" onClick={atualizarDaGps} disabled={sincronizando}><FiRefreshCw/>{sincronizando?'Consultando GPS…':'Atualizar da GPS'}</button>{can('rondas','export')&&<button className="button primary" onClick={download} disabled={exporting}><FiDownload/>{exporting?'Exportando…':'Exportar CSV'}</button>}</div></div><form className="panel ronda-filters" onSubmit={e=>{e.preventDefault();setApplied({...filters});setPage(0);}}>{[['dataInicio','Data inicial','date'],['horaInicio','Hora inicial','time'],['dataFim','Data final','date'],['horaFim','Hora final','time'],['roteiro','Roteiro','text']].map(([key,label,type])=><label key={key}>{label}<input type={type} value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}/></label>)}<button className="button primary">Aplicar filtros</button><button type="button" className="button" onClick={()=>{setFilters(initial);setApplied(initial);setPage(0);}}>Limpar</button></form>{(erroGps||error)&&<p className="notice error" role="alert">{erroGps||error}</p>}{avisoGps&&!error&&<p className="notice success" role="status">{avisoGps}</p>}<section className="panel rondas-results"><div className="panel-heading"><h2>Registros de rondas</h2></div><div className="table-scroll"><table><thead><tr><th>CR</th><th>Departamento</th><th>Roteiro</th><th>Cliente</th><th>Profissional</th><th>Chegada</th></tr></thead><tbody>{!loading&&rows.map((r,i)=><tr key={r.tarefa_numero || i}><td>{r.cr}</td><td>{r.nome_departamento}</td><td>{r.nome_roteiro}</td><td>{r.nome_cliente}</td><td>{r.nome_guarda}</td><td>{format(r.hora_chegada)}</td></tr>)}</tbody></table>{loading?<div className="empty-state" role="status">Carregando rondas…</div>:!rows.length&&<div className="empty-state">Nenhuma ronda encontrada para os filtros informados.</div>}</div><div className="pagination"><span>Página {page+1} · {rows.length} registros</span><div><button className="button" disabled={!page||loading} onClick={()=>setPage(page-1)}>Anterior</button><button className="button" disabled={rows.length<size||loading} onClick={()=>setPage(page+1)}>Próxima</button></div></div></section></div>;
}
