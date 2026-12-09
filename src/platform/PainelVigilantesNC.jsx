import {FiCalendar,FiChevronDown,FiMapPin,FiUser} from 'react-icons/fi';
import {chaveDoCr} from './ConsolidadoNC';

const dia=valor=>valor?String(valor).slice(0,10).split('-').reverse().join('/'):'Data indisponível';
const plural=(quantidade,um,varios)=>quantidade+' '+(quantidade===1?um:varios);
const pendente=nc=>nc.presente&&nc.estado!=='Tratada';

export function agruparPorVigilante(registros,indice){
  const grupos=new Map();
  for(const registro of registros){
    const pessoa=indice.get(registro.auditoria.auditoria);
    if(!grupos.has(pessoa.chave))grupos.set(pessoa.chave,{...pessoa,registros:[]});
    grupos.get(pessoa.chave).registros.push(registro);
  }
  return [...grupos.values()].sort((a,b)=>Number(!a.nome)-Number(!b.nome)||
    a.nome.localeCompare(b.nome,'pt-BR',{sensitivity:'base'})||a.re.localeCompare(b.re));
}

export default function PainelVigilantesNC({grupos,abrirAuditoria,enviar}){
  if(!grupos.length)return <p className="nc-vazio">Nenhum vigilante encontrado para os filtros selecionados.</p>;
  return <div className="nc-vigilantes">{grupos.map(grupo=>{
    const auditorias=grupo.registros.map(r=>r.auditoria);
    const ultima=auditorias[0];
    const contratos=new Set(auditorias.map(chaveDoCr));
    const itens=auditorias.flatMap(a=>a.itens);
    const abertas=itens.filter(pendente).length;
    const tratadas=itens.filter(nc=>nc.estado==='Tratada').length;
    return <details key={grupo.chave} className="nc-vigilante" open={grupos.length===1||undefined}>
      <summary>
        <span className="nc-vigilante-icone"><FiUser aria-hidden="true"/></span>
        <span className="nc-vigilante-nome">
          <strong>{grupo.nome||'Vigilante não identificado'}</strong>
          <small>{ultima.contrato||'CR sem descrição'}{contratos.size>1&&' · +'+(contratos.size-1)+' CR(s)'}</small>
          {grupo.distinguir&&grupo.re&&<small>RE {grupo.re}</small>}
        </span>
        <span className="nc-vigilante-dados">
          <span>{plural(auditorias.length,'auditoria','auditorias')}</span>
          <span className={abertas?'nc-status-pendente':'nc-status-conforme'}>{plural(abertas,'NC pendente','NCs pendentes')}</span>
          <span>{plural(tratadas,'tratada','tratadas')}</span>
        </span>
        <FiChevronDown className="nc-vigilante-chevron" aria-hidden="true"/>
      </summary>
      <div className="nc-vigilante-auditorias">{auditorias.map(auditoria=>{
        const quantidade=auditoria.itens.filter(pendente).length;
        const concluida=auditoria.itens.some(nc=>nc.estado==='Tratada');
        const status=auditoria.origem.fora_origem?'Arquivada':quantidade?plural(quantidade,'NC pendente','NCs pendentes'):
          concluida?'Tratativas concluídas':auditoria.itens.length||auditoria.origem.tarefas_nc?.length?'Histórico de NCs':'Conforme';
        return <article key={auditoria.auditoria}>
          <div>
            <strong>Auditoria PF #{auditoria.numero}</strong>
            <small><FiCalendar aria-hidden="true"/> {dia(auditoria.origem.execucao)} <FiMapPin aria-hidden="true"/> {auditoria.contrato}</small>
          </div>
          <span className={quantidade?'nc-status-pendente':'nc-status-conforme'}>{status}</span>
          <div className="nc-row-actions">
            <button className="button" onClick={()=>abrirAuditoria(auditoria)}>Ver auditoria</button>
            {enviar&&quantidade>0&&<button className="button primary" onClick={()=>enviar(auditoria)}>Enviar link</button>}
          </div>
        </article>;
      })}</div>
    </details>;
  })}</div>;
}
