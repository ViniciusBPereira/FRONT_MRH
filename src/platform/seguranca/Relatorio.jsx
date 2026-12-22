import {useState} from 'react';
import {FiDownload} from 'react-icons/fi';
import {api} from '../../services/api';

export default function Relatorio({caso,compacto=false}){
  const [ocupado,esperar]=useState(false),[erro,falha]=useState('');
  async function baixar(e){
    e.stopPropagation();
    if(ocupado)return;
    esperar(true);falha('');
    try{
      const {data}=await api.get('/seguranca/'+caso.id+'/relatorio.pdf',{responseType:'blob',timeout:120000});
      if(data.type!=='application/pdf')throw Error();
      const href=URL.createObjectURL(data);
      const a=document.createElement('a');
      a.href=href;a.download='SSMA-'+caso.protocolo+'-tratativa.pdf';
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(href),60000);
    }catch(e){
      falha(e.response?.status===403?'Acesso não autorizado.':'Não foi possível gerar o PDF. Tente novamente.');
    }finally{esperar(false);}
  }
  return <div>
    <button type="button" className="button" onClick={baixar} disabled={ocupado}
      title="Baixar o registro e a tratativa já salva" aria-label={'Baixar PDF da ocorrência '+caso.protocolo+' e da tratativa'}>
      <FiDownload/> {ocupado?'Gerando…':compacto?'PDF':'Baixar PDF com tratativa'}
    </button>
    {erro&&<small role="alert" className="st-error">{erro}</small>}
  </div>;
}
