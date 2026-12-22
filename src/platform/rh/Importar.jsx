import {useState} from 'react';
import {api,messageOf} from '../../services/api';

export default function Importar({concluir}){
  const hoje=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
  const [de,iniciar]=useState(hoje.slice(0,7)+'-01'),[ate,terminar]=useState(hoje);
  const [ocupado,esperar]=useState(false),[erro,falha]=useState('');
  async function executar(event){
    event.preventDefault();
    if(ocupado)return;
    esperar(true);
    falha('');
    try{
      const res=await api.post('/rh/sincronizar',{de,ate},{timeout:155000});
      concluir(res.data);
    }catch(e){
      falha(e.code==='ECONNABORTED'?'O servidor demorou a responder. Atualize o painel para conferir a última sincronização.':messageOf(e));
    }finally{esperar(false);}
  }
  return <form onSubmit={executar}>
    <p>Selecione o período de Rescisões Encerradas do Portal GPS. As entrevistas já respondidas serão preservadas.</p>
    <div className="rh-dates">
      <label>De<input type="date" value={de} disabled={ocupado} required max={ate} onChange={e=>iniciar(e.target.value)}/></label>
      <label>Até<input type="date" value={ate} disabled={ocupado} required min={de} onChange={e=>terminar(e.target.value)}/></label>
    </div>
    <button className="rh-primary" disabled={ocupado}>{ocupado?'Consultando o Portal…':'Sincronizar pelo servidor'}</button>
    {erro&&<p role="alert">{erro}</p>}
  </form>;
}
