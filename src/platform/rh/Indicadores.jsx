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
    {q.itens.slice(0,todos?undefined:5).map(([valor,n])=><Barra key={valor} {...{valor,n,base:q.base,cor}}/>)}
    {q.itens.length>5&&<button className="rh-text" onClick={()=>abrir(!todos)}>{todos?'Mostrar menos':'Ver todas as opções'}</button>}
  </section>;
}
export default function Indicadores({dados,macro}){
  const [chave,alterar]=useState('motivo'),[grupo,agrupar]=useState('contratos'),[busca,filtrar]=useState('');
  const porId=Object.fromEntries(dados.map(d=>[d.k,d]));
  const positivos=id=>porId[id]?.itens.find(([v])=>['Sim','Boa','Bom'].includes(v))?.[1]||0;
  if(!macro||!porId.motivo)return null;
  const grupos=macro[grupo].filter(g=>g.chave.toLowerCase().includes(busca.toLowerCase()));
  const mensal=macro.mensal.slice(-12);
  const max=Math.max(1,...mensal.map(g=>g.total));
  return <div className="rh-insights">
    {!porId.motivo.base&&<p role="status">Ainda não há entrevistas respondidas nesses filtros.</p>}
    <div className="rh-kpis">{[['indicacao','Indicariam o Grupo GPS'],['retorno','Voltariam a trabalhar aqui'],['treinamento','Receberam treinamento'],['lideranca','Avaliam bem a liderança']].map(([id,t])=>
      <section key={id}><span>{t}</span><b>{taxa(positivos(id),porId[id].base)}</b><small>{positivos(id)} de {porId[id].base} respostas</small></section>)}</div>
    <div className="rh-pair">
      <Ranking q={porId.motivo} titulo="Motivos de saída"/>
      <Ranking q={porId.melhoria} titulo="Prioridades de melhoria" cor="#3464b9"/>
      <section className="rh-card"><h2>Experiência no trabalho</h2><p>Respostas positivas em cada tema</p>
        {Object.entries(criterios).map(([id,t])=><Barra key={id} valor={t} n={positivos(id)} base={porId[id].base}/>)}
      </section>
      <section className="rh-card"><h2>Participação por mês de saída</h2><p>Até 12 meses com desligamentos · Respondidas / elegíveis</p>
        <div className="rh-chart">{mensal.map(g=><div key={g.chave}>
          <strong>{taxa(g.feitas,g.total)}</strong>
          <div className="rh-column" style={{height:Math.max(2,Math.round(g.total*148/max))}}><i style={{height:taxa(g.feitas,g.total)}}/></div>
          <b>{g.feitas}/{g.total}</b><small>{g.chave.slice(5)}/{g.chave.slice(2,4)}</small>
        </div>)}</div>
        <p className="rh-legend"><i/>Respondidas <i/>Pendentes</p>
      </section>
    </div>
    <section className="rh-card"><div className="rh-between"><h2>Comparar resultados</h2>
      <div className="rh-actions"><label>Agrupar por<select value={grupo} onChange={e=>{agrupar(e.target.value);filtrar('');}}>{Object.entries(dimensoes).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      <label>Localizar<input type="search" value={busca} onChange={e=>filtrar(e.target.value)} placeholder="Pesquisar na tabela"/></label></div></div>
      <div className="rh-scroll rh-compact"><table><thead><tr>{[dimensoes[grupo],'Elegíveis','Pendentes','Respondidas','Participação','Indicariam'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{grupos.map(g=><tr key={g.chave}><td><b>{g.chave}</b></td><td>{g.total}</td><td>{g.total-g.feitas}</td><td>{g.feitas}</td><td><b>{taxa(g.feitas,g.total)}</b></td><td>{taxa(g.indicaria,g.baseIndicacao)} <small>{g.indicaria} de {g.baseIndicacao}</small></td></tr>)}</tbody></table>
      {!grupos.length&&<p>Nenhum grupo encontrado.</p>}</div>
    </section>
    <section className="rh-card"><label>Explorar por pergunta<select value={chave} onChange={e=>alterar(e.target.value)}>{dados.map(q=><option key={q.k} value={q.k}>{q.titulo}</option>)}</select></label>
      <Ranking key={chave} q={porId[chave]}/></section>
  </div>;
}
