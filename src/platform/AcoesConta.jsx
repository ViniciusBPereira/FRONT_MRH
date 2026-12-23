import {useEffect,useRef,useState} from 'react';
import {FiKey,FiTrash2,FiCopy} from 'react-icons/fi';
import {api,messageOf} from '../services/api';
import './acoesConta.css';

function gerar(){
  const bytes=crypto.getRandomValues(new Uint8Array(15));
  return btoa(String.fromCharCode(...bytes)).replaceAll('/','-').replaceAll('+','_');
}

function Confirmacao({conta,excluir,fechar,concluir}){
  const dialog=useRef(null);
  const [senha,setSenha]=useState(''),[erro,falha]=useState(''),[ocupado,esperar]=useState(false);
  const [pronta,mostrar]=useState(false),[copiada,copiar]=useState(false);
  useEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function confirmar(e){
    e.preventDefault();
    if(ocupado)return;
    const campos=new FormData(e.currentTarget);
    const url='/admin/users/'+conta.id;
    const senhaAdmin=campos.get('senhaAdmin');
    esperar(true);falha('');
    try{
      if(excluir){
        await api.delete(url,{data:{senhaAdmin,email:campos.get('email')}});
        concluir(true);
      }else{
        const temporaria=senha||gerar();
        await api.post(url+'/reset-password',{senhaAdmin,email:conta.email,temporaria});
        setSenha(temporaria);mostrar(true);
      }
    }catch(err){falha(messageOf(err));}
    finally{esperar(false);}
  }
  async function copiarSenha(){
    try{await navigator.clipboard.writeText(senha);copiar(true);falha('');}
    catch{falha('Selecione a senha e copie manualmente.');}
  }
  return <dialog className="conta-dialog" ref={dialog} aria-labelledby="acao-titulo"
    onCancel={e=>{e.preventDefault();if(!ocupado)pronta?concluir(false):fechar();}}>
    <h2 id="acao-titulo">{excluir?'Excluir cadastro':pronta?'Senha redefinida':'Redefinir senha'}</h2>
    <p><strong>{conta.nome}</strong><br/>{conta.email}</p>
    {pronta?<div>
      <p>Entregue a senha temporária em particular. Ela será exibida somente aqui e valerá por 24 horas. A conta mantém o status e as permissões anteriores.</p>
      <label>Senha temporária<input readOnly value={senha} onFocus={e=>e.target.select()}/></label>
      {erro&&<p role="alert" className="notice error">{erro}</p>}
      <div className="conta-botoes">
        <button className="button" onClick={copiarSenha}><FiCopy/>{copiada?'Copiada':'Copiar senha'}</button>
        <button className="button primary" onClick={()=>concluir(false)}>Concluir</button>
      </div>
    </div>:<form onSubmit={confirmar} autoComplete="off">
      {excluir?<><p>Esta ação remove o acesso e encerra todas as sessões. O histórico de operações será preservado. Um novo cadastro com o mesmo e-mail precisará de aprovação.</p>
        <label>Digite o e-mail da conta a excluir<input type="email" name="email" required autoComplete="off"/></label></>:
        <><p>As sessões serão encerradas. No próximo login, a pessoa deverá criar uma senha pessoal. A temporária expira em 24 horas.</p>
          <label>Senha temporária (opcional)<input type="password" autoComplete="new-password" minLength={12} maxLength={72} placeholder="Deixe em branco para gerar uma senha" value={senha} onChange={e=>setSenha(e.target.value)}/></label>
          <small>Se preferir definir a senha, use pelo menos 12 caracteres.</small></>}
      <label>Sua senha de administrador<input type="password" name="senhaAdmin" required autoComplete="current-password"/></label>
      {erro&&<p className="notice error" role="alert">{erro}</p>}
      <div className="conta-botoes"><button type="button" className="button" disabled={ocupado} onClick={fechar}>Cancelar</button>
        <button className={'button '+(excluir?'conta-excluir':'primary')} disabled={ocupado}>{ocupado?'Aguarde…':excluir?'Confirmar exclusão':'Redefinir senha'}</button>
      </div>
    </form>}
  </dialog>;
}

export default function AcoesConta({conta,salvando,concluir}){
  const [acao,abrir]=useState(null);
  return <div className="conta-botoes">
    <button type="button" className="button" disabled={salvando} onClick={()=>abrir('senha')}><FiKey/>Redefinir senha</button>
    <button type="button" className="button conta-perigo" disabled={salvando} onClick={()=>abrir('excluir')}><FiTrash2/>Excluir cadastro</button>
    {acao&&<Confirmacao conta={conta} excluir={acao==='excluir'} fechar={()=>abrir(null)} concluir={excluida=>{abrir(null);concluir(excluida);}}/>}
  </div>;
}
