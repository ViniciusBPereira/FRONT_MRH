import React from 'react';
import {Document,Page,Text,View,pdf} from '@react-pdf/renderer';
import {dataBR,horaBR,valor} from './Exportar';

const verde='#086f69',azul='#123551';
const titulo={fontSize:18,fontFamily:'Helvetica-Bold',marginVertical:8,color:azul};
const subtitulo={fontSize:12,fontFamily:'Helvetica-Bold',color:verde,marginTop:12,marginBottom:7};
function Folha({children}){
  return <Page size="A4" style={{padding:36,paddingBottom:48,fontSize:10,color:azul,lineHeight:1.35}}>
    <Text fixed style={{fontFamily:'Helvetica-Bold',fontSize:10,color:verde,borderBottom:'1pt solid #c9dde1',paddingBottom:8,marginBottom:8}}>GRUPO GPS    /    RH                                     ENTREVISTAS DE DESLIGAMENTO</Text>
    {children}
    <Text fixed style={{position:'absolute',bottom:22,left:36,right:36,color:'#557182',fontSize:8}} render={({pageNumber,totalPages})=>'Uso restrito ao RH    |    '+horaBR(new Date())+' (SP)                                         '+pageNumber+' / '+totalPages}/>
  </Page>;
}
function Grafico({q,titulo}){
  return <View wrap={false}><Text style={subtitulo}>{titulo}</Text>
    {q.itens.slice(0,5).map(([v,n])=><View key={v} style={{marginBottom:6}}>
      <View style={{flexDirection:'row',justifyContent:'space-between'}}><Text>{v}</Text><Text>{n} de {q.base}   ({Math.round(n*100/q.base)}%)</Text></View>
      <View style={{height:5,backgroundColor:'#e4edf3',marginTop:2}}><View style={{backgroundColor:verde,height:5,width:(100*n/q.base)+'%'}}/></View>
    </View>)}</View>;
}
export function Relatorio({dados}){
  const {linhas,questoes,indicadores}=dados;
  const q=id=>indicadores.find(x=>x.k===id);
  return <Document title="Entrevistas de desligamento">
    {linhas.length>1&&<Folha><Text style={titulo}>Visão geral · {linhas.length} entrevistas</Text>
      <Text>Resultados das entrevistas incluídas neste arquivo. Cada pessoa pode escolher várias melhorias.</Text>
      <Grafico q={q('motivo')} titulo="Principais motivos de saída"/>
      <Grafico q={q('melhoria')} titulo="Melhorias mais citadas"/>
      <Grafico q={q('indicacao')} titulo="Indicaria o Grupo GPS?"/>
      <Grafico q={q('retorno')} titulo="Voltaria a trabalhar no Grupo GPS?"/>
    </Folha>}
    {linhas.map(({mrh,dados:d,dia,tempoCasa,respondido,respostas,contato,data_contato})=><Folha key={mrh}>
      <Text style={titulo}>{d.nome}</Text>
      <View style={{backgroundColor:'#ecf5f5',padding:10,marginBottom:4}}>
        <Text>MRH {mrh}    /    Matrícula {d.matricula}    /    Filial {d.filial}    /    CR {d.cr}</Text>
        <Text>{d.funcao}    /    {d.posto}</Text>
        <Text>Admissão {dataBR(d.admissao)}    /    Último dia {dataBR(dia)}    /    {tempoCasa||'Tempo não disponível'}</Text>
        <Text>Saída na MRH · {d.tipo||'Não informada'}</Text>
        <Text>Resposta em {horaBR(respondido)}    /    {contato?contato+' em '+dataBR(data_contato):'Sem registro de contato'}</Text>
      </View>
      <Text style={subtitulo}>Respostas do colaborador</Text>
      {questoes.filter(q=>q.id in respostas).map(q=><View key={q.id} wrap={q.id==='comentario'} style={{marginBottom:6}}>
        <Text minPresenceAhead={16} style={{fontSize:9,color:'#4a667a'}}>{q.titulo}</Text>
        <Text style={{fontFamily:'Helvetica-Bold'}}>{valor(respostas[q.id])}</Text>
      </View>)}
    </Folha>)}
  </Document>;
}
export const gerar=dados=>pdf(<Relatorio dados={dados}/>).toBlob();
