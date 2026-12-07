function dia(origem){return String(origem.execucao||'').slice(0,10);}

export function IndicadoresNC({grupos}){
  const auditorias=grupos.flatMap(g=>g.auditorias);
  const ncs=auditorias.flatMap(a=>a.itens).filter(n=>n.presente);
  const abertas=ncs.filter(n=>n.estado!=='Tratada');
  const conformes=auditorias.filter(a=>!(a.pendenciasTotal??a.itens.some(n=>n.presente&&n.estado!=='Tratada'))).length;
  const taxa=auditorias.length?Math.round(100*conformes/auditorias.length):0;
  const dias=new Map(),perguntas=new Map();
  for(const a of auditorias)if(dia(a.origem))dias.set(dia(a.origem),(dias.get(dia(a.origem))||0)+1);
  for(const n of abertas)perguntas.set(n.pergunta,(perguntas.get(n.pergunta)||0)+1);
  const serie=[...dias].sort(([a],[b])=>a.localeCompare(b)).slice(-14);
  const ranking=[...perguntas].sort((a,b)=>b[1]-a[1]).slice(0,5);
  const maximo=Math.max(1,...serie.map(([,total])=>total));
  return <>
    <div className="nc-stats">{[
      ['Auditorias PF',auditorias.length],['Contratos',grupos.length],['NCs registradas',ncs.length],
      ['NCs tratadas',ncs.length-abertas.length],['NCs em aberto',abertas.length],
      ['Prazo vencido',abertas.filter(n=>n.dias>0).length],
    ].map(([rotulo,total])=><div key={rotulo}><span>{rotulo}</span><strong>{total.toLocaleString('pt-BR')}</strong></div>)}</div>
    <div className="nc-painel-graficos">
      <section className="nc-list">
        <h2>Auditorias por dia</h2>
        {serie.length?<div className="nc-barras">{serie.map(([data,total])=><div key={data} title={data}>
          <span>{total}</span><i style={{height:(total/maximo*92)+'px'}}/><small>{data.slice(5).split('-').reverse().join('/')}</small>
        </div>)}</div>:<p>Sem auditorias no recorte.</p>}
      </section>
      <section className="nc-list">
        <h2>Situação das auditorias</h2>
        <div className="nc-conformidade">
          <div className="nc-anel" style={{'--taxa':taxa+'%'}} aria-hidden="true"/>
          <div><strong>{taxa}% sem NC pendente</strong><p>{conformes} sem pendências · {auditorias.length-conformes} com NC aberta</p></div>
        </div>
      </section>
      <section className="nc-list">
        <h2>Motivos mais frequentes das NCs abertas</h2>
        {ranking.length?<ol className="nc-ranking">{ranking.map(([texto,total])=><li key={texto}>
          <span>{texto}</span><strong>{total}</strong><meter min={0} max={ranking[0][1]} value={total} aria-label={texto}/>
        </li>)}</ol>:<p>Sem NCs abertas no recorte.</p>}
      </section>
    </div>
  </>;
}
