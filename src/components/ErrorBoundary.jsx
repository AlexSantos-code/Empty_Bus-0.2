import { Component } from 'react';
import { logout } from '../lib/auth.js';

/**
 * Se qualquer tela falhar ao ser desenhada, mostra um aviso com saída em vez de deixar a página em branco.
 * Usa só o módulo auth.js (não depende de nenhum contexto do React, que pode ser justamente o que falhou).
 */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  reload = () => window.location.reload();

  signOut = () => {
    logout().finally(() => {
      window.location.hash = '#login';
      window.location.reload();
    });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="screen-erro" className="app-container error-screen" role="alert">
        <div className="error-card">
          <h1>Algo deu errado</h1>
          <p>Não foi possível mostrar esta tela. Tente recarregar. Se continuar, saia da conta e entre de novo.</p>
          <button type="button" className="submit-btn" id="erro-recarregar" onClick={this.reload}>Recarregar</button>
          <button type="button" className="error-secondary" id="erro-sair" onClick={this.signOut}>Sair da conta</button>
        </div>
      </main>
    );
  }
}
