import {useEffect,useRef,useState} from 'react';
import {api,messageOf} from '../services/api';

export function ModalNC({children,onClose}){
 const dialog=useRef(null);
 useEffect(()=>{const d=dialog.current;d.showModal();return ()=>d.close();},[]);
 return <dialog className="nc-modal" ref={dialog} aria-label="Detalhes da não conformidade" onCancel={onClose}>{children}</dialog>;
}

export function EvidenciasNC({nc,editar}){
 const [lista,setLista]=useState([]),[erro,setErro]=useState(''),[arquivo,setArquivo]=useState(null),[busy,setBusy]=useState(false);
 const file=useRef(null),key=useRef(null);
 const url='/regulatorio/'+nc.id+'/anexos';
 const carregar=()=>api.get(url).then(r=>setLista(r.data));
 useEffect(()=>{carregar().catch(e=>setErro(messageOf(e)));},[url]);
 async function anexar(){
  if(!arquivo)return;
  setBusy(true);setErro('');
  try{
   const body=new FormData();body.set('arquivo',arquivo);
   await api.post(url,body,{headers:{'X-Anexo-Id':key.current}});
   await carregar();setArquivo(null);file.current.value='';
  }catch(e){setErro(messageOf(e));}finally{setBusy(false);}
 }
 async function baixar(a){
  try{const {data}=await api.get(url+'/'+a.id,{responseType:'blob'});const href=URL.createObjectURL(data);
   const link=document.createElement('a');link.href=href;link.download=a.nome;link.click();setTimeout(()=>URL.revokeObjectURL(href),1500);
  }catch{setErro('Não foi possível baixar o anexo.');}
 }
 return <section className="nc-files"><h3>Evidências da tratativa</h3>
 {lista.map(a=><p key={a.id}><button className="button" onClick={()=>baixar(a)}>{a.nome}</button> · {a.autor} · {new Date(a.criado).toLocaleDateString('pt-BR')}</p>)}
 {editar&&nc.presente&&<div><label>Anexar foto ou documento (JPG, PNG ou PDF, até 8 MB)<input ref={file} type="file" disabled={busy} accept="image/jpeg,image/png,application/pdf" onChange={e=>{const f=e.target.files[0];key.current=crypto.randomUUID();setErro(f?.size>8*1024*1024?'O limite por arquivo é 8 MB.':'');setArquivo(f?.size>8*1024*1024?null:f);}}/></label>
 <button className="button" disabled={busy||!arquivo} onClick={anexar}>{busy?'Anexando…':'Anexar evidência'}</button></div>}
 {erro&&<p role="alert">{erro}</p>}</section>;
}
