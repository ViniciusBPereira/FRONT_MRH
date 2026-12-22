import { useEffect, useRef, useState } from 'react';
import { api, messageOf } from '../../services/api';
import { useAuth } from '../Auth';
import { anexarPlanilha, baixarExcel } from './planilhas';

const base = '/regulatorio/igesp';
const formato = '.csv,.xlsx,.xlsm';
const tipos = { portal_sem_gesp: 'Incluir no GESP', gesp_sem_portal: 'Excluir ou verificar no GESP', situacao: 'Atualizar situação' };
const listas = { suspensao: 'Suspensão', fora_gesp: 'Fora GESP', manter_gesp: 'Manter GESP' };
const metricas = { portal: 'Vigilantes no Portal', gesp: 'Pessoas no GESP', portal_sem_gesp: 'Portal sem GESP', gesp_sem_portal: 'GESP sem Portal', situacao: 'Situação divergente' };
const status = ['Pendente', 'Em análise', 'Aguardando aprovação', 'Resolvido', 'Não se aplica'];
const dataHora = valor => valor ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(valor)) : '—';

function useConsulta(caminho, revisao) {
  const [resultado, setResultado] = useState(null);
  useEffect(() => {
    if (!caminho) return;
    const control = new AbortController();
    api.get(base + caminho, { signal: control.signal })
      .then(({ data }) => setResultado({ caminho, revisao, data }))
      .catch(error => {
        if (!control.signal.aborted) setResultado({ caminho, revisao, erro: messageOf(error) });
      });
    return () => control.abort();
  }, [caminho, revisao]);
  return resultado?.caminho === caminho && resultado.revisao === revisao ? resultado : {};
}

function Resultado({ consulta, children }) {
  if (consulta.erro) return <p className="notice error" role="alert">{consulta.erro}</p>;
  if (!consulta.data) return <p className="notice" role="status">Carregando…</p>;
  return children(consulta.data);
}

function Tabela({ colunas, children, vazio, rotulo }) {
  if (vazio) return <p className="notice">{vazio}</p>;
  return <div className="igesp-scroll"><table aria-label={rotulo}>
    <thead><tr>{colunas.map(coluna => <th key={coluna} scope="col">{coluna}</th>)}</tr></thead>
    <tbody>{children}</tbody>
  </table></div>;
}

function Termo({ termo, aceitar, ocupado }) {
  return <section className="panel igesp-stack">
    <h2>Termo de responsabilidade</h2>
    <div className="igesp-termo" tabIndex={0} aria-label="Texto do termo">{termo.texto}</div>
    <form className="igesp-stack igesp-termo-form" onSubmit={event => {
      event.preventDefault();
      const campos = new FormData(event.currentTarget);
      aceitar({ versao: termo.versao, hash: termo.hash, assinatura: campos.get('assinatura') });
    }}>
      <label>Assinatura com o nome completo da conta<input name="assinatura" maxLength={120} required /></label>
      <div className="igesp-actions"><button className="button primary" disabled={ocupado}>Aceitar e acessar GESP</button></div>
    </form>
  </section>;
}

function Importar({ executar, abrir, ocupado }) {
  const [progresso, setProgresso] = useState('');
  async function enviar(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    executar(async () => {
      setProgresso('Preparando os arquivos…');
      try {
        for (const campo of ['portal', 'gesp', 'demitidos']) {
          const arquivo = form.get(campo);
          form.delete(campo);
          if (arquivo?.size) await anexarPlanilha(form, campo, arquivo);
        }
        setProgresso('Enviando os arquivos…');
        const { data } = await api.post(base + '/conferencias', form, {
          timeout: 480000,
          onUploadProgress: ({ progress }) => {
            if (progress >= 1) setProgresso('Arquivos enviados. Cruzando os dados no servidor…');
            else if (progress != null) setProgresso('Enviando os arquivos · ' + Math.round(progress * 100) + '%');
          },
        });
        abrir(data.id);
        return 'Conferência processada e salva. Para avisar a equipe, use “Enviar visão geral pelo Outlook” na Visão geral ou em Notificações.';
      } finally {
        setProgresso('');
      }
    });
  }

  return <form className="panel igesp-stack" onSubmit={enviar}>
    <div><h2>Nova conferência</h2><p>Cruze os arquivos do Portal GPS e do GESP pelo CPF.</p></div>
    <div className="igesp-grid">
      <label>Portal GPS · CNVReciclagem<input type="file" name="portal" accept={formato} required /></label>
      <label>GESP · Exportação de Pessoas<input type="file" name="gesp" accept={formato} required /></label>
      <label>Efetivos ou relatório de demitidos · Opcional<input type="file" name="demitidos" accept={formato} /></label>
    </div>
    <details>
      <summary>Filtros do Portal GPS</summary>
      <div className="igesp-grid">
        <label>Empresas<input name="empresas" defaultValue="54" /></label>
        <label>Filiais<input name="filiais" defaultValue="2V, Z0" /></label>
        <label>Cargo contém<input name="cargo" defaultValue="VIGIL" /></label>
        <label>Recém-admitido · dias<input name="dias" type="number" min="1" max="365" defaultValue="30" required /></label>
      </div>
    </details>
    <small>Use CSV, XLSX ou XLSM. O relatório de Efetivos em Excel aceita até 110 MB e é usado para consultar datas de demissão. As listas de exceção salvas são aplicadas na comparação.</small>
    {progresso && <p role="status">{progresso}</p>}
    <div className="igesp-actions"><button className="button primary" disabled={ocupado}>{ocupado ? 'Processando…' : 'Processar conferência'}</button></div>
  </form>;
}

function Painel({ conferencia, abrir, revisao, ocupado }) {
  const indicadores = useConsulta(conferencia ? '/conferencias/' + conferencia.id + '/indicadores' : null, revisao);
  if (!conferencia) return <section className="panel igesp-stack">
    <h2>Primeira conferência</h2><p>Envie os relatórios do Portal GPS e do GESP para acompanhar divergências.</p>
    <div><button className="button primary" onClick={() => abrir('nova')}>Nova conferência</button></div>
  </section>;

  return <>
    <section className="panel igesp-actions igesp-end">
      <div><h2>Última conferência</h2><small>{dataHora(conferencia.criada_em)} · {conferencia.usuario}</small></div>
      <button className="button" onClick={() => abrir('casos', conferencia.id)}>Ver pendências</button>
    </section>
    <section className="panel igesp-stack">
      <div><h2>Avisar a equipe</h2>
        <small>Envie a visão geral desta conferência à equipe com acesso ao GESP.</small></div>
      <EnviarOutlook key={conferencia.id} conferenciaId={conferencia.id} ocupado={ocupado} />
    </section>
    <div className="igesp-grid">
      {Object.entries(metricas).map(([chave, rotulo]) => <section key={chave} className="panel">
        <div>{rotulo}</div><p className="igesp-metric">{Number(conferencia.resumo[chave] || 0).toLocaleString('pt-BR')}</p>
      </section>)}
    </div>
    <section className="panel igesp-stack">
      <h2>Situação das pendências</h2>
      <Resultado consulta={indicadores}>{dados => {
        const total = status.reduce((soma, s) => soma + (dados[s] || 0), 0);
        return total ? status.map(s => <div key={s} className="igesp-barra">
          <span>{s}</span><progress aria-label={s} value={dados[s] || 0} max={total} /><strong>{dados[s] || 0}</strong>
        </div>) : <p className="notice">Nenhuma pendência nesta conferência.</p>;
      }}</Resultado>
    </section>
  </>;
}

function Historico({ conferencias, abrir, executar, ocupado, gerenciar }) {
  return <section className="panel igesp-stack">
    <h2>Histórico de conferências</h2>
    <Tabela rotulo="Histórico de conferências" colunas={['Data', 'Arquivos', 'Responsável', 'Pendências na importação', 'Ações']}
      vazio={!conferencias.length && 'Nenhuma conferência salva.'}>
      {conferencias.map(item => <tr key={item.id}>
        <td>{dataHora(item.criada_em)}</td>
        <td>{item.arquivos.portal}<small>{item.arquivos.gesp}</small></td>
        <td>{item.usuario}</td>
        <td>{Object.keys(tipos).reduce((total, tipo) => total + (item.resumo[tipo] || 0), 0)}</td>
        <td><div className="igesp-actions">
          <button className="button" onClick={() => abrir('casos', item.id)}>Pendências</button>
          <button className="button" disabled={ocupado} onClick={() => executar(async () => {
            const { data } = await api.get(base + '/conferencias/' + item.id + '/export', { timeout: 120000 });
            await baixarExcel(data, 'GESP-' + item.criada_em.slice(0, 10) + '.xlsx');
          })}>Baixar Excel</button>
          {gerenciar && <button className="button" disabled={ocupado} onClick={() => {
            if (window.confirm('Arquivar esta conferência?')) executar(async () => {
              await api.delete(base + '/conferencias/' + item.id);
              return 'Conferência arquivada.';
            });
          }}>Arquivar</button>}
        </div></td>
      </tr>)}
    </Tabela>
  </section>;
}

function LinhaCaso({ item, children }) {
  return <tr>
    <td><strong>{item.nome || 'Sem nome no arquivo'}</strong><small>{item.cpf}</small></td>
    <td>{tipos[item.tipo]}<small>{item.classificacao}</small></td>
    <td><span className="igesp-pill" data-status={item.status}>{item.status}</span>
      {item.proposto && <small>Solicitado: {item.proposto}</small>}</td>
    <td>{item.observacao || '—'}
      {item.validador && <small>Validação: {item.validador}</small>}
      {item.aprovador && <small>Aprovação: {item.aprovador}</small>}
      {item.motivo_recusa && <small>Recusa: {item.motivo_recusa}</small>}</td>
    <td>{children}</td>
  </tr>;
}

const colunasCaso = ['Colaborador', 'Pendência', 'Situação', 'Acompanhamento', 'Ações'];

function Casos({ conferencias, selecionada, escolher, revisao, editar }) {
  const [busca, setBusca] = useState(''), [tipo, setTipo] = useState(''), [situacao, setSituacao] = useState('');
  const [pagina, setPagina] = useState(1);
  const id = conferencias.find(c => c.id === selecionada)?.id || conferencias[0]?.id;
  const params = new URLSearchParams({ busca, tipo, status: situacao, pagina });
  const consulta = useConsulta(id ? '/conferencias/' + id + '/casos?' + params : null, revisao);
  if (!id) return <p className="notice">Crie uma conferência para acompanhar as pendências.</p>;

  return <section className="panel igesp-stack">
    <h2>Pendências por colaborador</h2>
    <div className="igesp-grid">
      <label>Conferência<select value={id} onChange={e => { escolher(e.target.value); setPagina(1); }}>
        {conferencias.map(c => <option key={c.id} value={c.id}>{dataHora(c.criada_em)} · {c.usuario}</option>)}
      </select></label>
      <label>Buscar por nome ou CPF<input value={busca} onChange={e => { setBusca(e.target.value); setPagina(1); }} /></label>
      <label>Tipo<select value={tipo} onChange={e => { setTipo(e.target.value); setPagina(1); }}>
        <option value="">Todos</option>{Object.entries(tipos).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label>Situação<select value={situacao} onChange={e => { setSituacao(e.target.value); setPagina(1); }}>
        <option value="">Todas</option>{status.map(s => <option key={s}>{s}</option>)}
      </select></label>
    </div>
    <Resultado consulta={consulta}>{({ casos, total }) => <>
      <Tabela rotulo="Pendências" colunas={colunasCaso} vazio={!casos.length && 'Nenhuma pendência encontrada.'}>
        {casos.map(item => <LinhaCaso item={item} key={item.tipo + item.cpf}>
          <button className="button" onClick={() => editar(item, 'editar')}>Tratar</button>
        </LinhaCaso>)}
      </Tabela>
      {(total > 50 || pagina > 1) && <div className="igesp-actions">
        <button className="button" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
        <span>Página {pagina} · {total} registro(s)</span>
        <button className="button" disabled={pagina * 50 >= total} onClick={() => setPagina(pagina + 1)}>Próxima</button>
      </div>}
    </>}</Resultado>
  </section>;
}

function Excecoes({ revisao, executar, ocupado, gerenciar }) {
  const [lista, setLista] = useState('suspensao');
  const [busca, setBusca] = useState('');
  const [marcados, setMarcados] = useState([]);
  const consulta = useConsulta('/excecoes/' + lista, revisao);
  useEffect(() => setMarcados([]), [lista, revisao]);

  function removerMarcados(itens) {
    const cpfs = itens.map(item => item.cpf).filter(cpf => marcados.includes(cpf));
    const tudo = cpfs.length === (consulta.data || []).length;
    const pergunta = tudo ? `Apagar TODOS os ${cpfs.length} CPF(s) desta lista? Esta ação não pode ser desfeita.`
      : `Remover ${cpfs.length} CPF(s) selecionado(s) desta lista?`;
    if (!cpfs.length || !window.confirm(pergunta)) return;
    executar(async () => {
      const { data } = await api.post(base + '/excecoes/' + lista + '/remover', { cpfs });
      return `${data.quantidade} CPF(s) removido(s) da lista.`;
    });
  }
  function salvar(event, lote) {
    event.preventDefault();
    const elemento = event.currentTarget;
    const form = new FormData(elemento);
    executar(async () => {
      if (lote) {
        const arquivo = form.get('lista');
        form.delete('lista');
        await anexarPlanilha(form, 'lista', arquivo);
      }
      const { data } = await api.post(base + '/excecoes/' + lista, lote ? form : Object.fromEntries(form));
      elemento.reset();
      return `${data.quantidade} registro(s) salvo(s).`;
    });
  }

  return <section className="panel igesp-stack">
    <h2>Listas de exceção</h2>
    <div className="igesp-grid">
      <label>Lista<select value={lista} onChange={e => setLista(e.target.value)}>
        {Object.entries(listas).map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
      </select></label>
      <label>Buscar por nome ou CPF<input value={busca} onChange={e => setBusca(e.target.value)} /></label>
    </div>
    {gerenciar && <>
      <details><summary>Cadastrar CPF</summary>
        <form className="igesp-stack" onSubmit={event => salvar(event, false)}>
          <div className="igesp-grid">
            <label>CPF<input name="cpf" maxLength={20} required /></label>
            <label>Nome<input name="nome" maxLength={250} /></label>
            <label>Observação<input name="observacao" maxLength={1500} /></label>
          </div>
          <div><button className="button primary" disabled={ocupado}>Salvar CPF</button></div>
        </form>
      </details>
      <details><summary>Importar lista de CPFs</summary>
        <form className="igesp-stack" onSubmit={event => salvar(event, true)}>
          <label>Planilha de CPFs<input type="file" name="lista" accept={formato} required /></label>
          <div><button className="button primary" disabled={ocupado}>Importar lista</button></div>
        </form>
      </details>
    </>}
    <Resultado consulta={consulta}>{dados => {
      const filtro = busca.trim().toLowerCase();
      const itens = dados.filter(item => [item.cpf, item.cpf.replace(/\D/g, ''), item.nome].some(v => v.toLowerCase().includes(filtro)));
      const marcadosVisiveis = itens.filter(item => marcados.includes(item.cpf)).length;
      const todosMarcados = itens.length > 0 && marcadosVisiveis === itens.length;
      const marcar = (cpf, sim) => setMarcados(atual => sim ? [...new Set([...atual, cpf])] : atual.filter(c => c !== cpf));
      return <>
        {gerenciar && itens.length > 0 && <div className="igesp-actions">
          <label className="igesp-todos"><input type="checkbox" checked={todosMarcados} disabled={ocupado}
            onChange={event => setMarcados(event.target.checked ? itens.map(item => item.cpf) : [])} />
            {filtro ? ` Selecionar todos os ${itens.length} encontrados` : ` Selecionar todos (${itens.length})`}</label>
          {marcadosVisiveis > 0 && <>
            <button className="button" disabled={ocupado} onClick={() => removerMarcados(itens)}>
              {todosMarcados && !filtro ? `Apagar tudo (${marcadosVisiveis})` : `Remover selecionados (${marcadosVisiveis})`}</button>
            <button className="button" onClick={() => setMarcados([])}>Limpar seleção</button>
          </>}
        </div>}
        <Tabela rotulo="Lista de exceções" colunas={[...(gerenciar ? ['Selecionar'] : []), 'CPF', 'Nome', 'Observação', ...(gerenciar ? ['Ações'] : [])]}
        vazio={!itens.length && 'Nenhum CPF encontrado.'}>
        {itens.map(item => <tr key={item.cpf}>
          {gerenciar && <td><label className="igesp-check"><input type="checkbox" checked={marcados.includes(item.cpf)} disabled={ocupado}
            aria-label={'Selecionar ' + (item.nome || item.cpf)} onChange={event => marcar(item.cpf, event.target.checked)} /></label></td>}
          <td>{item.cpf}</td><td>{item.nome || '—'}</td><td>{item.observacao || '—'}</td>
          {gerenciar && <td><button className="button" disabled={ocupado} onClick={() => {
            if (window.confirm('Remover este CPF da lista?')) executar(async () => {
              await api.delete(base + '/excecoes/' + lista + '/' + encodeURIComponent(item.cpf));
              return 'CPF removido da lista.';
            });
          }}>Remover</button></td>}
        </tr>)}
      </Tabela></>;
    }}</Resultado>
  </section>;
}

function Aprovacoes({ revisao, usuarioId, editar, executar, ocupado }) {
  const consulta = useConsulta('/aprovacoes', revisao);
  const [selecionados, selecionar] = useState([]);
  const [motivo, setMotivo] = useState('');
  const chave = item => item.tipo + ':' + item.cpf;

  function decidir(aprovar) {
    const casos = (consulta.data || []).filter(item => selecionados.includes(chave(item)) && item.validador_id !== usuarioId);
    executar(async () => {
      if (!aprovar && !motivo.trim()) throw new Error('Informe o motivo da recusa.');
      const { data } = await api.post(base + '/aprovacoes/lote', {
        aprovar, motivo, casos: casos.map(({ tipo, cpf, revisao }) => ({ tipo, cpf, revisao })),
      });
      selecionar([]);
      setMotivo('');
      return data.quantidade + ' pedido(s) revisado(s).';
    });
  }

  return <section className="panel igesp-stack">
    <h2>Fila de aprovação</h2>
    {selecionados.length > 0 && <div className="igesp-stack">
      <label>Motivo para recusar o lote<input value={motivo} onChange={event => setMotivo(event.target.value)} maxLength={1500} /></label>
      <div className="igesp-actions">
        <span>{selecionados.length} selecionado(s)</span>
        <button className="button primary" disabled={ocupado} onClick={() => decidir(true)}>Aprovar selecionados</button>
        <button className="button" disabled={ocupado} onClick={() => decidir(false)}>Recusar selecionados</button>
        <button className="button" onClick={() => selecionar([])}>Limpar seleção</button>
      </div>
    </div>}
    <Resultado consulta={consulta}>{itens => <Tabela rotulo="Fila de aprovação" colunas={colunasCaso} vazio={!itens.length && 'Nenhum pedido aguardando aprovação.'}>
      {itens.map(item => <LinhaCaso item={item} key={chave(item)}>
        {item.validador_id === usuarioId ? <small>Requer outro aprovador</small>
          : <div className="igesp-actions">
            <label className="igesp-check">
              <input type="checkbox" checked={selecionados.includes(chave(item))} aria-label={'Selecionar ' + (item.nome || item.cpf)}
                disabled={ocupado || (selecionados.length >= 100 && !selecionados.includes(chave(item)))}
                onChange={event => selecionar(event.target.checked ? [...selecionados, chave(item)] : selecionados.filter(id => id !== chave(item)))} />
            </label>
            <button className="button" onClick={() => editar(item, 'decidir')}>Revisar</button>
          </div>}
      </LinhaCaso>)}
    </Tabela>}</Resultado>
  </section>;
}

const modosEnvio = {
  arquivo: 'Teste local: os e-mails automáticos são salvos como arquivos .eml em API_MRH/.local/emails-igesp. Nada sai para a internet.',
  smtp: 'Envio automático ligado: os e-mails saem pelo servidor SMTP configurado para o GESP.',
  'outlook-web': 'Envio automático ligado: os e-mails saem pelo Outlook Web da conta do GESP, um por destinatário.',
  desligado: 'O envio automático pelo servidor está desligado. Use o botão “Enviar visão geral pelo Outlook” para avisar a equipe.',
};

// Cópia com formatação: preferimos a Clipboard API (aceita a mensagem ainda carregando, dentro do clique);
// sem ela, copia pela seleção de um elemento temporário.
function copiarComSelecao(html) {
  const area = document.createElement('div');
  area.contentEditable = 'true';
  area.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0;';
  area.innerHTML = html;
  document.body.appendChild(area);
  const intervalo = document.createRange();
  intervalo.selectNodeContents(area);
  const selecao = window.getSelection();
  selecao.removeAllRanges();
  selecao.addRange(intervalo);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  selecao.removeAllRanges();
  area.remove();
  return ok;
}

// Copia de forma síncrona, dentro do clique e antes de abrir o Outlook (a página ainda tem o foco).
function copiarMensagem(dados) {
  if (copiarComSelecao(dados.html)) return true;
  try {
    navigator.clipboard?.write?.([new ClipboardItem({
      'text/html': new Blob([dados.html], { type: 'text/html' }),
      'text/plain': new Blob([dados.texto], { type: 'text/plain' }),
    })]);
    return true;
  } catch { return false; }
}

const enderecoOutlook = ({ destinatarios, assunto }) => 'https://outlook.office.com/mail/0/deeplink/compose?to='
  + encodeURIComponent(destinatarios.join(';')) + '&subject=' + encodeURIComponent(assunto);

// Arquivo .eml de rascunho (X-Unsent): o Outlook instalado abre já com destinatários, assunto e o visual completo.
function base64Utf8(texto) {
  const bytes = new TextEncoder().encode(texto);
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binario);
}
const quebrar76 = texto => texto.match(/.{1,76}/g)?.join('\r\n') ?? '';
function assuntoMime(assunto) {
  const pedacos = Array.from(assunto).reduce((lista, c, i) => { if (i % 20 === 0) lista.push(''); lista[lista.length - 1] += c; return lista; }, []);
  return pedacos.map(p => '=?UTF-8?B?' + base64Utf8(p) + '?=').join('\r\n ');
}
function baixarEml({ destinatarios, assunto, texto, html }) {
  const fronteira = 'igesp-' + Math.random().toString(36).slice(2);
  const eml = [
    'To: ' + destinatarios.join(', '),
    'Subject: ' + assuntoMime(assunto),
    'X-Unsent: 1',
    'MIME-Version: 1.0',
    'Content-Type: multipart/alternative; boundary="' + fronteira + '"',
    '',
    '--' + fronteira,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    quebrar76(base64Utf8(texto)),
    '--' + fronteira,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    quebrar76(base64Utf8(html)),
    '--' + fronteira + '--',
    '',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([eml], { type: 'message/rfc822' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'GESP-visao-geral-' + new Date().toISOString().slice(0, 10) + '.eml';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

// 1º clique monta a visão geral; 2º clique copia e abre o Outlook Web do próprio usuário,
// com os destinatários em Para e o assunto (o Outlook ignora Cco no link) preenchidos. A pessoa cola (Ctrl+V) e clica em Enviar.
// (Abrir uma aba antes de ter a mensagem tirava o foco da página e travava a cópia.)
// Estado próprio (sem o executar da página) para o painel não sumir quando a lista de conferências recarrega.
function EnviarOutlook({ conferenciaId, ocupado }) {
  const [pronta, setPronta] = useState(null);
  const [preparando, setPreparando] = useState(false);
  const [falha, setFalha] = useState('');
  const {can}=useAuth();
  const config=useConsulta('/destinatarios',conferenciaId);
  const [resultado,setResultado]=useState('');
  if (!conferenciaId||!config.data) return null;
  if(config.data.central){
    if(!can('regulatorio','gesp_gerenciar'))return <p>Solicite o envio ao gestor do GESP.</p>;
    async function enviarCentral(){
      if(!window.confirm('Enviar pelo Outlook da plataforma para '+config.data.destinatarios.length+' destinatário(s) do GESP?'))return;
      setPreparando(true);setResultado('');
      try{
        const {data}=await api.post(base+'/conferencias/'+conferenciaId+'/notificar',{pedido:crypto.randomUUID()},{timeout:300000});
        setResultado(data.resultado.filter(r=>r.ok).length+' de '+data.resultado.length+' confirmado(s). Consulte o histórico antes de reenviar.');
      }catch(e){setResultado(messageOf(e)+' Confira o histórico antes de reenviar.');}
      finally{setPreparando(false);}
    }
    return <div><button className="button primary" disabled={ocupado||preparando} onClick={enviarCentral}>{preparando?'Enviando…':'Enviar pelo Outlook da plataforma'}</button>
      {resultado&&<p role="status">{resultado}</p>}</div>;
  }

  async function preparar() {
    setFalha('');
    setPreparando(true);
    try {
      const { data } = await api.post(base + '/conferencias/' + conferenciaId + '/mensagem', {});
      setPronta({ ...data, copiado: null });
    } catch (e) {
      setFalha(messageOf(e));
    } finally {
      setPreparando(false);
    }
  }

  function copiarEAbrir() {
    const copiado = copiarMensagem(pronta);
    setPronta({ ...pronta, copiado });
    window.open(enderecoOutlook(pronta), '_blank', 'noopener');
  }

  function copiarDeNovo() {
    setPronta({ ...pronta, copiado: copiarMensagem(pronta) });
  }

  return <div className="igesp-stack">
    <div className="igesp-actions">
      <button className="button primary" disabled={ocupado || preparando} onClick={preparar}>
        {preparando ? 'Preparando…' : 'Enviar visão geral pelo Outlook'}</button>
    </div>
    {falha && <p className="notice error" role="alert">{falha}</p>}
    {pronta && <div className="notice igesp-aviso igesp-stack" role="status">
      <strong>{pronta.copiado === false ? 'Não foi possível copiar automaticamente.'
        : pronta.copiado ? 'Visão geral copiada e Outlook aberto.' : 'Visão geral pronta para ' + pronta.destinatarios.length + ' destinatário(s).'}</strong>
      <ol className="igesp-passos">
        <li><strong>Outlook instalado no computador:</strong> clique em <strong>Baixar e-mail pronto</strong>, abra o arquivo baixado
          e clique em <strong>Enviar</strong> (já vem com destinatários, assunto e visual). Pronto, os passos abaixo não são necessários.</li>
        <li><strong>Outlook no navegador:</strong> clique em <strong>Copiar e abrir o Outlook</strong>.</li>
        <li>Na aba do Outlook, confira os {pronta.destinatarios.length} destinatário(s) em <strong>Para</strong> e o assunto.
          Se for o primeiro acesso, entre com a sua conta e marque <strong>Continuar conectado</strong>.</li>
        <li>Clique no corpo do e-mail e cole com <strong>Ctrl+V</strong>.</li>
        <li>Clique em <strong>Enviar</strong>.</li>
      </ol>
      <div className="igesp-actions">
        <button className="button primary" onClick={() => baixarEml(pronta)}>Baixar e-mail pronto</button>
        <button className="button primary" onClick={copiarEAbrir}>Copiar e abrir o Outlook</button>
        <button className="button" onClick={copiarDeNovo}>Só copiar a visão geral</button>
        <button className="button" onClick={() => setPronta(null)}>Fechar</button>
      </div>
      <details><summary>Prévia do e-mail</summary>
        <iframe className="igesp-previa" title="Prévia do e-mail" sandbox="" srcDoc={pronta.html} />
      </details>
    </div>}
  </div>;
}

function Notificacoes({ conferencias, revisao, executar, ocupado, gerenciar }) {
  const [selecionada, setSelecionada] = useState('');
  const id = conferencias.find(c => c.id === selecionada)?.id || conferencias[0]?.id;
  const destinatarios = useConsulta('/destinatarios', revisao);
  const envios = useConsulta(id ? '/conferencias/' + id + '/envios' : null, revisao);

  function enviar() {
    if (!window.confirm('Reenviar por e-mail a visão geral desta conferência a todos com acesso ao GESP?')) return;
    executar(async () => {
      const { data } = await api.post(base + '/conferencias/' + id + '/notificar', { pedido: crypto.randomUUID() }, { timeout: 180000 });
      const concluidos = data.resultado.filter(item => item.ok).length;
      return `${concluidos} de ${data.resultado.length} e-mail(s) concluído(s). Confira o detalhe no histórico de envios.`;
    });
  }

  return <>
    <section className="panel igesp-stack">
      <div><h2>Quem recebe os e-mails</h2>
        <p>A visão geral e as pendências abertas vão para todos os usuários ativos com acesso ao GESP, com o CPF mascarado. Para incluir ou retirar alguém, ajuste o acesso ao GESP em Administração.</p></div>
      <Resultado consulta={destinatarios}>{({ modo, teste, destinatarios: itens }) => <>
        <p className={'notice' + (modo !== 'arquivo' && !teste ? '' : ' igesp-aviso')}>{destinatarios.data?.central?(modo==='desligado'?'Outlook compartilhado. Envio somente pelo botão da plataforma.':'Envio automático pelo Outlook compartilhado.'):modosEnvio[modo]}</p>
        {teste && <p className="notice igesp-aviso">Trava de teste local ativa: todos os e-mails vão somente para o endereço abaixo.</p>}
        <Tabela rotulo="Destinatários" colunas={['Nome', 'E-mail']}
          vazio={!itens.length && 'Nenhum usuário ativo com acesso ao GESP. Os administradores não recebem, a menos que tenham o acesso marcado na própria conta.'}>
          {itens.map(item => <tr key={item.email}><td>{item.nome}</td><td>{item.email}</td></tr>)}
        </Tabela>
      </>}</Resultado>
    </section>
    <section className="panel igesp-stack">
      <h2>Envios por conferência</h2>
      {!id ? <p className="notice">Nenhuma conferência processada ainda.</p> : <>
        <div className="igesp-grid">
          <label>Conferência<select value={id} onChange={e => setSelecionada(e.target.value)}>
            {conferencias.map(c => <option key={c.id} value={c.id}>{dataHora(c.criada_em)} · {c.usuario}</option>)}
          </select></label>
        </div>
        <EnviarOutlook key={id} conferenciaId={id} ocupado={ocupado} />
        <div className="igesp-actions">
          <button className="button" disabled={ocupado} onClick={() => executar(async () => {})}>Atualizar</button>
          {gerenciar && !destinatarios.data?.central && destinatarios.data?.modo !== 'desligado' &&
            <button className="button" disabled={ocupado} onClick={enviar}>Reenviar pelo envio automático</button>}
        </div>
        <Resultado consulta={envios}>{itens => <Tabela rotulo="Histórico de envios" colunas={['Data', 'Feito por', 'Resultado']}
          vazio={!itens.length && 'Nenhum envio registrado para esta conferência.'}>
          {itens.map(item => <tr key={item.id}>
            <td>{dataHora(item.criado_em)}</td><td>{item.usuario}</td>
            <td>{item.modo === 'manual'
              ? <><strong>Preparado no Outlook</strong> para {item.resultado.length} destinatário(s)<small>{item.resultado[0]?.detalhe}</small></>
              : item.resultado.length ? item.resultado.map(r => <small key={r.email}>{r.ok ? '✔' : '✖'} {r.email} · {r.detalhe}</small>) : 'Envio em andamento. Atualize em instantes.'}</td>
          </tr>)}
        </Tabela>}</Resultado>
      </>}
    </section>
  </>;
}

const acoesAuditoria = {
  conferencia_criada: 'Conferência criada', conferencia_exportada: 'Excel exportado', conferencia_arquivada: 'Conferência arquivada',
  termo_aceito: 'Termo aceito', validacao: 'Validação', reabertura: 'Reabertura', recusa: 'Recusa', aprovacao: 'Aprovação',
  excecao_salva: 'Exceção salva', excecao_removida: 'Exceção removida', excecoes_removidas: 'Exceções removidas em lote',
  notificacao_enviada: 'Visão geral enviada por e-mail', notificacao_preparada: 'Visão geral preparada no Outlook',
};

function Auditoria({ revisao }) {
  const [busca, setBusca] = useState('');
  const consulta = useConsulta('/auditoria?busca=' + encodeURIComponent(busca), revisao);
  return <section className="panel igesp-stack">
    <h2>Auditoria</h2>
    <label>Buscar por responsável, ação ou CPF<input value={busca} onChange={e => setBusca(e.target.value)} /></label>
    <Resultado consulta={consulta}>{registros => <Tabela rotulo="Auditoria" colunas={['Data', 'Responsável', 'Ação', 'Registro', 'Mudança']}
      vazio={!registros.length && 'Nenhuma atividade encontrada.'}>
      {registros.map(item => <tr key={item.id}>
        <td>{dataHora(item.registrado_em)}</td><td>{item.usuario}</td><td>{acoesAuditoria[item.acao] || item.acao}</td>
        <td>{item.alvo}</td><td>{[item.antes, item.depois].filter(Boolean).join(' → ') || '—'}{item.motivo && <small>{item.motivo}</small>}</td>
      </tr>)}
    </Tabela>}</Resultado>
  </section>;
}

function CasoDialog({ item, modo, fechar, executar, ocupado, erro }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.showModal(); }, []);
  const decisao = modo === 'decidir';
  async function onSubmit(event) {
    event.preventDefault();
    const campos = new FormData(event.currentTarget);
    const aprovar = event.nativeEvent.submitter?.value === 'aprovar';
    executar(async () => {
      const caminho = base + '/casos/' + item.tipo + '/' + encodeURIComponent(item.cpf);
      if (decisao) {
        if (!aprovar && !String(campos.get('motivo') || '').trim()) throw new Error('Informe o motivo da recusa.');
        await api.patch(caminho + '/decisao', { aprovar, motivo: campos.get('motivo'), revisao: item.revisao });
      } else {
        await api.patch(caminho, { status: campos.get('status'), observacao: campos.get('observacao'), revisao: item.revisao });
      }
      fechar();
      return 'Acompanhamento atualizado.';
    });
  }

  return <dialog ref={ref} onCancel={fechar} aria-labelledby="igesp-dialog-titulo">
    <form className="igesp-stack" onSubmit={onSubmit}>
      <div>
        <h2 id="igesp-dialog-titulo">{decisao ? 'Revisar pedido' : 'Tratar pendência'}</h2>
        <strong>{item.nome || item.cpf}</strong>
        <small>{tipos[item.tipo]} · {item.cpf}</small>
      </div>
      {decisao ? <>
        <p>Pedido de {item.validador || 'validação'}: <strong>{item.proposto}</strong></p>
        {item.observacao && <p>{item.observacao}</p>}
        <label>Motivo da recusa<textarea name="motivo" maxLength={1500} /></label>
      </> : <>
        <label>Situação<select name="status" defaultValue={item.status === 'Aguardando aprovação' ? 'Em análise' : item.status}>
          <option>Pendente</option><option>Em análise</option>
          <option value="Resolvido">Solicitar aprovação como resolvido</option>
          <option value="Não se aplica">Solicitar aprovação como não se aplica</option>
        </select></label>
        <label>Observação<textarea name="observacao" maxLength={1500} defaultValue={item.observacao} /></label>
      </>}
      {erro && <p className="notice error" role="alert">{erro}</p>}
      <div className="igesp-actions">
        {decisao ? <>
          <button className="button primary" value="aprovar" disabled={ocupado}>Aprovar</button>
          <button className="button" value="recusar" disabled={ocupado}>Recusar</button>
        </> : <button className="button primary" disabled={ocupado}>Salvar tratativa</button>}
        <button className="button" type="button" onClick={fechar}>Fechar</button>
      </div>
    </form>
  </dialog>;
}

export default function IGESP() {
  const { user, can } = useAuth();
  const aprovar = can('regulatorio', 'gesp_aprovar');
  const gerenciar = can('regulatorio', 'gesp_gerenciar');
  const [tela, setTela] = useState('painel');
  const [selecionada, setSelecionada] = useState(null);
  const [dialogo, setDialogo] = useState(null);
  const [revisao, setRevisao] = useState(0), [revisaoTermo, setRevisaoTermo] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(''), [aviso, setAviso] = useState('');
  const termo = useConsulta('/termo', revisaoTermo);
  const conferencias = useConsulta(termo.data?.aceito ? '/conferencias' : null, revisao);
  const secoes = [['painel', 'Visão geral'], ['nova', 'Nova conferência'], ['casos', 'Pendências'],
    ['historico', 'Histórico'], ['excecoes', 'Listas de exceção'], ['notificacoes', 'Notificações'],
    ...(aprovar ? [['aprovacoes', 'Aprovações'], ['auditoria', 'Auditoria']] : [])];

  async function executar(acao) {
    setErro('');
    setAviso('');
    setOcupado(true);
    try {
      const mensagem = await acao();
      if (mensagem) setAviso(mensagem);
      setRevisao(n => n + 1);
    } catch (e) {
      setErro(e.response ? messageOf(e) : e.message || messageOf(e));
    } finally {
      setOcupado(false);
    }
  }

  function abrir(pagina, id) {
    if (id) setSelecionada(id);
    setTela(pagina);
  }

  return <div className="igesp">
    <header className="page-heading"><div><h1>GESP</h1><p>Conferência de vigilantes entre o Portal GPS e o GESP.</p></div></header>
    {!dialogo && erro && <p className="notice error" role="alert">{erro}</p>}
    {aviso && <p className="notice" role="status">{aviso}</p>}
    <Resultado consulta={termo}>{dados => dados.aceito ? <>
      <nav className="section-tabs" aria-label="Seções do GESP">
        {secoes.map(([id, nome]) => <button key={id} type="button" className={id === tela ? 'selected' : ''}
          aria-current={id === tela ? 'page' : undefined} onClick={() => abrir(id)}>{nome}</button>)}
      </nav>
      {tela === 'nova' && <Importar executar={executar} abrir={id => abrir('casos', id)} ocupado={ocupado} />}
      {tela === 'excecoes' && <Excecoes revisao={revisao} executar={executar} ocupado={ocupado} gerenciar={gerenciar} />}
      {tela === 'aprovacoes' && aprovar && <Aprovacoes revisao={revisao} usuarioId={user.id} executar={executar} ocupado={ocupado} editar={(item, modo) => { setErro(''); setDialogo({ item, modo }); }} />}
      {tela === 'auditoria' && aprovar && <Auditoria revisao={revisao} />}
      {['painel', 'historico', 'casos', 'notificacoes'].includes(tela) && <Resultado consulta={conferencias}>{dados => {
        if (tela === 'painel') return <Painel conferencia={dados[0]} abrir={abrir} revisao={revisao} ocupado={ocupado} />;
        if (tela === 'notificacoes') return <Notificacoes conferencias={dados} revisao={revisao} executar={executar} ocupado={ocupado} gerenciar={gerenciar} />;
        if (tela === 'historico') return <Historico conferencias={dados} abrir={abrir} executar={executar} gerenciar={gerenciar} ocupado={ocupado} />;
        return <Casos conferencias={dados} selecionada={selecionada} escolher={setSelecionada}
          revisao={revisao} editar={(item, modo) => { setErro(''); setDialogo({ item, modo }); }} />;
      }}</Resultado>}
    </> : <Termo termo={dados} aceitar={valores => executar(async () => {
      await api.post(base + '/termo', valores);
      setRevisaoTermo(n => n + 1);
    })} ocupado={ocupado} />}</Resultado>
    {dialogo && <CasoDialog {...dialogo} fechar={() => { setDialogo(null); setErro(''); }} executar={executar} ocupado={ocupado} erro={erro} />}
  </div>;
}
