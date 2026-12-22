import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, messageOf } from '../services/api';
const Context=createContext(null);
export function AuthProvider({children}){
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const refresh=useCallback(async()=>{
    if(!sessionStorage.getItem('platform.token')){setLoading(false);return;}
    try{const {data}=await api.get('/auth/me');setUser(data.usuario);setError('');}
    catch(e){if(e.response?.status!==401)setError(messageOf(e));}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{
    const clear=()=>{setUser(null);setError('');};
    window.addEventListener('platform:logout',clear);refresh();
    const id=setInterval(refresh,60000);
    window.addEventListener('focus',refresh);
    return()=>{clearInterval(id);window.removeEventListener('platform:logout',clear);window.removeEventListener('focus',refresh);};
  },[refresh]);
  async function login(email,senha){const {data}=await api.post('/auth/login',{email,senha});sessionStorage.setItem('platform.token',data.token);setUser(data.usuario);setError('');}
  async function logout(){try{await api.post('/auth/logout');}finally{sessionStorage.removeItem('platform.token');setUser(null);}}
  const can=(app,feature='view')=>(app!=='seguranca'&&user?.role==='admin') || Boolean(user?.permissions?.[app]?.includes('view') && user?.permissions?.[app]?.includes(feature));
  return <Context.Provider value={{user,loading,error,login,logout,refresh,can}}>{children}</Context.Provider>;
}
export const useAuth=()=>useContext(Context);
