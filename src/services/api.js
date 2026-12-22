import {tokenAtual,encerrar} from './sessao.js';
import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE || '/api',timeout:30000});
api.interceptors.request.use(config=>{
  const token=tokenAtual();
  if(token)config.headers.Authorization=`Bearer ${token}`;else delete config.headers.Authorization;
  return config;
});
api.interceptors.response.use(response=>response,error=>{
  if(error.response?.status===401 && !error.config?.url?.startsWith('/auth/login')){
    const enviado=error.config?.headers?.Authorization;
    if(enviado&&enviado==='Bearer '+tokenAtual())encerrar();
  }
  return Promise.reject(error);
});
export const messageOf=e=>e.response?.data?.mensagem || e.response?.data?.message || e.response?.data?.error || 'Não foi possível conectar ao servidor. Tente novamente.';
