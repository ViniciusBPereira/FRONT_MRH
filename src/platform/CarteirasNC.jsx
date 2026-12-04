import {useEffect,useState} from 'react';
import {api,messageOf} from '../services/api';

const campos=['diretor','regional','gerente','supervisor'];
const endereco='/regulatorio/carteiras';

export function CarteirasNC({auditorias,pendentes,editar}){
  const [nivel,setNivel]=useState('gerente'),[selecionada,setSelecionada]=useState('');
  const [contatos,setContatos]=useState({}),[rascunho,setRascunho]=useState(null);
  const [lote,setLote]=useState(null),[erro,setErro]=useState(''),[aviso,setAviso]=useState('');
  const [ocupado,setOcupado]=useState(false);
  useEffect(()=>{api.get(endereco).then(r=>setContatos(r.data)).catch(e=>setErro(messageOf(e)));},[]);

  const carteiras=new Map();
  const grupoDe=origem=>campos.slice(0,campos.indexOf(nivel)+1).map(campo=>origem[campo]||'');
  for(const auditoria of auditorias){
    if(!auditoria.origem[nivel])continue;
    const grupo=grupoDe(auditoria.origem);
    const chave=JSON.stringify(grupo);
    if(!carteiras.has(chave))carteiras.set(chave,{grupo,ids:[]});
  }
  for(const nc of pendentes)carteiras.get(JSON.stringify(grupoDe(nc.origem)))?.ids.push(nc.id);
  const atual=carteiras.get(selecionada);
  const numeros=contatos[selecionada]||[];
  const assinatura=JSON.stringify([selecionada,atual?.ids,numeros]);
  const links=lote?.assinatura===assinatura ? lote.links : [];
  const texto=rascunho??numeros.map(numero=>'+'+numero).join('\n');
  function trocar(){
    setRascunho(null);setLote(null);setErro('');setAviso('');
  }
  async function agir(fn){
    setOcupado(true);setErro('');setAviso('');
    try{await fn();}catch(e){setErro(messageOf(e));}finally{setOcupado(false);}
  }
  function salvar(){
    const linhas=texto.split(/[\n,;]+/).map(valor=>valor.trim()).filter(Boolean);
    if(linhas.some(valor=>!/^\+?[\d\s().-]+$/.test(valor))){
      setErro('Digite somente telefones, um por linha.');return;
    }
    const telefones=linhas.map(valor=>{
      const numero=valor.replace(/\D/g,'');
      return !valor.startsWith('+')&&[10,11].includes(numero.length)?'55'+numero:numero;
    });
    agir(async()=>{
      const {data}=await api.put(endereco,{carteira:atual.grupo,telefones});
      setContatos(prev=>({...prev,[selecionada]:data}));setRascunho(null);setLote(null);
      setAviso('Telefones salvos.');
    });
  }
  function preparar(){
    agir(async()=>{
      const {data}=await api.post(endereco+'/cobrancas',{nivel,carteira:atual.grupo,ids:atual.ids});
      setLote({assinatura,links:data.links});
    });
  }
  return <section className="nc-list nc-carteiras" aria-labelledby="nc-carteiras-titulo">
    <h2 id="nc-carteiras-titulo">Cobrança por carteira</h2>
    <div className="nc-hierarchy">
      <label>Agrupar por<select disabled={ocupado} value={nivel} onChange={e=>{setNivel(e.target.value);setSelecionada('');trocar();}}>
        <option value="gerente">Gerente</option><option value="supervisor">Supervisor</option>
      </select></label>
      <label>Carteira<select disabled={ocupado} value={atual?selecionada:''} onChange={e=>{setSelecionada(e.target.value);trocar();}}>
        <option value="">Selecione uma carteira</option>
        {[...carteiras].sort((a,b)=>a[1].grupo.at(-1).localeCompare(b[1].grupo.at(-1),'pt-BR')).map(([chave,{grupo,ids}])=>
          <option key={chave} value={chave}>{[...grupo].reverse().filter(Boolean).join(' · ')} ({ids.length})</option>)}
      </select></label>
    </div>
    {atual&&<>
      <p><strong>{atual.ids.length}</strong> NCs pendentes nos filtros atuais · <strong>{numeros.length}</strong> destinatário(s)</p>
      {editar&&<label>Telefones do WhatsApp<textarea rows={3} disabled={ocupado} value={texto}
        placeholder="+55 11 99999-9999" onChange={e=>{setRascunho(e.target.value);setLote(null);}}/></label>}
      <div className="nc-row-actions">
        {editar&&<button className="button" type="button" disabled={ocupado||rascunho===null} onClick={salvar}>Salvar telefones</button>}
        <button className="button primary" type="button" disabled={ocupado||rascunho!==null||!numeros.length||!atual.ids.length||atual.ids.length>300||links.length>0} onClick={preparar}>Preparar lote</button>
      </div>
      {atual.ids.length>300&&<p>Reduza os filtros para preparar até 300 NCs por vez.</p>}
    </>}
    {erro&&<p role="alert" className="notice error">{erro}</p>}
    {aviso&&<p role="status">{aviso}</p>}
    {links.length>0&&<div className="nc-lote">
      <strong>Mensagens preparadas</strong>
      <p>Abra cada conversa para revisar e confirmar o envio no WhatsApp.</p>
      <ul>{links.map(({telefone,parte,url})=><li key={telefone+'-'+parte}>
        <a href={url} target="_blank" rel="noreferrer">+{telefone} · Parte {parte}</a>
      </li>)}</ul>
    </div>}
  </section>;
}
