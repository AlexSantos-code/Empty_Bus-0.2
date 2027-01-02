import { useEffect, useRef, useState } from 'react';
import { PasswordField, TextField } from '../components/Fields.jsx';
import { BACKEND_OK, subscribe, takeNotice } from '../lib/auth.js';
import { useAuth } from '../lib/AuthContext.jsx';

const NO_BACKEND_MSG = 'O servidor de contas não está configurado neste ambiente.';

/** Tela de login e cadastro (#login) */
export default function Login() {
  const { login, register, requestPasswordReset } = useAuth();
  const [tab, setTab] = useState('login'); // 'login' | 'register' | 'forgot'
  const [message, setMessage] = useState(() => (BACKEND_OK ? takeNotice() : NO_BACKEND_MSG));
  // aviso que chegou depois de a tela abrir
  useEffect(() => subscribe(() => {
    const n = takeNotice();
    if (n) setMessage(n);
  }), []);
  const [busy, setBusy] = useState(null); // 'login' | 'register' | 'forgot' | null
  const [forgotError, setForgotError] = useState('');
  const forgotForm = useRef();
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
    setForgotError('');
    setMessage(BACKEND_OK ? '' : NO_BACKEND_MSG);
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
    if (!BACKEND_OK) return;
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
    if (!BACKEND_OK) return;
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
      if (result.signedIn) return; // confirmação de e-mail desligada no servidor: o AuthProvider já abriu o app
      showTab('login');
      loginEmail.current.value = email;
      setMessage(`Enviamos um e-mail de confirmação para ${email}. Abra o link e depois entre aqui (veja também a caixa de spam).`);
      document.getElementById('login-password')?.focus();
    });
  };

  const onForgot = (e) => {
    e.preventDefault();
    if (!BACKEND_OK) return;
    run('forgot', forgotForm, () => {}, async () => {
      const email = String(new FormData(forgotForm.current).get('email')).trim();
      const result = await requestPasswordReset(email);
      if (!result.ok) {
        setForgotError(result.error);
        return;
      }
      setForgotError('');
      forgotForm.current.reset();
      showTab('login');
      loginEmail.current.value = email;
      setMessage('Se este e-mail tiver conta, enviamos um link para criar uma nova senha. Veja também a caixa de spam.');
    });
  };

  // padrão ARIA de abas: setas e Home/End trocam a aba; Tab sai do grupo
  const onTabKey = (e) => {
    const next = { ArrowLeft: isLogin ? 'register' : 'login', ArrowRight: isLogin ? 'register' : 'login', Home: 'login', End: 'register' }[e.key];
    if (!next) return;
    e.preventDefault();
    showTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const warn = !BACKEND_OK ? { background: '#FDECEA', color: '#B3261E' } : undefined;

  return (
    <main id="screen-login" className="app-container auth-screen">
      <header className="auth-header">
        <div className="auth-logo"><i className="fa-solid fa-bus" aria-hidden="true"></i></div>
        <h1>Empty-Bus</h1>
        <p>Horários e itinerários do Grande Recife</p>
      </header>

      <div className="auth-card">
        <div className="tabs" role="tablist" onKeyDown={onTabKey}>
          <button type="button" className={`tab${isLogin ? ' active' : ''}`} role="tab" id="tab-login" aria-selected={isLogin} tabIndex={isLogin ? 0 : -1} aria-controls="form-login" onClick={() => showTab('login')}>Entrar</button>
          <button type="button" className={`tab${tab === 'register' ? ' active' : ''}`} role="tab" id="tab-register" aria-selected={tab === 'register'} tabIndex={tab === 'register' ? 0 : -1} aria-controls="form-register" onClick={() => showTab('register')}>Cadastrar</button>
        </div>

        <p id="auth-message" className="auth-message" role="status" aria-live="polite" style={warn} hidden={!message}>{message}</p>

        {/* LOGIN */}
        <form id="form-login" ref={loginForm} className="auth-form" role="tabpanel" aria-labelledby="tab-login" noValidate hidden={!isLogin} onSubmit={onLogin}>
          <TextField id="login-email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" label="E-mail" error={loginErrors.email} invalid={!!loginErrors.email} inputRef={loginEmail} />
          <PasswordField id="login-password" name="password" autoComplete="current-password" placeholder="Sua senha" label="Senha" error={loginErrors.password} invalid={!!loginErrors.password} />
          <button type="button" className="link-btn" id="esqueci-senha" onClick={() => showTab('forgot')}>Esqueci minha senha</button>
          <label className="remember">
            <input type="checkbox" name="remember" /> Manter conectado
          </label>
          <small className="error form-error" role="alert">{loginErrors.form}</small>
          <button type="submit" className="submit-btn" disabled={!BACKEND_OK || busy === 'login'}>{busy === 'login' ? 'Aguarde...' : 'Entrar'}</button>
        </form>

        {/* CADASTRO */}
        <form id="form-register" ref={regForm} className="auth-form" role="tabpanel" aria-labelledby="tab-register" noValidate hidden={tab !== 'register'} onSubmit={onRegister}>
          <TextField id="reg-name" name="name" type="text" autoComplete="name" placeholder="Seu nome" label="Nome" error={regErrors.name} invalid={!!regErrors.name} />
          <TextField id="reg-email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" label="E-mail" error={regErrors.email} invalid={!!regErrors.email} />
          <PasswordField id="reg-password" name="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres, letras e números" label="Senha" error={regErrors.password} invalid={!!regErrors.password} />
          <TextField id="reg-confirm" name="confirm" type="password" autoComplete="new-password" placeholder="Repita a senha" label="Confirmar senha" error={regErrors.confirm} invalid={!!regErrors.confirm} />
          <small className="error form-error" role="alert">{regErrors.form}</small>
          <button type="submit" className="submit-btn" disabled={!BACKEND_OK || busy === 'register'}>{busy === 'register' ? 'Aguarde...' : 'Criar conta'}</button>
          <p className="auth-hint">Ao criar a conta você concorda com a <a href="#privacidade">Política de Privacidade</a>.</p>
        </form>

        <p className="auth-hint auth-legal"><a href="#privacidade">Política de Privacidade</a></p>

        {/* ESQUECI A SENHA */}
        <form id="form-forgot" ref={forgotForm} className="auth-form" noValidate hidden={tab !== 'forgot'} onSubmit={onForgot}>
          <p className="auth-hint">Informe o e-mail da conta. Enviaremos um link para criar uma nova senha.</p>
          <TextField id="forgot-email" name="email" type="email" autoComplete="email" placeholder="voce@email.com" label="E-mail" error={forgotError} invalid={!!forgotError} />
          <button type="submit" className="submit-btn" disabled={!BACKEND_OK || busy === 'forgot'}>{busy === 'forgot' ? 'Aguarde...' : 'Enviar link'}</button>
          <button type="button" className="link-btn" id="forgot-voltar" onClick={() => showTab('login')}>Voltar para entrar</button>
        </form>
      </div>
    </main>
  );
}
