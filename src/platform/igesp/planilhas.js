const limite = 12 * 1024 * 1024;

function lerCsv(texto) {
  const cabecalho = texto.trimStart().match(/^(?:"(?:[^"]|"")*"|[^"\r\n])*/)?.[0] || '';
  const semAspas = cabecalho.replace(/"(?:[^"]|"")*"/g, '');
  const delimitador = [';', ',', '\t', '|'].reduce((melhor, atual) =>
    semAspas.split(atual).length > semAspas.split(melhor).length ? atual : melhor);
  const tabela = [];
  let linha = [], valor = '', aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (ch === '"' && (aspas || !valor)) {
      if (aspas && texto[i + 1] === '"') { valor += '"'; i++; }
      else aspas = !aspas;
    } else if (!aspas && ch === delimitador) {
      linha.push(valor);
      valor = '';
    } else if (!aspas && (ch === '\n' || ch === '\r')) {
      linha.push(valor);
      if (linha.some(celula => celula.trim())) tabela.push(linha);
      linha = [];
      valor = '';
      if (ch === '\r' && texto[i + 1] === '\n') i++;
    } else {
      valor += ch;
    }
  }
  if (aspas) throw new Error('O CSV termina no meio de um campo entre aspas.');
  if (linha.length || valor.trim()) tabela.push([...linha, valor]);
  return tabela;
}

function celulaExcel(valor) {
  if (valor == null) return '';
  if (valor instanceof Date) return valor.toISOString().slice(0, 10);
  if (typeof valor !== 'object') return valor;
  if ('result' in valor) return celulaExcel(valor.result);
  if (valor.richText) return valor.richText.map(parte => parte.text).join('');
  return valor.text || '';
}

export async function anexarPlanilha(form, campo, arquivo) {
  if (!arquivo) return;
  if (['portal', 'demitidos'].includes(campo) && /\.xls[xm]$/i.test(arquivo.name)) {
    const maximoMb = campo === 'portal' ? 25 : 110;
    if (arquivo.size > maximoMb * 1024 * 1024) {
      throw new Error('O arquivo ' + arquivo.name + ' excede ' + maximoMb + ' MB.');
    }
    form.append(campo, arquivo);
    return;
  }
  if (arquivo.size > limite) throw new Error(`O arquivo ${arquivo.name} excede 12 MB.`);
  const bytes = await arquivo.arrayBuffer();
  let grade;
  if (/\.csv$/i.test(arquivo.name)) {
    let texto;
    try {
      texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      texto = new TextDecoder('windows-1252').decode(bytes);
    }
    grade = lerCsv(texto.replace(/^\uFEFF/, ''));
  } else if (/\.xls[xm]$/i.test(arquivo.name)) {
    const { default: ExcelJS } = await import('exceljs');
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(bytes);
    } catch {
      throw new Error(`Não foi possível abrir ${arquivo.name}. Salve como XLSX ou CSV e tente novamente.`);
    }
    const folha = workbook.worksheets[0];
    const colunas = folha?.columnCount;
    if (!folha || colunas > 200 || folha.rowCount > 100001) {
      throw new Error(`Confira o cabeçalho, o limite de 100 mil linhas e as 200 colunas de ${arquivo.name}.`);
    }
    grade = [];
    folha.eachRow(row => {
      grade.push(Array.from({ length: colunas }, (_, i) => celulaExcel(row.getCell(i + 1).value)));
    });
  } else {
    throw new Error('Use CSV, XLSX ou XLSM. Para um arquivo XLS antigo, salve como XLSX antes de enviar.');
  }
  if (grade.length < 2) throw new Error(`O arquivo ${arquivo.name} precisa de cabeçalho e ao menos uma linha.`);
  const blob = new Blob([JSON.stringify(grade)], { type: 'application/json' });
  if (blob.size > limite) throw new Error(`Os dados de ${arquivo.name} excedem 12 MB. Reduza linhas ou colunas.`);
  form.append(campo, blob, arquivo.name);
}

const abas = {
  portal: 'PORTAL', gesp: 'GESP', portal_sem_gesp: 'PORTAL SEM GESP', gesp_sem_portal: 'GESP SEM PORTAL',
  situacao: 'SITUAÇÃO DIVERGENTE', suspensao: 'SUSPENSÃO', fora_gesp: 'FORA GESP', manter_gesp: 'MANTER GESP', demitidos: 'DEMITIDOS',
};

export async function baixarExcel(dados, nome) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  for (const [id, rotulo] of Object.entries(abas)) {
    if (!dados[id]) continue;
    const linhas = dados[id];
    const campos = [...new Set(['CPF', ...linhas.flatMap(Object.keys)])];
    const folha = workbook.addWorksheet(rotulo, { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
    folha.columns = campos.map(campo => ({ header: campo, key: campo, width: Math.min(44, Math.max(17, campo.length + 4)) }));
    for (const item of linhas) folha.addRow(campos.map(campo => item[campo] ?? ''));
    folha.autoFilter = { from: 'A1', to: { row: 1, column: campos.length } };
    folha.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    folha.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B64BE' } };
  }
  const arquivo = new Blob([await workbook.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
