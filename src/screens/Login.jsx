import { useRef, useState } from 'react';
import { useAuth } from '../lib/AuthContext.jsx';

const NO_CRYPTO_MSG = 'Este navegador/contexto não suporta criptografia. Abra a página via localhost ou HTTPS.';
const CRYPTO_OK = typeof window !== 'undefined' && !!(window.crypto && crypto.subtle && crypto.randomUUID);

function PasswordField({ id, name, autoComplete, placeholder, label, error, invalid }) {
  const [show, setShow] = useState(false);
  return (
    <div className={`field${invalid ? ' invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input type={show ? 'text' : 'password'} id={id} name={name} autoComplete={autoComplete} placeholder={placeholder} required />
        <button type="button" className="toggle-pass" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow((s) => !s)}>
          <i className={show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'}></i>
        </button>
      </div>
      <small className="error">{error}</small>
    </div>
  );
}

function TextField({ id, name, type, autoComplete, placeholder, label, error, invalid, inputRef }) {
  return (
    <div className={`field${invalid ? ' invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input ref={inputRef} type={type} id={id} name={name} autoComplete={autoComplete} placeholder={placeholder} required />
      <small className="error">{error}</small>
    </div>
  );
}

/** Tela de login e cadastro (#login) */
export default function Login() {
  const { login, register } = useAuth();
  const [tab, setTab] = useState('login');
  const [message, setMessage] = useState(CRYPTO_OK ? '' : NO_CRYPTO_MSG);
  const [busy, setBusy] = useState(null); // 'login' | 'register' | null
  const [loginErrors, setLoginErrors] = useState({});
  const [regErrors, setRegErrors] = useState({});
  const loginForm = useRef();
  const regForm = useRef();
  const loginEmail = useRef();

  const isLogin = tab === 'login';
  const showTab = (which) => {
    setTab(which);
    setLoginErrors({});
    setRegErrors({});
    if (which === 'register') setMessage(CRYPTO_OK ? '' : NO_CRYPTO_MSG);
  };

  const focusFirstInvalid = (form, errors) => {
    const field = Object.keys(errors).find((k) => k !== 'form');
    if (field) form.current?.querySelector(`[name="${field}"]`)?.focus();
  };

  async function run(kind, form, setErrors, fn) {
    setBusy(kind);
    try {
      await fn();
    } catch (err) {
      console.error(err);
      setErrors({ form: 'Ocorreu um erro inesperado. Tente novamente.' });
    } finally {
      setBusy(null);
    }
  }

  const onLogin = (e) => {
    e.preventDefault();
    if (!CRYPTO_OK) return;
    const form = loginForm.current;
    run('login', form, setLoginErrors, async () => {
      const data = new FormData(form);
      const result = await login({
        email: data.get('email'),
        password: data.get('password'),
        remember: data.get('remember') === 'on',
      });
      if (!result.ok) {
        setLoginErrors(result.errors);
        focusFirstInvalid(loginForm, result.errors);
        return;
      }
      setLoginErrors({});
      form.reset();
    });
  };

  const onRegister = (e) => {
    e.preventDefault();
    if (!CRYPTO_OK) return;
    const form = regForm.current;
    run('register', form, setRegErrors, async () => {
      const data = new FormData(form);
      const result = await register({
        name: data.get('name'),
        email: data.get('email'),
        password: data.get('password'),
        confirm: data.get('confirm'),
      });
      if (!result.ok) {
        setRegErrors(result.errors);
        focusFirstInvalid(regForm, result.errors);
        return;
      }
      const email = String(data.get('email')).trim();
      form.reset();
      showTab('login');
      loginEmail.current.value = email;
      setMessage('Conta criada com sucesso! Entre com seu e-mail e senha.');
      document.getElementById('login-password')?.focus();
    });
  };

  const warn = !CRYPTO_OK ? { background: '#FDECEA', color: '#B3261E' } : undefined;

  return (
    <main id="screen-login" className="app-container auth-screen">
      <header className="auth-header">
        <div className="auth-logo"><i className="fa-solid fa-bus"></i></div>
        <h1>Empty-Bus</h1>
        <p>Acompanhe suas linhas em tempo real</p>
      </header>

      <div className="auth-card">
        <div className="tabs" role="tablist">
          <button type="button" className={`tab${isLogin ? ' active' : ''}`} role="tab" id="tab-login" aria-selected={isLogin} aria-controls="form-login" onClick={() => showTab('login')}>Entrar</button>
          <button type="button" className={`tab${isLogin ? '' : ' active'}`} role="tab" id="tab-register" aria-selected={!isLogin} aria-controls="form-register" onClick={() => showTab('register')}>Cadastrar</button>
        </div>

        <p id="auth-message" className="auth-message" role="status" aria-live="polite" style={warn} hidden={!message}>{message}</p>

        {/* LOGIN */}
        <form id="form-login" ref={loginForm} className="auth-form" role="tabpanel" aria-labelledby="tab-login" noValidate hidden={!isLogin} onSubmit={onLogin}>
          <TextField id="login-email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" label="E-mail" error={loginErrors.email} invalid={!!loginErrors.email} inputRef={loginEmail} />
          <PasswordField id="login-password" name="password" autoComplete="current-password" placeholder="Sua senha" label="Senha" error={loginErrors.password} invalid={!!loginErrors.password} />
          <label className="remember">
            <input type="checkbox" name="remember" /> Manter conectado
          </label>
          <small className="error form-error">{loginErrors.form}</small>
          <button type="submit" className="submit-btn" disabled={!CRYPTO_OK || busy === 'login'}>{busy === 'login' ? 'Aguarde...' : 'Entrar'}</button>
        </form>

        {/* CADASTRO */}
        <form id="form-register" ref={regForm} className="auth-form" role="tabpanel" aria-labelledby="tab-register" noValidate hidden={isLogin} onSubmit={onRegister}>
          <TextField id="reg-name" name="name" type="text" autoComplete="name" placeholder="Seu nome" label="Nome" error={regErrors.name} invalid={!!regErrors.name} />
          <TextField id="reg-email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" label="E-mail" error={regErrors.email} invalid={!!regErrors.email} />
          <PasswordField id="reg-password" name="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres, letras e números" label="Senha" error={regErrors.password} invalid={!!regErrors.password} />
          <TextField id="reg-confirm" name="confirm" type="password" autoComplete="new-password" placeholder="Repita a senha" label="Confirmar senha" error={regErrors.confirm} invalid={!!regErrors.confirm} />
          <small className="error form-error">{regErrors.form}</small>
          <button type="submit" className="submit-btn" disabled={!CRYPTO_OK || busy === 'register'}>{busy === 'register' ? 'Aguarde...' : 'Criar conta'}</button>
        </form>
      </div>
    </main>
  );
}
