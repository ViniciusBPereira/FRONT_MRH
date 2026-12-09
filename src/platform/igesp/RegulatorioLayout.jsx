import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../Auth';
import './igesp.css';

export default function RegulatorioLayout() {
  const { can } = useAuth();

  return (
    <>
      <nav className="regulatorio-tabs" aria-label="Regulatório">
        <NavLink to="/regulatorio/tratativa-nc">Tratativa NC</NavLink>
        {can('regulatorio', 'gesp') && <NavLink to="/regulatorio/igesp">IGESP</NavLink>}
      </nav>
      <Outlet />
    </>
  );
}
