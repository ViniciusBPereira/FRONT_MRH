import axios from 'axios';
export const api=axios.create({baseURL:import.meta.env.VITE_API_BASE || '/api',timeout:30000});
api.interceptors.request.use(config=>{
  const token=sessionStorage.getItem('platform.token');
  if(token)config.headers.Authorization=`Bearer ${token}`;else delete config.headers.Authorization;
  return config;
});
api.interceptors.response.use(response=>response,error=>{
  if(error.response?.status===401 && !error.config?.url?.startsWith('/auth/login')){
    sessionStorage.removeItem('platform.token');window.dispatchEvent(new Event('platform:logout'));
  }
  return Promise.reject(error);
});
export const messageOf=e=>e.response?.data?.mensagem || e.response?.data?.message || e.response?.data?.error || 'Não foi possível conectar ao servidor. Tente novamente.';
