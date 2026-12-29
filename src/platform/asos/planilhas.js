// Tudo aqui roda no navegador. O CPF das exportações não vai para o servidor nem para as planilhas dos gerentes.
export const VENCIDO='Vencido',SEM_ASO='Sem ASO',A_VENCER='A vencer';
const ordem=[VENCIDO,SEM_ASO,A_VENCER];
const tema='Relação de ASOs vencidos e a vencer';
const cabecalho=['Situação','Contrato','Código do CR','Filial','Nº','Colaborador','Função','Tipo de ASO','Validade do ASO','Dias para vencer'];
const limite=25*1024*1024;

export const texto=v=>{
  if(v==null)return '';
  if(v instanceof Date)return v.toISOString().slice(0,10).split('-').reverse().join('/');
  if(typeof v==='object')return texto('result' in v?v.result:v.richText?v.richText.map(p=>p.text).join(''):v.text);
  return String(v).trim();
};
const espacos=v=>texto(v).split(/\s+/).filter(Boolean).join(' ');
const chaveNome=v=>espacos(v).toUpperCase();
const semAcento=v=>v.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
const comparar=(a,b)=>a<b?-1:a>b?1:0;

export function formatarNome(v){
  return espacos(v).toLowerCase().replace(/\p{L}+(?:'\p{L}+)*/gu,p=>p[0].toUpperCase()+p.slice(1))
    .replace(/(?<= )(Da|De|Do|Das|Dos|E)(?= )/g,p=>p.toLowerCase());
}

function lerData(v){
  const m=/^(\d\d?)\/(\d\d?)\/(\d{4})$/.exec(texto(v));
  if(!m)return null;
  const d=new Date(Date.UTC(m[3],m[2]-1,m[1]));
  return d.getUTCDate()===Number(m[1])&&d.getUTCMonth()===m[2]-1?d:null;
}

// "Inexistente" vem na lista de vencidos: a pessoa não tem ASO daquele tipo registrado no SmartVC.
function situacao(v){
  const s=texto(v).toLowerCase();
  return s.startsWith('vencido')?VENCIDO:s.startsWith('inexistente')?SEM_ASO:A_VENCER;
}

export async function lerPlanilha(arquivo,colunas){
  if(!/\.xlsx$/i.test(arquivo.name))throw Error(arquivo.name+': use um arquivo .xlsx.');
  if(arquivo.size>limite)throw Error(arquivo.name+' excede 25 MB.');
  const {default:ExcelJS}=await import('exceljs');
  const livro=new ExcelJS.Workbook();
  try{await livro.xlsx.load(await arquivo.arrayBuffer());}
  catch{throw Error('Não foi possível abrir '+arquivo.name+'. Exporte de novo e tente outra vez.');}
  const aba=livro.worksheets[0],nomes=[],linhas=[];
  aba?.eachRow((row,i)=>{
    if(i===1){row.eachCell((c,n)=>{nomes[n]=texto(c.value).toLowerCase();});return;}
    const item={};
    nomes.forEach((nome,n)=>{if(nome&&!(nome in item))item[nome]=row.getCell(n).value;});
    if(Object.values(item).some(v=>texto(v)))linhas.push(item);
  });
  const faltam=colunas.filter(c=>!nomes.includes(c));
  if(faltam.length)throw Error(arquivo.name+': faltam as colunas '+faltam.join(', ')+'.');
  return linhas;
}

const obrigatorias=['status do aso','colaborador','código do cr','centro de resultado','validade do aso'];
export const lerExportacao=arquivo=>lerPlanilha(arquivo,obrigatorias);

// Lista buscada pelo servidor: o total da tela do SmartVC precisa bater com as linhas do arquivo.
export async function lerBuscada({base64,total},nome){
  const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
  const linhas=await lerExportacao({name:nome+'.xlsx',size:bytes.length,arrayBuffer:async()=>bytes.buffer});
  if(linhas.length!==total)throw Error(`A lista ${nome} veio com ${linhas.length} linhas, mas a tela do SmartVC mostrava ${total}. Busque de novo.`);
  return linhas;
}

// Do arquivo de login, só sai deste navegador o que é do SmartVC.
export function lerLogin(texto){
  let itens;
  try{itens=JSON.parse(texto).origins.find(o=>o.origin==='https://cliente.smartvc.com.br').localStorage;}catch{/* tratado abaixo */}
  itens=Array.isArray(itens)?itens.filter(i=>!/recaptcha/i.test(i?.name)).map(({name,value})=>({name,value})):[];
  if(!itens.some(i=>i.name==='refreshToken'&&i.value))throw Error('Este arquivo não tem um login do SmartVC. Escolha o arquivo sessao.json.');
  return itens;
}

// Confere se cada arquivo está no campo certo antes de juntar.
export function conferirListas(vencidos,aVencer){
  if(!vencidos.some(l=>situacao(l['status do aso'])===VENCIDO))throw Error('O primeiro arquivo não parece ser a lista de Vencidos.');
  if(aVencer.some(l=>situacao(l['status do aso'])!==A_VENCER))throw Error('O segundo arquivo não parece ser a lista de A vencer em 60 dias.');
}

export async function lerBase(base,emails){
  const contatos=new Map();
  if(emails)for(const l of await lerPlanilha(emails,['nome gerente','email gerente'])){
    const e=texto(l['email gerente']).toLowerCase();
    if(e.includes('@'))contatos.set(chaveNome(l['nome gerente']),e);
  }
  const crs=new Map();
  for(const l of await lerPlanilha(base,['código do cr','nome gerente'])){
    const cr=texto(l['código do cr']),nome=chaveNome(l['nome gerente']),e=texto(l['email gerente']).toLowerCase();
    if(cr&&nome)crs.set(cr,{cr,gerente:nome,email:e.includes('@')?e:contatos.get(nome)||''});
  }
  if(!crs.size)throw Error('A base não tem nenhum CR com gerente.');
  return [...crs.values()];
}

export function agrupar(linhas,base){
  const donos=new Map(base.map(b=>[b.cr,b])),grupos=new Map(),semGerente=new Map();
  for(const l of linhas){
    const cr=texto(l['código do cr']),contrato=texto(l['centro de resultado']),dono=donos.get(cr);
    if(!dono){const k=cr+' - '+contrato;semGerente.set(k,(semGerente.get(k)||0)+1);continue;}
    if(!grupos.has(dono.gerente))grupos.set(dono.gerente,{nome:formatarNome(dono.gerente),email:'',itens:[]});
    const g=grupos.get(dono.gerente);
    g.email||=dono.email;
    g.itens.push({situacao:situacao(l['status do aso']),contrato,cr,filial:texto(l.filial),numero:l['nº']??null,
      colaborador:formatarNome(l.colaborador),funcao:formatarNome(l['função']),tipo:texto(l['tipo de aso']),validade:lerData(l['validade do aso'])});
  }
  for(const g of grupos.values()){
    g.itens.sort((a,b)=>ordem.indexOf(a.situacao)-ordem.indexOf(b.situacao)||comparar(semAcento(a.contrato),semAcento(b.contrato))||
      (a.validade?.getTime()??-Infinity)-(b.validade?.getTime()??-Infinity)||comparar(semAcento(a.colaborador),semAcento(b.colaborador))||0);
    g.total=Object.fromEntries(ordem.map(s=>[s,g.itens.filter(i=>i.situacao===s).length]));
    g.contratos=new Set(g.itens.map(i=>i.cr)).size;
  }
  return {gerentes:[...grupos.values()].sort((a,b)=>(a.email==='')-(b.email==='')||comparar(semAcento(a.nome),semAcento(b.nome))),
    semGerente:[...semGerente].sort((a,b)=>b[1]-a[1])};
}

export const nomeArquivo=g=>'ASOs - '+(g.nome.replace(/[\\/:*?"<>|]/g,'').trim()||'Gerente')+'.xlsx';
export const montarAssunto=g=>g.nome+' - '+tema;
export function montarTexto(g){
  return [
    'Prezado(a) '+g.nome+', boa tarde!','',
    'Segue abaixo a relação de funcionários sob sua gestão que estão com ASO VENCIDO e em ATENÇÃO (a vencer nos próximos 60 dias).','',
    '📌 O QUE PRECISAMOS',
    '• Envio da programação dos exames dos colaboradores listados na planilha em anexo',
    '• Aos sábados: possível com no mínimo 20 funcionários por período (manhã ou tarde)','',
    'RESUMO',
    '🔴 Vencidos: '+g.total[VENCIDO],
    ...(g.total[SEM_ASO]?['⚪ Sem ASO registrado: '+g.total[SEM_ASO]]:[]),
    '🟡 A vencer em 60 dias: '+g.total[A_VENCER],
    '🏢 Contratos: '+g.contratos,
    '━'.repeat(32),'',
    '📎 Em anexo, a planilha com a relação de colaboradores e contratos.','',
    'Conto com a colaboração de todos para sanar essas pendências.','',
    'Atenciosamente,','',
  ].join('\n');
}

const cores={[VENCIDO]:['FFFFC7CE','FF9C0006'],[SEM_ASO]:['FFD9D9D9','FF404040'],[A_VENCER]:['FFFFEB9C','FF9C5700']};
export async function gerarPlanilha(g,hoje){
  const {default:ExcelJS}=await import('exceljs');
  const livro=new ExcelJS.Workbook(),aba=livro.addWorksheet('ASOs',{views:[{state:'frozen',ySplit:1}]});
  const linhas=g.itens.map(i=>[i.situacao,i.contrato,i.cr,i.filial,i.numero,i.colaborador,i.funcao,i.tipo,i.validade,
    i.validade?Math.round((i.validade-hoje)/86400000):null]);
  aba.addTable({name:'ASOs',ref:'A1',headerRow:true,style:{theme:'TableStyleMedium2',showRowStripes:true},
    columns:cabecalho.map(name=>({name,filterButton:true})),rows:linhas});
  aba.getColumn(9).numFmt='dd/mm/yyyy';
  cabecalho.forEach((nome,c)=>{
    aba.getColumn(c+1).width=Math.min(60,2+Math.max(nome.length+3,...linhas.map(l=>texto(l[c]).length)));
  });
  linhas.forEach((l,i)=>{
    const [fundo,letra]=cores[l[0]],cel=aba.getCell(i+2,1);
    cel.fill={type:'pattern',pattern:'solid',fgColor:{argb:fundo}};
    cel.font={bold:true,color:{argb:letra}};
  });
  return new Uint8Array(await livro.xlsx.writeBuffer());
}

export function paraBase64(bytes){
  let s='';
  for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(s);
}

// Data de hoje em São Paulo, no mesmo formato das validades.
export function hojeUtc(agora=new Date()){
  return new Date(agora.toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})+'T00:00:00Z');
}
