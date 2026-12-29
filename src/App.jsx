import { useEffect, useRef } from 'react';
import { AuthProvider, useAuth } from './lib/AuthContext.jsx';
import { DataProvider } from './lib/DataContext.jsx';
import { redirect, useRoute } from './lib/router.js';
import { applyTheme, store, THEME_KEY } from './lib/store.js';
import { ToastProvider } from './lib/ToastContext.jsx';
import Bus from './screens/Bus.jsx';
import Config from './screens/Config.jsx';
import Login from './screens/Login.jsx';
import Main from './screens/Main.jsx';
import Planner from './screens/Planner.jsx';
import MapScreen from './screens/MapScreen.jsx';
import Privacy from './screens/Privacy.jsx';
import Profile from './screens/Profile.jsx';
import Report from './screens/Report.jsx';
import ResetPassword from './screens/ResetPassword.jsx';

const PRIVATE = ['inicio', 'linhas', 'linha', 'mapa', 'planejar', 'config', 'perfil', 'reportar'];
const PUBLIC = ['privacidade']; // abertas também sem login
const TITLES = {
  login: 'Entrar - Empty-Bus',
  privacidade: 'Política de Privacidade - Empty-Bus',
  mapa: 'Mapa de Linhas - Empty-Bus',
  planejar: 'Planeje sua viagem - Empty-Bus',
  linha: 'Linha - Empty-Bus',
  config: 'Configurações - Empty-Bus',
  perfil: 'Perfil - Empty-Bus',
  reportar: 'Reportar problema - Empty-Bus',
};

function Screens() {
  const { user, recovery } = useAuth();
  const { name } = useRoute();

  // Sem sessão só existe o login; com sessão, rota desconhecida (inclusive #login) vai para o início.
  const open = PUBLIC.includes(name);
  const target = recovery || open ? null : !user ? (name !== 'login' ? '#login' : null) : !PRIVATE.includes(name) ? '#inicio' : null;
  useEffect(() => { if (target) redirect(target); }, [target]);

  useEffect(() => { document.title = TITLES[name] || 'Empty-Bus'; }, [name]);
  useEffect(() => { window.scrollTo(0, 0); }, [name]);
  // ao trocar de tela o foco vai para o título da nova (o leitor de tela anuncia onde se está); não na primeira abertura
  const lastName = useRef(name);
  useEffect(() => {
    const before = lastName.current;
    lastName.current = name;
    if (!before || before === name || document.activeElement?.matches('input, textarea, select')) return;
    const title = document.querySelector('h1');
    if (!title) return;
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }, [name]);

  if (target) return null;
  if (recovery && user) return <ResetPassword />; // veio do link "esqueci a senha": define a nova senha antes de tudo
  if (open) return <Privacy />;
  if (!user) return <Login />;

  // key = id da conta: ao trocar de usuário tudo (dados, buscas, rascunhos) recomeça do zero
  return (
    <DataProvider key={user.id}>
      {name === 'mapa' ? <MapScreen key={user.id} />
        : name === 'planejar' ? <Planner />
        : name === 'linha' ? <Bus />
        : name === 'config' ? <Config />
        : name === 'perfil' ? <Profile key={user.id} />
        : name === 'reportar' ? <Report key={user.id} />
        : <Main name={name} />}
    </DataProvider>
  );
}

export default function App() {
  // aplica o tema salvo em todas as telas (o <head> já o aplicou antes da primeira pintura)
  useEffect(() => { applyTheme(store.get(THEME_KEY) === 'escuro'); }, []);
  return (
    <ToastProvider>
      <AuthProvider>
        <Screens />
      </AuthProvider>
    </ToastProvider>
  );
}
