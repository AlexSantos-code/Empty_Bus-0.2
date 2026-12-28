import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Aviso curto na parte de baixo da tela. Duas variantes, como na v0.2:
 *  - "cf" (Configurações/Perfil): id "cf-toast", 2,8 s
 *  - "map" (Mapa): id "toast", 3 s, mais acima por causa do painel inferior
 */
const BASE = {
  position: 'fixed', left: '50%', transform: 'translateX(-50%)', background: '#222', color: '#fff',
  padding: '10px 16px', borderRadius: '20px', fontSize: '14px', maxWidth: '90%', textAlign: 'center',
};
const VARIANTS = {
  cf: { id: 'cf-toast', style: { ...BASE, bottom: '40px', zIndex: 3000 }, ms: 2800 },
  map: { id: 'toast', style: { ...BASE, bottom: '110px', zIndex: 2000 }, ms: 3000 },
};

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null); // { text, variant }
  const timer = useRef();

  const hideToast = useCallback(() => {
    clearTimeout(timer.current);
    setToast(null);
  }, []);

  const showToast = useCallback((text, variant = 'cf') => {
    clearTimeout(timer.current);
    setToast({ text, variant });
    timer.current = setTimeout(() => setToast(null), VARIANTS[variant].ms);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({ showToast, hideToast }), [showToast, hideToast]);
  const v = toast && VARIANTS[toast.variant];
  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* a região lida pelo leitor de tela fica sempre montada (só o texto muda); o aviso visual é escondido dele para não ler duas vezes */}
      <div className="sr-only" role="status" aria-live="polite">{toast ? toast.text : ''}</div>
      {toast && (
        <div id={v.id} aria-hidden="true" style={v.style}>
          {toast.text}
        </div>
      )}
    </ToastContext.Provider>
  );
}
