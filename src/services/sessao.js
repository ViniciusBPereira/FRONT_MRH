export const chave='platform.token';
export function tokenAtual(){
  const temporario=sessionStorage.getItem(chave);
  if(temporario)return temporario;
  try{return localStorage.getItem(chave);}catch{return null;}
}
export function salvar(token,lembrar){
  sessionStorage.removeItem(chave);
  try{
    if(lembrar){localStorage.setItem(chave,token);return;}
    localStorage.removeItem(chave);
  }catch{ /* Navegadores com armazenamento restrito usam a aba atual. */ }
  sessionStorage.setItem(chave,token);
}
export function encerrar(){
  sessionStorage.removeItem(chave);
  try{localStorage.removeItem(chave);}catch{ /* Armazenamento bloqueado. */ }
  window.dispatchEvent(new Event('platform:logout'));
}
