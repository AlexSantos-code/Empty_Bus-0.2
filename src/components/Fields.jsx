import { useState } from 'react';

export function PasswordField({ id, name, autoComplete, placeholder, label, error, invalid }) {
  const [show, setShow] = useState(false);
  return (
    <div className={`field${invalid ? ' invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="password-wrap">
        <input type={show ? 'text' : 'password'} id={id} name={name} autoComplete={autoComplete} placeholder={placeholder} required aria-invalid={invalid ? 'true' : undefined} aria-describedby={error ? `${id}-erro` : undefined} />
        <button type="button" className="toggle-pass" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShow((s) => !s)}>
          <i className={show ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye'} aria-hidden="true"></i>
        </button>
      </div>
      <small className="error" id={`${id}-erro`}>{error}</small>
    </div>
  );
}

export function TextField({ id, name, type, autoComplete, placeholder, label, error, invalid, inputRef }) {
  return (
    <div className={`field${invalid ? ' invalid' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <input ref={inputRef} type={type} id={id} name={name} autoComplete={autoComplete} placeholder={placeholder} required aria-invalid={invalid ? 'true' : undefined} aria-describedby={error ? `${id}-erro` : undefined} />
      <small className="error" id={`${id}-erro`}>{error}</small>
    </div>
  );
}
