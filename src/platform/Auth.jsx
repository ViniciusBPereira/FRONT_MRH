import {tokenAtual,salvar,encerrar,chave} from '../services/sessao.js';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, messageOf } from '../services/api';
const Context=createContext(null);
export function AuthProvider({children}){
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const refresh=useCallback(async()=>{
    const token=tokenAtual();
    if(!token){setUser(null);setLoading(false);return;}
    try{const {data}=await api.get('/auth/me');if(token!==tokenAtual())return;setUser(data.usuario);setError('');}
    catch(e){if(e.response?.status!==401)setError(messageOf(e));}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{
    const clear=()=>{setUser(null);setError('');};
    const sincronizar=e=>{if((e.key===chave||e.key===null)&&!sessionStorage.getItem(chave))window.location.reload();};
    window.addEventListener('storage',sincronizar);
    window.addEventListener('platform:logout',clear);refresh();
    const id=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    return()=>{window.removeEventListener('storage',sincronizar);clearInterval(id);window.removeEventListener('platform:logout',clear);window.removeEventListener('focus',refresh);};
  },[refresh]);
  async function login(email,senha,lembrar,novaSenha){const {data}=await api.post('/auth/login',{email,senha,lembrar,novaSenha});salvar(data.token,lembrar);setUser(data.usuario);setError('');}
  async function logout(){const token=tokenAtual();try{await api.post('/auth/logout');}finally{if(token===tokenAtual())encerrar();}}
  const can=(app,feature='view')=>(!['seguranca','rh','asos'].includes(app)&&user?.role==='admin') || Boolean(user?.permissions?.[app]?.includes('view') && user?.permissions?.[app]?.includes(feature));
  return <Context.Provider value={{user,loading,error,login,logout,refresh,can}}>{children}</Context.Provider>;
}
export const useAuth=()=>useContext(Context);
