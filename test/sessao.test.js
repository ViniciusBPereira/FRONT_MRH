import test from 'node:test';
import assert from 'node:assert/strict';
import {chave,tokenAtual,salvar,encerrar} from '../src/services/sessao.js';

function armazenamento(){
  const itens=new Map();
  return {getItem:k=>itens.get(k)??null,setItem:(k,v)=>itens.set(k,v),removeItem:k=>itens.delete(k)};
}
test('sessão persistente abre em outra aba, logout limpa e sessão curta fica na aba',t=>{
  for(const [name,value] of Object.entries({window:new EventTarget(),sessionStorage:armazenamento(),localStorage:armazenamento()})){
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
    t.after(()=>{if(original)Object.defineProperty(globalThis,name,original);else delete globalThis[name];});
  }
  let saiu=false;
  window.addEventListener('platform:logout',()=>{saiu=true;});
  salvar('exemplo-persistente',true);
  globalThis.sessionStorage=armazenamento();
  assert.equal(tokenAtual(),'exemplo-persistente');
  encerrar();
  assert.equal(tokenAtual(),null);
  assert.ok(saiu);
  salvar('curta',false);
  assert.equal(localStorage.getItem(chave),null);
  assert.equal(tokenAtual(),'curta');
  globalThis.sessionStorage=armazenamento();
  assert.equal(tokenAtual(),null);
});
