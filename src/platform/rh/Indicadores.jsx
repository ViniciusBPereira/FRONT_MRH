import {useState} from 'react';
const taxa=(n,b)=>b?Math.round(n*100/b)+'%':'—';
const dimensoes={contratos:'CR',gerencias:'Gerência',funcoes:'Função',tempo:'Tempo de casa',contatos:'Último contato'};
const criterios={recepcao:'Recepção',treinamento:'Treinamento',atividades:'Atividades',lideranca:'Orientação da liderança',relacao:'Relação com líderes',materiais:'EPIs e materiais',estrutura:'Estrutura'};
function Barra({valor,n,base,cor}){
  return <div className="rh-rank">
    <div><span>{valor}</span><strong>{n} · {taxa(n,base)}</strong></div>
    <div className="rh-track"><i style={{width:base?taxa(n,base):'0%',background:cor}}/></div>
  </div>;
}
function Ranking({q,titulo,cor}){
  const [todos,abrir]=useState(false);
  return <section className="rh-card">
    <h2>{titulo||q.titulo}</h2>
    <p>{q.base} respondentes{q.k==='melhoria'?' · Cada pessoa pode marcar várias opções.':''}</p>
    {!q.base&&<small>Sem respostas para esta pergunta.</small>}
    {q.itens.slice(0,todos?undefined:5).map(([valor,n])=><Barra key={valor} {...{valor,n,base:q.base,cor}}/>)}
    {q.itens.length>5&&<button className="rh-text" onClick={()=>abrir(!todos)}>{todos?'Mostrar menos':'Ver todas as opções'}</button>}
  </section>;
}
export default function Indicadores({dados,macro,detalhar}){
  const [chave,alterar]=useState('motivo'),[grupo,agrupar]=useState('contratos'),[busca,filtrar]=useState('');
  const [ordem,ordenar]=useState('pendentes'),[secao,navegar]=useState('Visão geral');
  const porId=Object.fromEntries(dados.map(d=>[d.k,d]));
  const positivos=id=>porId[id]?.itens.find(([v])=>['Sim','Boa','Bom'].includes(v))?.[1]||0;
  if(!macro||!porId.motivo)return null;
  const campo={contratos:'cr',gerencias:'gerente',funcoes:'funcao',tempo:'tempo',contatos:'contato'}[grupo];
  const grupos=macro[grupo].filter(g=>g.chave.toLowerCase().includes(busca.toLowerCase()));
  const peso=g=>({pendentes:g.total-g.feitas,total:g.total,participacao:g.feitas/g.total,indicacao:g.baseIndicacao?g.indicaria/g.baseIndicacao:-1})[ordem];
  grupos.sort((a,b)=>peso(b)-peso(a)||b.total-a.total);
  const mensal=macro.mensal.slice(-12);
  const max=Math.max(1,...mensal.map(g=>g.total));
  return <div className="rh-insights">
    {!porId.motivo.base&&<p role="status">Ainda não há entrevistas respondidas nesses filtros.</p>}
    <div className="rh-subnav">{['Visão geral','Comparar grupos','Por pergunta'].map(t=><button key={t} aria-pressed={secao===t} onClick={()=>navegar(t)}>{t}</button>)}</div>
    {secao==='Visão geral'&&<>
    <div className="rh-pair">
      <section className="rh-card"><h2>Participação por mês de saída</h2><p>Até 12 meses com desligamentos · Respondidas / elegíveis</p>
        {!mensal.length?<p>Sem desligamentos elegíveis.</p>:<div className="rh-chart">{mensal.map(g=><div key={g.chave}>
          <strong>{taxa(g.feitas,g.total)}</strong>
          <div className="rh-column" style={{height:Math.max(2,Math.round(g.total*138/max))}}><i style={{height:taxa(g.feitas,g.total)}}/></div>
          <b>{g.feitas}/{g.total}</b><small>{g.chave.slice(5)}/{g.chave.slice(2,4)}</small>
        </div>)}</div>}
        <p className="rh-legend"><i/>Respondidas <i/>Pendentes</p>
      </section>
      <section className="rh-card"><h2>Entrevistas pendentes por contato</h2><p>Último resultado registrado pelo RH</p>
        {macro.contatos.every(g=>g.total===g.feitas)?<p>Nenhuma entrevista pendente.</p>:macro.contatos.filter(g=>g.total>g.feitas).map(g=>
          <Barra key={g.chave} valor={g.chave} n={g.total-g.feitas} base={macro.contatos.reduce((n,h)=>n+h.total-h.feitas,0)} cor="#c47920"/>)}
      </section>
      <Ranking q={porId.motivo} titulo="Motivos de saída"/>
      <Ranking q={porId.melhoria} titulo="Prioridades de melhoria" cor="#4961bc"/>
      <section className="rh-card"><h2>Experiência no trabalho</h2><p>Respostas positivas, da menor para a maior proporção</p>
        {Object.entries(criterios).sort(([a],[b])=>positivos(a)/(porId[a].base||1)-positivos(b)/(porId[b].base||1)).map(([id,t])=><Barra key={id} valor={t} n={positivos(id)} base={porId[id].base}/>)}
      </section>
      <section className="rh-card"><h2>Recomendação e retorno</h2><p>Percentual de respostas “Sim”</p>
        {[['indicacao','Indicariam o Grupo GPS'],['retorno','Voltariam a trabalhar aqui'],['treinamento','Receberam treinamento'],['esclarecido','Tiveram o motivo de saída esclarecido']].map(([id,t])=>
          <Barra key={id} valor={t} n={positivos(id)} base={porId[id].base} cor="#4961bc"/>)}
      </section>
    </div></>}
    {secao==='Comparar grupos'&&    <section className="rh-card"><div className="rh-between"><div><h2>Comparar resultados</h2><small>Selecione um grupo para abrir os registros no acompanhamento.</small></div>
      <div className="rh-actions"><label>Agrupar por<select value={grupo} onChange={e=>{agrupar(e.target.value);filtrar('');}}>{Object.entries(dimensoes).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      <label>Ordenar por<select value={ordem} onChange={e=>ordenar(e.target.value)}><option value="pendentes">Mais pendentes</option><option value="total">Mais elegíveis</option><option value="participacao">Maior participação</option><option value="indicacao">Maior recomendação</option></select></label>
      <label>Localizar<input type="search" value={busca} onChange={e=>filtrar(e.target.value)} placeholder="Pesquisar na tabela"/></label></div></div>
      <div className="rh-scroll rh-compact"><table><thead><tr>{[dimensoes[grupo],'Elegíveis','Pendentes','Respondidas','Participação','Indicariam'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{grupos.map(g=><tr key={g.chave}><td>{g.chave==='Não informado'?g.chave:<button className="rh-text" title="Abrir registros no acompanhamento" onClick={()=>detalhar(campo,g.chave)}>{g.chave} ↗</button>}</td><td>{g.total}</td><td>{g.total-g.feitas}</td><td>{g.feitas}</td><td><b>{taxa(g.feitas,g.total)}</b><div className="rh-track"><i style={{width:taxa(g.feitas,g.total)}}/></div></td><td>{taxa(g.indicaria,g.baseIndicacao)} <small>{g.indicaria} de {g.baseIndicacao}</small></td></tr>)}</tbody></table>
      {!grupos.length&&<p>Nenhum grupo encontrado.</p>}</div>
    </section>}
    {secao==='Por pergunta'&&<section className="rh-card"><label>Explorar por pergunta<select value={chave} onChange={e=>alterar(e.target.value)}>{dados.map(q=><option key={q.k} value={q.k}>{q.titulo}</option>)}</select></label>
      <Ranking key={chave} q={porId[chave]}/></section>}
  </div>;
}
