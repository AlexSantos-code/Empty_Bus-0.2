import { useData } from '../lib/DataContext.jsx';

/** Aviso enquanto as linhas reais carregam (ou se o download falhar). Não mostra nada quando já está pronto. */
export default function LoadState() {
  const { status, retry } = useData();
  if (status === 'ready') return null;
  if (status === 'error') {
    return (
      <div className="load-state" role="alert">
        <p>Não foi possível carregar as linhas. Verifique a conexão.</p>
        <button type="button" className="load-retry" onClick={retry}>Tentar de novo</button>
      </div>
    );
  }
  return <p className="load-state" role="status" aria-live="polite"><i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Carregando linhas…</p>;
}
