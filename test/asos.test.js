import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {agrupar,conferirListas,formatarNome,gerarPlanilha,lerBase,lerBuscada,lerExportacao,lerLogin,montarAssunto,montarTexto,nomeArquivo} from '../src/platform/asos/planilhas.js';

async function xlsx(name,linhas){
  const livro=new ExcelJS.Workbook(),aba=livro.addWorksheet('a');
  linhas.forEach(l=>aba.addRow(l));
  const b=new Uint8Array(await livro.xlsx.writeBuffer());
  return {name,size:b.length,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.length)};
}
const cab=['Status do ASO','Nº','CPF','Colaborador','Validade do ASO','Código do CR','Centro de resultado','Filial','Função','Tipo de ASO'];
const vencidos=()=>xlsx('v.xlsx',[cab,
  ['Vencido',45000,'111','CARLA DOS SANTOS','01/01/2030','100','Contrato A','SP','AUXILIAR','Periódico'],
  ['Inexistente',5,'555','GIL REIS',null,'100','Contrato A','SP','AUXILIAR','Admissional'],
  ['Vencido',2,'222','DAVI REIS',null,'999','Sem dono','SP','AUXILIAR','Periódico']]);
const aVencer=()=>xlsx('a.xlsx',[[...cab].reverse(),
  ['Periódico','AUXILIAR','SP','Contrato B','101','20/01/2030','ELIS REIS','333',3,'Vencimento < 60'],
  ['Periódico','AUXILIAR','SP','Contrato C',200,'20/01/2030','FABIO REIS','444',4,'Vencimento < 60']]);

test('ASOs: agrupa por gerente, separa Sem ASO e não leva o CPF',async()=>{
  const base=await lerBase(
    await xlsx('b.xlsx',[['Código do CR','Nome Gerente','Email Gerente'],['100','ANA  DE SOUZA',null],['101','ana de souza',null],[200,'BRUNO LIMA',null]]),
    await xlsx('e.xlsx',[['Nome Gerente','Email Gerente'],['Bruno Lima','Bruno@Exemplo.com']]));
  const v=await lerExportacao(await vencidos()),a=await lerExportacao(await aVencer());
  conferirListas(v,a);
  assert.throws(()=>conferirListas(a,v),/Vencidos/);
  const {gerentes:[bruno,ana],semGerente}=agrupar([...v,...a],base);
  assert.deepEqual([bruno.nome,bruno.email,ana.nome,ana.email],['Bruno Lima','bruno@exemplo.com','Ana de Souza','']);
  assert.deepEqual(semGerente,[['999 - Sem dono',1]]);
  assert.equal(nomeArquivo(ana),'ASOs - Ana de Souza.xlsx');
  assert.match(montarAssunto(ana),/^Ana de Souza - /);
  assert.match(montarTexto(ana),/Vencidos: 1\n⚪ Sem ASO registrado: 1\n🟡 A vencer em 60 dias: 1\n🏢 Contratos: 2/);
  assert.doesNotMatch(montarTexto(bruno),/Sem ASO/);

  const livro=new ExcelJS.Workbook();
  await livro.xlsx.load(await gerarPlanilha(ana,new Date('2030-01-10T00:00:00Z')));
  const linhas=livro.worksheets[0].getSheetValues().slice(1).map(l=>l.slice(1));
  assert.ok(!linhas[0].includes('CPF'));
  assert.doesNotMatch(JSON.stringify(linhas),/"(111|333|555)"/);
  assert.deepEqual(linhas[1],['Vencido','Contrato A','100','SP',45000,'Carla dos Santos','Auxiliar','Periódico',new Date('2030-01-01T00:00:00Z'),-9]);
  assert.deepEqual(linhas.slice(1).map(l=>[l[0],l[9]]),[['Vencido',-9],['Sem ASO',undefined],['A vencer',10]]);
});
test('ASOs: lista buscada incompleta é recusada',async()=>{
  const base64=Buffer.from(await (await vencidos()).arrayBuffer()).toString('base64');
  assert.equal((await lerBuscada({base64,total:3},'Vencidos')).length,3);
  await assert.rejects(lerBuscada({base64,total:1753},'Vencidos'),/3 linhas.*1753/);
});
test('ASOs: arquivo sem as colunas esperadas é recusado',async()=>{
  await assert.rejects(async()=>lerExportacao(await xlsx('x.xlsx',[['Nome'],['a']])),/faltam as colunas/);
  assert.equal(formatarNome("JOÃO D'AVILA DA SILVA E SOUZA"),"João D'avila da Silva e Souza");
});
test('ASOs: do arquivo de login só sai o que é do SmartVC',()=>{
  const sessao=itens=>JSON.stringify({cookies:[{name:'c',value:'outro'}],origins:[{origin:'https://www.google.com',localStorage:[{name:'g',value:'outro'}]},
    {origin:'https://cliente.smartvc.com.br',localStorage:itens}]});
  assert.deepEqual(lerLogin(sessao([{name:'refreshToken',value:'a',x:1},{name:'_grecaptcha',value:'b'}])),[{name:'refreshToken',value:'a'}]);
  for(const ruim of ['x','{}',sessao([]),sessao([{name:'refreshToken',value:''}])])assert.throws(()=>lerLogin(ruim),/sessao\.json/);
});
