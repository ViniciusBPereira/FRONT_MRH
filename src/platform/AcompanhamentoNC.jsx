import {chaveDoCr} from './ConsolidadoNC';
import {identificarVigilante} from './vigilantesNC';

const dia=valor=>valor?String(valor).slice(0,10).split('-').reverse().join('/'):'—';
const compararData=(a,b)=>String(b||'').localeCompare(String(a||''));

export function registrosDoAcompanhamento(visao,grupos){
  const auditorias=grupos.flatMap(grupo=>grupo.auditorias);
  if(visao==='vigilantes')return auditorias
    .sort((a,b)=>compararData(a.origem.execucao,b.origem.execucao)||b.numero-a.numero)
    .map(auditoria=>({auditoria,id:auditoria.auditoria}));
  if(visao==='gps'){
    return auditorias.flatMap(auditoria=>{
      const porTarefa=new Map();
      for(const nc of auditoria.itens){
        for(const numero of nc.origem.realizada_gps?.tarefas||[])porTarefa.set(String(numero),nc);
      }
      return (auditoria.origem.tarefas_nc||[]).map(tarefa=>({
        auditoria,tarefa,nc:porTarefa.get(String(tarefa.numero)),id:auditoria.auditoria+'/'+tarefa.numero
      }));
    }).sort((a,b)=>compararData(a.tarefa.termino,b.tarefa.termino));
  }
  return auditorias.flatMap(auditoria=>auditoria.itens
    .filter(nc=>visao==='tratadas'?nc.estado==='Tratada':nc.presente&&nc.estado!=='Tratada')
    .map(nc=>({auditoria,nc,id:nc.id})))
    .sort((a,b)=>visao==='tratadas'?compararData(a.nc.conclusao,b.nc.conclusao):
      (b.nc.dias??-Infinity)-(a.nc.dias??-Infinity)||compararData(a.auditoria.origem.execucao,b.auditoria.origem.execucao));
}

const colunas={
  pendentes:['Vigilante auditado','CR / Auditoria','Pergunta da NC','Prazo','Ações'],
  tratadas:['Vigilante auditado','CR / Auditoria','Pergunta da NC','Conclusão','Ações'],
  vigilantes:['Vigilante auditado','Auditoria PF','Supervisão','Situação','Ações'],
  gps:['Vigilante auditado','CR / Auditoria pai','Tarefa filha','Situação na origem','Ações'],
};

export function agruparRegistrosPorCr(registros){
  const grupos=new Map();
  for(const registro of registros){
    const {auditoria}=registro;
    const chave=chaveDoCr(auditoria);
    if(!grupos.has(chave))grupos.set(chave,{chave,contrato:auditoria.contrato||'CR sem descrição',registros:[]});
    grupos.get(chave).registros.push(registro);
  }
  return [...grupos.values()].sort((a,b)=>a.contrato.localeCompare(b.contrato,'pt-BR',{numeric:true}));
}

export function AcompanhamentoAgrupado({grupos,porVigilante,...props}){
  if(!grupos.length)return <p>Nenhum registro para os filtros selecionados.</p>;
  return <div className="nc-acompanhamento-grupos">{grupos.map(grupo=>
    <details key={grupo.chave} open={grupos.length===1||undefined}>
      <summary>
        <strong>{porVigilante?grupo.nome||'Vigilante não identificado':grupo.contrato}</strong>
        {porVigilante&&grupo.distinguir&&grupo.re&&<span>RE {grupo.re}</span>}
        <span>{grupo.registros.length} registro(s)</span>
      </summary>
      <AcompanhamentoNC {...props} porVigilante={porVigilante} registros={grupo.registros}/>
    </details>
  )}</div>;
}

export function AcompanhamentoNC({visao,registros,abrir,abrirAuditoria,abrirCobranca,cobrar,editar,porVigilante}){
  if(!registros.length)return <p>Nenhum registro para os filtros selecionados.</p>;
  return <div className="nc-scroll"><table className="nc-acompanhamento">
    <thead><tr>{colunas[visao].slice(porVigilante?1:0).map(coluna=><th scope="col" key={coluna}>{coluna}</th>)}</tr></thead>
    <tbody>{registros.map(({id,auditoria,nc,tarefa})=>{
      const origem=auditoria.origem;
      const presentes=auditoria.itens.filter(item=>item.presente);
      const tratadas=auditoria.itens.filter(item=>item.estado==='Tratada').length;
      const abertas=presentes.filter(item=>item.estado!=='Tratada').length;
      const semNc=!auditoria.itens.length&&!(origem.tarefas_nc||[]).length&&!origem.fora_origem;
      const gps=nc?.origem.realizada_gps;
      return <tr key={id}>
        {!porVigilante&&<td><strong>{identificarVigilante(origem.colaborador||nc?.origem.colaborador).nome||'Não identificado'}</strong></td>}
        <td><strong>#{auditoria.numero}</strong><small>{dia(origem.execucao)}</small>{porVigilante&&<small>{auditoria.contrato}</small>}</td>
        {visao==='vigilantes'?<>
          <td>{origem.supervisor||'—'}<small>{[origem.gerente,origem.regional].filter(Boolean).join(' · ')}</small></td>
          <td><span className={semNc||(!abertas&&tratadas)?'nc-status-conforme':'nc-status-pendente'}>
            {origem.fora_origem?'Auditoria arquivada':semNc?'Conforme':abertas?abertas+' NC(s) em aberto':tratadas?'Tratativas concluídas':'NCs no histórico GPSVISTA'}
          </span>{tratadas>0&&<small>{tratadas} tratada(s)</small>}</td>
        </>:tarefa?<>
          <td><strong>#{tarefa.numero}</strong> · {tarefa.nome||'NC'}<small>{nc?'Pergunta vinculada':'Vínculo pela auditoria pai'}</small></td>
          <td>{tarefa.realizada?'Realizada':'Em aberto na última consulta'}{tarefa.arquivada&&' · Arquivada'}
            <small>{tarefa.realizada?'Término '+dia(tarefa.termino):'Prazo '+dia(tarefa.prazo)}</small></td>
        </>:<>
          <td>{nc.pergunta}<small>{nc.estado}{!nc.presente?' · Fora da origem':''}</small></td>
          <td>{visao==='tratadas'?dia(nc.conclusao):dia(nc.prazo)}
            {gps&&<small>GPSVISTA · {gps.tarefas.map(numero=>'#'+numero).join(', ')}</small>}
            {visao==='pendentes'&&nc.dias>0&&<small className="nc-late">{nc.dias} dia(s) de atraso</small>}
          </td>
        </>}
        <td><div className="nc-row-actions">
          {nc&&<button className="button" onClick={()=>abrir(nc.id,'tratar')}>{visao==='pendentes'&&editar?'Tratar':'Ver NC'}</button>}
          <button className="button" onClick={()=>abrirAuditoria(auditoria)}>Ver auditoria</button>
          {visao==='vigilantes'&&cobrar&&abertas>0&&
            <button className="button primary" onClick={()=>abrirCobranca(auditoria)}>Enviar link</button>}
        </div></td>
      </tr>;
    })}</tbody>
  </table></div>;
}
