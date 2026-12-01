// src/utils/appNavigation.js
let navigateFn = null;
let ultimaRedireccion = 0;

// Lo registra el bridge que vive DENTRO del BrowserRouter (ver main.jsx)
export const registerAppNavigate = (fn) => {
    navigateFn = fn;
};

// Redirección dura que SÍ respeta VITE_PUBLIC_BASE_PATH (fallback)
export const hardRedirectToLogin = () => {
    const base = (import.meta.env.VITE_PUBLIC_BASE_PATH || '').replace(/\/+$/, '');
    window.location.assign(`${base}/login`);
};

// Redirección al login por sesión expirada:
// 1º intenta con React Router (SPA, sin recargar); si no hay router, fallback duro.
export const goToLogin = () => {
    const ahora = Date.now();
    if (ahora - ultimaRedireccion < 2000) return; // ⛔ varios 401 simultáneos: una sola redirección
    ultimaRedireccion = ahora;

    localStorage.removeItem('token');
    if (navigateFn) navigateFn('/login', { replace: true });
    else hardRedirectToLogin();
};