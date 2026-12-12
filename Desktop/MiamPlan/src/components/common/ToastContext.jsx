import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'
import './toast.css'
const ToastContext = createContext(null)
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const showToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`
    setItems(current => [...current, { id, message, type }])
    window.setTimeout(() => setItems(current => current.filter(item => item.id !== id)), 3500)
  }, [])
  const dismiss = id => setItems(current => current.filter(item => item.id !== id))
  const value = useMemo(() => ({ showToast }), [showToast])
  return <ToastContext.Provider value={value}>{children}<div className="mp-toast-stack" aria-live="polite">{items.map(item => <div className={`mp-global-toast mp-global-toast--${item.type}`} key={item.id}><span>{item.message}</span><button type="button" aria-label="Fermer" onClick={() => dismiss(item.id)}>×</button></div>)}</div></ToastContext.Provider>
}
export function useToast() { const value = useContext(ToastContext); return value || { showToast: () => {} } }
