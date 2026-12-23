import {useState} from 'react';
import {FiDownload} from 'react-icons/fi';
import {api,messageOf} from '../../services/api';

export const valor=v=>Array.isArray(v)?v.join(' • '):v||'—';
export const dataBR=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
export const horaBR=v=>new Date(v).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});

export default function Exportar({ids,filtros={},quantidade}){
  const [ocupado,esperar]=useState(''),[erro,falha]=useState('');
  async function baixar(tipo){
    esperar(tipo);falha('');
    try{
      const params=Object.fromEntries(Object.entries(filtros).filter(([k,v])=>!['status','pagina'].includes(k)&&v));
      const {data}=await api.post('/rh/relatorio',{ids:ids?.length?ids:undefined,filtros:params},{timeout:120000});
      const blob=tipo==='PDF'?await (await import('./RelatorioPdf')).gerar(data):await (await import('./Planilha')).gerar(data);
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;a.download='Entrevistas-RH-'+(ids?.length===1?ids[0]:'consolidado')+(tipo==='PDF'?'.pdf':'.xlsx');
      a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch(e){falha(e.response?messageOf(e):'Não foi possível gerar o arquivo. Reduza a seleção e tente novamente.');}
    finally{esperar('');}
  }
  return <div className="rh-actions">
    {['Excel','PDF'].map(t=><button key={t} disabled={!!ocupado||quantidade===0} onClick={()=>baixar(t)}><FiDownload/>{ocupado===t?'Gerando…':t}</button>)}
    {erro&&<p role="alert">{erro}</p>}
  </div>;
}
