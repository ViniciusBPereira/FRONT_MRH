import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { FiActivity, FiLayers, FiShield, FiEye, FiEyeOff } from 'react-icons/fi';
import { useAuth } from './Auth';
import { api, messageOf } from '../services/api';
export default function Login(){
  const {user,login}=useAuth();const [register,setRegister]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(''),[visible,setVisible]=useState(false);
  const caso=useLocation().state?.caso;
  if(user)return <Navigate to={/^[0-9a-f-]{36}$/.test(caso)?"/seguranca?caso="+caso+"#tratativa":"/"} replace/>;
  async function submit(e){e.preventDefault();setError('');setSuccess('');setBusy(true);const values=Object.fromEntries(new FormData(e.currentTarget));
    try{if(register){const {data}=await api.post('/auth/register',values);setSuccess(data.mensagem);}else await login(values.email,values.senha);}
    catch(err){setError(messageOf(err));}finally{setBusy(false);}
  }
  return <div className="auth-page">
    <section className="auth-story" aria-label="Grupo GPS">
      <a className="brand" href="/login">
        <span className="brand-mark"><FiLayers/></span>
        <span>Projetos<span className="brand-caption">PLATAFORMA DE QUALIDADE</span></span>
      </a>
      <div className="story-main">
        <span className="eyebrow">GRUPO GPS</span>
        <h1>Projetos e Qualidade</h1>
        <div className="story-graphic" aria-hidden="true">
          <div className="graphic-grid"/><div className="graphic-line"/>
          <span className="graphic-card"><FiActivity/> Operação integrada</span>
          <span className="graphic-card second"><FiShield/> Acesso centralizado</span>
        </div>
      </div>
      <small>Grupo GPS</small>
    </section>
    <section className="auth-form-region"><div className="auth-form"><span className="eyebrow">BEM-VINDO À PLATAFORMA PROJETOS</span><h2>{register?'Crie sua conta':'Acesse seu espaço'}</h2><p>{register?'Solicite acesso à plataforma. Um administrador irá liberar suas aplicações.':'Entre com sua conta para acessar as ferramentas da sua equipe.'}</p>{caso&&<p>Para abrir a tratativa, entre com sua conta. Se ainda não tem cadastro, crie sua conta e peça a liberação de Segurança do Trabalho e Tratativa. Após a aprovação, entre aqui ou reabra o link do grupo.</p>}<div className="auth-tabs"><button className={!register?'selected':''} onClick={()=>{setRegister(false);setError('');setSuccess('');}}>Entrar</button><button className={register?'selected':''} onClick={()=>{setRegister(true);setError('');setSuccess('');}}>Criar conta</button></div><form onSubmit={submit}>{register&&<label>Nome completo<input name="nome" autoComplete="name" required minLength={2} maxLength={160} placeholder="Como você se chama?"/></label>}<label>E-mail<input name="email" type="email" autoComplete="username" required maxLength={254} placeholder="voce@empresa.com.br"/></label><label>Senha<div className="password-field"><input name="senha" type={visible?'text':'password'} autoComplete={register?'new-password':'current-password'} required minLength={register?12:1} maxLength={72} placeholder={register?'No mínimo 12 caracteres':'Digite sua senha'}/><button type="button" aria-label={visible?'Ocultar senha':'Mostrar senha'} onClick={()=>setVisible(!visible)}>{visible?<FiEyeOff/>:<FiEye/>}</button></div></label>{error&&<p className="notice error" role="alert">{error}</p>}{success&&<p className="notice success" role="status">{success}</p>}<button className="button primary full" disabled={busy}>{busy?'Aguarde…':register?'Solicitar cadastro':'Entrar na plataforma'}</button></form><p className="auth-help"><FiShield/> Seu acesso é individual. As aplicações disponíveis são definidas pelo administrador.</p></div><footer>Projetos · Plataforma corporativa de qualidade</footer></section></div>;
}
