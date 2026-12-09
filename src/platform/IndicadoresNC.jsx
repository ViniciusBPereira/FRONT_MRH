import {useState} from 'react';

const dia=valor=>String(valor||'').slice(0,10);
const ddmm=valor=>valor.slice(5).split('-').reverse().join('/');
const numero=valor=>valor.toLocaleString('pt-BR');
const normalizar=valor=>String(valor||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const faixas=['Em dia','1º aviso (1 a 30 dias)','2º aviso (31 a 60 dias)','3º aviso (61 a 90 dias)','Mais de 90 dias','Sem prazo'];
const situacoes=['Aberta','Iniciada','Tratada'];
const prazoEmDias=(prazo,hoje)=>{
  const dias=(Date.parse(hoje)-Date.parse(dia(prazo)))/86400000;
  return Number.isFinite(dias)?dias:null;
};

function faixa(dias){
  if(dias==null)return 5;
  if(dias<=0)return 0;
  if(dias<=30)return 1;
  if(dias<=60)return 2;
  if(dias<=90)return 3;
  return 4;
}

function itensDe(auditoria,fonte,hoje){
  if(fonte==='gps')return (auditoria.origem.tarefas_nc||[]).filter(t=>!t.arquivada).map(t=>({
    titulo:t.nome||'NC sem descrição',estado:t.realizada?2:t.inicio||normalizar(t.status)==='iniciada'?1:0,
    dias:prazoEmDias(t.prazo,hoje)
  }));
  return auditoria.itens.filter(n=>n.presente).map(n=>({
    titulo:n.pergunta,estado:n.estado==='Tratada'?2:n.estado==='Em tratativa'?1:0,dias:n.dias
  }));
}

export function IndicadoresNC({grupos,regrasOuro}){
  const [fonte,setFonte]=useState('gps');
  const hoje=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});
  const regras=new Set(regrasOuro?.map(normalizar));
  const dias=new Map(),motivos=new Map();
  let totalAuditorias=0,naoConformes=0;
  const contratos=grupos.map(grupo=>{
    const auditorias=grupo.auditorias.filter(a=>fonte!=='gps'||!a.origem.fora_origem);
    const linha={id:grupo.chave,contrato:auditorias[0]?.contrato||'CR sem descrição',auditorias:auditorias.length,
      total:0,abertas:0,tratadas:0,ouro:0,faixas:faixas.map(()=>0)};
    for(const auditoria of auditorias){
      const data=dia(auditoria.origem.execucao);
      if(data)dias.set(data,(dias.get(data)||0)+1);
      const itens=itensDe(auditoria,fonte,hoje);
      totalAuditorias++;
      if(auditoria.itens.some(n=>n.presente)||itens.length)naoConformes++;
      for(const item of itens){
        linha.total++;
        if(item.estado===2)linha.tratadas++;
        else{linha.abertas++;linha.faixas[faixa(item.dias)]++;}
        const chave=normalizar(item.titulo);
        if(regras.has(chave))linha.ouro++;
        if(!motivos.has(chave))motivos.set(chave,{titulo:item.titulo,estados:[0,0,0],total:0});
        const motivo=motivos.get(chave);
        motivo.estados[item.estado]++;
        motivo.total++;
      }
    }
    return linha;
  }).filter(c=>c.auditorias).sort((a,b)=>b.abertas-a.abertas||b.auditorias-a.auditorias);
  const somar=campo=>contratos.reduce((s,c)=>s+c[campo],0);
  const totaisFaixa=faixas.map((_,i)=>contratos.reduce((s,c)=>s+c.faixas[i],0));
  const serie=[...dias].sort(([a],[b])=>a.localeCompare(b)).slice(-60);
  const ranking=[...motivos.values()].sort((a,b)=>b.total-a.total).slice(0,12);
  const maximo=Math.max(1,...serie.map(([,total])=>total));
  const conformes=totalAuditorias-naoConformes;
  const taxa=totalAuditorias?Math.round(100*conformes/totalAuditorias):0;

  return <section className="nc-bi" aria-label="Visão de indicadores">
    <div className="nc-bi-origem"><label>Origem das NCs
      <select value={fonte} onChange={e=>setFonte(e.target.value)}>
        <option value="gps">GPSVISTA · tarefas filhas</option>
        <option value="painel">Plataforma · perguntas do checklist</option>
      </select>
    </label>
    {!regrasOuro&&<p>Regra de Ouro aguarda a lista de classificação do BI.</p>}</div>
    <div className="nc-stats">{[
      ['Auditorias PF',totalAuditorias],['Contratos',contratos.length],['NCs totais',somar('total')],
      ['NCs Regra de Ouro',regrasOuro?somar('ouro'):null],['NCs tratadas',somar('tratadas')],['NCs em aberto',somar('abertas')]
    ].map(([rotulo,total])=><div key={rotulo}><span>{rotulo}</span><strong>{total==null?'—':numero(total)}</strong></div>)}</div>
    <div className="nc-bi-graficos">
      <section className="panel nc-list">
        <h2>Auditorias por dia</h2>
        {serie.length?<div className="nc-barras">{serie.map(([data,total])=><div key={data} title={data}>
          <span>{total}</span><i style={{height:(total/maximo*98)+'px'}}/><small>{ddmm(data)}</small>
        </div>)}</div>:<p>Sem auditorias no recorte.</p>}
      </section>
      <section className="panel nc-list">
        <h2>Conformidade das auditorias PF</h2>
        <div className="nc-conformidade">
          <div className="nc-anel" style={{'--taxa':taxa+'%'}} aria-hidden="true"/>
          <div><strong>{numero(conformes)} conformes · {taxa}%</strong><p>{numero(naoConformes)} não conformes</p></div>
        </div>
      </section>
      <section className="panel nc-list nc-bi-motivos">
        <h2>NCs por motivo e situação</h2>
        {ranking.length?<><div className="nc-bi-legenda">{situacoes.map((s,i)=><span key={s} data-situacao={i}>{s}</span>)}</div>
          <ol className="nc-ranking">{ranking.map(({titulo,total,estados})=><li key={titulo}>
          <span>{titulo}</span><strong>{numero(total)}</strong>
          <div className="nc-bi-segmentos" aria-label={estados.map((n,i)=>situacoes[i]+' '+n).join(', ')}>
            {estados.map((n,i)=>n>0&&<span key={situacoes[i]} data-situacao={i} title={situacoes[i]+' '+numero(n)}
              style={{width:(100*n/ranking[0].total)+'%'}}/>)}
          </div>
        </li>)}</ol></>:<p>Sem NCs no recorte.</p>}
      </section>
    </div>
    <section className="panel nc-list nc-bi-tabela">
      <h2>Consolidado por CR</h2>
      {contratos.length?<div className="nc-scroll" tabIndex={0} aria-label="Totais por contrato">
        <table><thead><tr>
          {['CR / Contrato','Auditorias','NCs totais','Tratadas','Em aberto','Regra de Ouro',...faixas].map(t=><th key={t} scope="col">{t}</th>)}
        </tr></thead><tbody>{contratos.map(c=><tr key={c.id}>
          <th scope="row">{c.contrato}</th>
          {[c.auditorias,c.total,c.tratadas,c.abertas,regrasOuro?c.ouro:null,...c.faixas].map((n,i)=>
            <td key={i}>{n==null?'—':numero(n)}</td>)}
        </tr>)}</tbody><tfoot><tr><th scope="row">Total</th>
          {[totalAuditorias,somar('total'),somar('tratadas'),somar('abertas'),regrasOuro?somar('ouro'):null,...totaisFaixa]
            .map((n,i)=><td key={i}>{n==null?'—':numero(n)}</td>)}
        </tr></tfoot></table>
      </div>:<p>Nenhum CR no recorte.</p>}
    </section>
  </section>;
}
