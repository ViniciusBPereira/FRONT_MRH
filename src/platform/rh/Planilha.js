import ExcelJS from 'exceljs';
import {dataBR,horaBR,valor} from './Exportar';

export async function gerar({linhas,questoes,indicadores,macro}){
  const book=new ExcelJS.Workbook();
  function aba(nome,titulos,larguras,rows,fixas=1){
    const sh=book.addWorksheet(nome,{views:[{state:'frozen',xSplit:fixas,ySplit:1}]});
    sh.columns=titulos.map((header,i)=>({header,width:larguras[i]||38}));
    sh.autoFilter={from:{row:1,column:1},to:{row:1,column:titulos.length}};
    for(const row of rows)sh.addRow(row);
    sh.eachRow((row,i)=>{
      row.height=i===1?65:Math.min(405,Math.max(34,...row.values.slice(1).map((v,j)=>15*(Math.ceil(String(v??'').length/(larguras[j]||38))+1))));
      row.eachCell(c=>{
        c.font={name:'Calibri',size:11,bold:i===1,color:{argb:i===1?'FFFFFFFF':'FF193A56'}};
        c.alignment={vertical:'middle',wrapText:true};
        c.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===1?'FF096E69':i%2?'FFF0F6FA':'FFFFFFFF'}};
      });
    });
    return sh;
  }
  const colunas=['Colaborador','Matrícula','Filial','MRH','CR','Posto','Função','Gerência','Diretoria','Admissão','Último dia','Tempo de casa','Tipo na MRH','Respondida em (SP)','Último contato','Data do contato'];
  aba('Entrevistas',[...colunas,...questoes.map(q=>q.titulo)],[34,15,12,15,14,36,30,30,30,16,16,26,35,24,26,18,...questoes.map(q=>q.id==='comentario'?90:40)],
    linhas.map(r=>{
      const d=r.dados;
      return [d.nome,d.matricula,d.filial,r.mrh,d.cr,d.posto,d.funcao,d.gerente,d.diretor,dataBR(d.admissao),dataBR(r.dia),r.tempoCasa,d.tipo,horaBR(r.respondido),r.contato||'Sem registro',dataBR(r.data_contato),...questoes.map(q=>valor(r.respostas[q.id]))];
    }),2);
  const ind=aba('Indicadores',['Pergunta','Resposta','Marcações','Respondentes','% dos respondentes'],[60,56,18,20,22],
    indicadores.flatMap(q=>q.itens.map(([v,n])=>[q.titulo,v,n,q.base,n/q.base])));
  ind.getColumn(5).numFmt='0.0%';
  const nomes={mensal:'Mês de saída',contratos:'CR',gerencias:'Gerência',funcoes:'Função',tempo:'Tempo de casa',contatos:'Último contato'};
  const resumo=aba('Comparativo',['Dimensão','Grupo','Entrevistas','Indicariam','Respostas à indicação','% que indicariam'],[25,48,18,18,22,20],
    Object.entries(macro).flatMap(([k,grupos])=>grupos.map(g=>[nomes[k],g.chave,g.feitas,g.indicaria,g.baseIndicacao,g.baseIndicacao?g.indicaria/g.baseIndicacao:null])));
  resumo.getColumn(6).numFmt='0.0%';
  return new Blob([await book.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
