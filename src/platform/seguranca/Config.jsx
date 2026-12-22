import {useEffect,useState} from 'react';
import {api,messageOf} from '../../services/api';
import {Copiar} from './Comunicar';
const url='/seguranca';
export default function Config(){
  const [c,set]=useState(null),[grupos,lista]=useState([]),[msg,avisar]=useState(''),[busy,esperar]=useState(false);
  const [resultado,informar]=useState('');
  const [carregando,carregar]=useState(false),[erroGrupos,erroLista]=useState('');
  async function consultar(signal){
    carregar(true);erroLista('');
    try{
      const {data}=await api.get(url+'/grupos',{signal,timeout:110000});
      if(!signal?.aborted)lista(data);
    }catch(e){
      if(!signal?.aborted)erroLista(messageOf(e));
    }finally{if(!signal?.aborted)carregar(false);}
  }
  useEffect(()=>{
    api.get(url+'/config').then(r=>set(r.data)).catch(e=>avisar(messageOf(e)));
    const controller=new AbortController();
    consultar(controller.signal);
    return ()=>controller.abort();
  },[]);
  if(!c)return <p>{msg||'Carregando…'}</p>;
  function campo(nome,check=false){
    return {[check?'checked':'value']:c[nome]??(check?false:''),onChange:e=>{set({...c,[nome]:check?e.target.checked:e.target.value});avisar('');}};
  }
  async function salvar(e){
    e.preventDefault();
    if((c.avisarGrupo||c.renovar)&&!window.confirm([
      'Salvar as alterações?',
      c.avisarGrupo&&'O grupo selecionado receberá um aviso a cada nova ocorrência.',
      c.renovar&&'O link anterior será invalidado.'
    ].filter(Boolean).join('\n')))return;
    esperar(true);
    try{
      const {data}=await api.put(url+'/config',c);
      set({...c,renovar:false,link:data.link});avisar('Configuração salva.');
    }catch(ex){avisar(messageOf(ex));}finally{esperar(false);}
  }
  async function importar(event){
    const arquivo=event.target.files?.[0];
    event.target.value='';
    if(!arquivo)return;
    esperar(true);informar('');
    try{
      if(arquivo.size>8*1024*1024)throw Error('Use uma planilha de até 8 MB.');
      const {default:ExcelJS}=await import('exceljs');
      const livro=new ExcelJS.Workbook();
      await livro.xlsx.load(await arquivo.arrayBuffer());
      const aba=livro.worksheets[0];
      if(!aba||aba.rowCount>25001)throw Error('Use a primeira aba com até 25.000 registros.');
      const colunas={};
      aba.getRow(1).eachCell((cel,i)=>{
        const nome=cel.text.toLowerCase().replace(/[ -]/g,'').trim();
        if(['cr','gerente','email'].includes(nome)){
          if(colunas[nome])throw Error('Coluna duplicada: '+nome);
          colunas[nome]=i;
        }
      });
      if(!colunas.cr||!colunas.gerente||!colunas.email)throw Error('A primeira linha deve conter CR, GERENTE e EMAIL.');
      const linhas=[];
      aba.eachRow((row,i)=>{
        if(i===1)return;
        const item={};
        for(const [nome,col] of Object.entries(colunas)){
          const cell=row.getCell(col);
          item[nome]=cell.text.trim();
          if(nome==='cr'&&typeof cell.value==='number'&&/^0{2,40}$/.test(cell.numFmt))
            item.cr=item.cr.padStart(cell.numFmt.length,'0');
        }
        if(Object.values(item).some(Boolean))linhas.push(item);
      });
      if(!linhas.length)throw Error('A planilha não contém registros.');
      if(!window.confirm('Substituir a lista inteira de '+c.total+' CRs por '+linhas.length+' registros? A alteração será imediata.'))return;
      const {data}=await api.put(url+'/gerentes',{linhas},{timeout:60000});
      set(atual=>({...atual,total:data.total}));
      informar(data.total+' CRs importados.');
    }catch(ex){informar(ex.response?messageOf(ex):ex.message);}finally{esperar(false);}
  }
  return <form className="st-card" onSubmit={salvar}>
    <h2>Gerentes por CR</h2>
    <p>{c.total} CRs cadastrados. Cada ocorrência gera um e-mail para o gerente do contrato selecionado.</p>
    <label>Substituir lista de contratos (.xlsx)
      <input type="file" accept=".xlsx" disabled={busy} onChange={importar}/>
    </label>
    <p>Na primeira aba, use as colunas CR, GERENTE e EMAIL. Formate o CR como texto para preservar zeros à esquerda. Importe a lista completa antes de distribuir o link.</p>
    {resultado&&<p role="status">{resultado}</p>}
    <details><summary>Feriados locais da CAT (opcional)</summary>
      <p>O painel pula sábados, domingos e as datas informadas ao calcular o próximo dia útil.</p>
      <label>Datas em AAAA-MM-DD, separadas por espaço<input placeholder="2026-12-25 2027-01-01" {...campo('feriados')}/></label>
    </details>
    {!c.total&&<p role="alert">O registro exige um CR. Importe a lista antes de compartilhar o formulário.</p>}
    <h2>Formulário da liderança</h2>
    <label className="st-check"><input type="checkbox" {...campo('ativo',true)}/>Ativar formulário de registro</label>
    {c.link&&<><Copiar url={c.link}/><label className="st-check"><input type="checkbox" {...campo('renovar',true)}/>Gerar outro link e invalidar o atual ao salvar</label></>}
    <h2>Grupo dos técnicos de SSMA</h2>
    <label>Grupo da conta conectada<select {...campo('grupo')}><option value="">Sem grupo</option>
      {c.grupo&&!grupos.find(g=>g.id===c.grupo)&&<option value={c.grupo}>Grupo salvo</option>}
      {grupos.map(g=><option key={g.id} value={g.id}>{g.nome}</option>)}</select></label>
    <button type="button" className="button" disabled={busy||carregando} onClick={()=>consultar()}>{carregando?'Consultando grupos…':'Atualizar grupos'}</button>
    {erroGrupos?<p role="alert">{erroGrupos}</p>:!carregando&&!grupos.length&&<p>Nenhum grupo encontrado. Inclua o número da plataforma no grupo dos técnicos e clique em Atualizar grupos.</p>}
    <label className="st-check"><input type="checkbox" disabled={!c.avisarGrupo&&(!c.grupo||!c.ativo)} {...campo('avisarGrupo',true)}/>Avisar o grupo a cada nova ocorrência</label>
    <p>Somente novas ocorrências geram avisos. O grupo recebe protocolo, CR, data, hora, tipo de local e link da tratativa. Compartilhe o link do formulário manualmente com a liderança.</p>
    <button className="button primary" disabled={busy}>Salvar configuração</button>
    {msg&&<p role="status">{msg}</p>}
  </form>;
}
