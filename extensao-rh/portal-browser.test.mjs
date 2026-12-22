import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const codigo=readFileSync(new URL('./portal-browser.js',import.meta.url),'utf8');
const consultar=(paginas)=>{
  const ctx={URL,URLSearchParams,AbortSignal,location:{origin:'https://portal.gpssa.com.br'},
    chrome:{runtime:{onMessage:{addListener(){}}}},
    fetch:async(url,op)=>{
      assert.equal(url.origin,'https://portal.gpssa.com.br');
      assert.equal(url.searchParams.get('DataDe'),'20261201');
      assert.equal(op.credentials,'same-origin');
      return {ok:true,json:async()=>paginas[Number(url.searchParams.get('page'))-1]};
    }};
  return vm.runInNewContext(codigo+"\nconsultar({de:'20261201',ate:'20261222'})",ctx);
};
test('coleta as páginas sem enviar CPF, salário ou FGTS',async()=>{
  const r=await consultar([{data:[{DS_ID:1,RA_CPF:'123',RA_SALARIO:9,VALOR_FGTS:9}],total:2},{data:[{DS_ID:2}],total:2}]);
  assert.equal(JSON.stringify(r),JSON.stringify({data:[{DS_ID:1},{DS_ID:2}]}));
  assert.equal((await consultar([{data:[{DS_ID:1}]},{data:[]}])).data.length,1);
});
test('interrompe página repetida, incompleta ou inválida',async()=>{
  await assert.rejects(consultar([{data:[{DS_ID:1}]},{data:[{DS_ID:1}]}]),/repetiu/);
  await assert.rejects(consultar([{data:[{DS_ID:1}],total:5},{data:[]}]),/total/);
  await assert.rejects(consultar([{success:false}]),/Portal/);
});
