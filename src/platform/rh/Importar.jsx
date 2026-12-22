import {useState} from 'react';
import {api,messageOf} from '../../services/api';

function consultar(de,ate){
  return new Promise((resolve,reject)=>{
    const id=crypto.randomUUID();
    const timer=setTimeout(()=>encerrar(null,'O Portal não respondeu. Confira a extensão e a aba do Portal.'),150000);
    function encerrar(data,erro){
      clearTimeout(timer);window.removeEventListener('message',receber);
      if(erro)reject(Error(erro));else resolve(data);
    }
    function receber(event){
      const m=event.data;
      if(event.origin!==location.origin||event.source!==window||m?.id!==id||m.acao!=='rh-mrh-resultado')return;
      encerrar(m.resultado?.data,m.resultado?.erro||(!m.resultado?'Extensão indisponível.':''));
    }
    window.addEventListener('message',receber);
    window.postMessage({acao:'rh-mrh-consultar',id,de:de.replaceAll('-',''),ate:ate.replaceAll('-','')},location.origin);
  });
}
const hoje=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
const inicio=hoje.slice(0,7)+'-01';
export default function Importar({concluir}){
  const [de,iniciar]=useState(inicio),[ate,terminar]=useState(hoje),[ocupado,esperar]=useState(''),[erro,falha]=useState('');
  async function executar(arquivo,extensao=false){
    esperar(arquivo?'Lendo o arquivo…':'Consultando as páginas do Portal…');falha('');
    try{
      if(!arquivo&&!extensao){
        const res=await api.post('/rh/sincronizar',{de,ate},{timeout:155000});
        concluir(res.data);
        return;
      }
      let data;
      if(arquivo){
        if(arquivo.size>64000000)throw Error('Selecione um JSON de até 64 MB.');
        const payload=JSON.parse((await arquivo.text()).replace(/^\uFEFF/,''));
        data=payload.data;
        const total=payload.total??payload.totalCount??payload.Total??payload.recordsTotal??payload.totalRecords;
        if(!Array.isArray(data)||payload.success===false)throw Error('Use a resposta JSON de Rescisões Encerradas com o campo data.');
        if(total!=null&&Number(total)!==data.length)throw Error('A exportação não contém todas as páginas. Use a sincronização pelo Portal.');
      }else{
        if(!document.documentElement.hasAttribute('data-mrh-rh'))throw Error('Instale a extensão MRH e recarregue as duas abas ou importe um arquivo JSON.');
        data=await consultar(de,ate);
      }
      if(!data?.length)throw Error('Nenhum registro encontrado para o período.');
      const chaves='DS_ID RA_NOME RA_MAT DS_MAT RA_FILIAL DS_FILIAL DS_CR CTT_RES CTT_DESC01 CR RJ_DESC RA_ADMISSA DS_ULTIMO_DIA_TRABALHO_EFETIVO DS_ULT_DIA_TRAB TR_ULTIMO_DIA_TRAB DS_ID_PROCESSO_RESCISAO TR_DESCRICAO CTT_XNDIRE CTT_XNGERE D_E_L_E_T_'.split(' ');
      const filtrados=data.map(r=>Object.fromEntries(chaves.map(k=>[k,r[k]])));
      const body=new FormData();
      body.set('arquivo',new Blob([JSON.stringify(filtrados)],{type:'application/json'}),'mrh.json');
      body.set('origem',arquivo?'Arquivo':'Portal');
      esperar('Atualizando '+data.length+' rescisões…');
      const res=await api.post('/rh/importar',body,{timeout:120000});
      concluir(res.data);
    }catch(e){falha(e instanceof SyntaxError?'O JSON está incompleto ou inválido. Exporte a resposta completa.':e.response?messageOf(e):e.message);}
    finally{esperar('');}
  }
  return <>
    <p>O servidor consulta Rescisões Encerradas com a conta do Portal GPS configurada no Backend. Confira se a equipe de RH pode acessar todos os contratos dessa conta.</p>
    <form onSubmit={e=>{e.preventDefault();executar();}}>
      <div className="rh-dates"><label>De<input type="date" value={de} required max={ate} onChange={e=>iniciar(e.target.value)}/></label>
      <label>Até<input type="date" value={ate} required min={de} onChange={e=>terminar(e.target.value)}/></label></div>
      <button className="rh-primary" disabled={!!ocupado}>Sincronizar pelo servidor</button>
      <details><summary>Usar a extensão do navegador</summary>
        <p>Com a extensão MRH instalada, entre no <a href="https://portal.gpssa.com.br/" rel="noreferrer" target="_blank">Portal GPS</a> no mesmo navegador. Mantenha uma única aba do Portal aberta.</p>
        <button type="button" disabled={!!ocupado||!de||!ate||de>ate} onClick={()=>executar(null,true)}>Consultar pela extensão</button>
      </details>
    </form>
    <hr/><h3>Importar arquivo do Portal</h3>
    <p>Selecione a resposta completa em JSON. Reimportar uma MRH preserva a entrevista já respondida.</p>
    <input type="file" aria-label="Resposta do Portal em JSON" accept=".json,.txt,application/json" disabled={!!ocupado} onChange={e=>{const arquivo=e.target.files?.[0];e.target.value='';if(arquivo)executar(arquivo);}}/>
    {ocupado&&<p role="status">{ocupado}</p>}{erro&&<p role="alert">{erro}</p>}
  </>;
}
