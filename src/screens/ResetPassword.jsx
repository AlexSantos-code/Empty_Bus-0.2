import { useRef, useState } from 'react';
import { PasswordField } from '../components/Fields.jsx';
import { useAuth } from '../lib/AuthContext.jsx';

/** Nova senha, depois do link de "esqueci minha senha" (aparece no lugar de qualquer outra tela). */
export default function ResetPassword() {
  const { setNewPassword, logout } = useAuth();
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const form = useRef();

  const onSubmit = async (e) => {
    e.preventDefault();
    const data = new FormData(form.current);
    setBusy(true);
    try {
      const result = await setNewPassword({ password: data.get('password'), confirm: data.get('confirm') });
      if (!result.ok) {
        setErrors({ [result.field || 'form']: result.error });
        if (result.field) form.current.querySelector(`[name="${result.field}"]`)?.focus();
        return;
      }
      setErrors({});
    } catch (err) {
      console.error(err);
      setErrors({ form: 'Ocorreu um erro inesperado. Tente novamente.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="screen-redefinir" className="app-container auth-screen">
      <header className="auth-header">
        <div className="auth-logo"><i className="fa-solid fa-bus" aria-hidden="true"></i></div>
        <h1>Nova senha</h1>
        <p>Escolha a nova senha da sua conta</p>
      </header>
      <div className="auth-card">
        <form id="form-redefinir" ref={form} className="auth-form" noValidate onSubmit={onSubmit}>
          <PasswordField id="new-password" name="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres, letras e números" label="Nova senha" error={errors.password} invalid={!!errors.password} />
          <PasswordField id="new-confirm" name="confirm" autoComplete="new-password" placeholder="Repita a senha" label="Confirmar senha" error={errors.confirm} invalid={!!errors.confirm} />
          <small className="error form-error" role="alert">{errors.form}</small>
          <button type="submit" className="submit-btn" disabled={busy}>{busy ? 'Aguarde...' : 'Salvar nova senha'}</button>
          <button type="button" className="link-btn" id="redefinir-cancelar" onClick={logout}>Cancelar e sair</button>
        </form>
      </div>
    </main>
  );
}
