// src/hooks/useInactivityLogout.js
import { useEffect } from 'react';
import Swal from 'sweetalert2';
import { useAuth } from '../context/AuthContext';
import { goToLogin } from '../utils/appNavigation';

// ✅ Minutos de inactividad desde .env (default 540 = 9 h si falta o es inválido)
const MINUTOS_CONFIG = parseFloat(import.meta.env.VITE_INACTIVITY_MINUTES);
const MINUTOS = Number.isFinite(MINUTOS_CONFIG) && MINUTOS_CONFIG > 0 ? MINUTOS_CONFIG : 540;
const LIMITE_MS = MINUTOS * 60 * 1000;

const INTERVALO_CHEQUEO_MS = 5000;      // revisa cada 5 s (por timestamp, no por conteo: soporta sleep del PC)
const THROTTLE_ACTIVIDAD_MS = 1000;     // escribe en localStorage como máximo 1 vez por segundo
const CLAVE_LS_ACTIVIDAD = 'sintecrom_ultima_actividad';

// ✅ Solo actividad REAL del usuario. Los fetch de auto-refresh NO entran acá.
const EVENTOS_ACTIVIDAD = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel', 'scroll', 'click'];
const OPCIONES_EVENTO = { passive: true, capture: true }; // capture: true para captar también scroll de tablas/modales

const useInactivityLogout = () => {
    const { token } = useAuth();

    useEffect(() => {
        if (!token) return; // sin sesión no hay timer (login / change-password quedan afuera)

        let ultimaActividad = Date.now();
        let ultimaEscritura = 0;
        let yaCerrada = false;

        localStorage.setItem(CLAVE_LS_ACTIVIDAD, String(ultimaActividad));

        const marcarActividad = () => {
            ultimaActividad = Date.now();
            if (ultimaActividad - ultimaEscritura >= THROTTLE_ACTIVIDAD_MS) {
                ultimaEscritura = ultimaActividad;
                localStorage.setItem(CLAVE_LS_ACTIVIDAD, String(ultimaActividad));
            }
        };

        const cerrarPorInactividad = () => {
            if (yaCerrada) return;
            yaCerrada = true;
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            Swal.fire({
                title: 'Sesión cerrada por inactividad',
                text: `Pasaron ${MINUTOS} minuto(s) sin actividad. Por seguridad, iniciá sesión nuevamente.`,
                icon: 'info',
                confirmButtonText: 'Ok'
            }).then(() => {
                goToLogin(); // ✅ respeta el basename (router o fallback duro)
            });
        };

        const revisar = () => {
            if (yaCerrada) return;
            if (!localStorage.getItem('token')) return; // sesión ya cerrada por 401 o logout manual
            // ✅ toma la marca más reciente entre esta pestaña y las demás (localStorage compartido)
            const marcaCompartida = parseInt(localStorage.getItem(CLAVE_LS_ACTIVIDAD) || '0', 10);
            const ultima = Math.max(ultimaActividad, marcaCompartida);
            if (Date.now() - ultima >= LIMITE_MS) cerrarPorInactividad();
        };

        const alVolverVisible = () => { if (!document.hidden) revisar(); };

        const alCambiarStorage = (e) => {
            // Otra pestaña cerró la sesión (401 o inactividad): esta la acompaña sin Swal
            if (e.key === 'token' && !e.newValue) {
                yaCerrada = true;
                goToLogin();
            }
        };

        EVENTOS_ACTIVIDAD.forEach(ev => window.addEventListener(ev, marcarActividad, OPCIONES_EVENTO));
        document.addEventListener('visibilitychange', alVolverVisible);
        window.addEventListener('storage', alCambiarStorage);
        const intervalo = setInterval(revisar, INTERVALO_CHEQUEO_MS);

        return () => {
            EVENTOS_ACTIVIDAD.forEach(ev => window.removeEventListener(ev, marcarActividad, OPCIONES_EVENTO));
            document.removeEventListener('visibilitychange', alVolverVisible);
            window.removeEventListener('storage', alCambiarStorage);
            clearInterval(intervalo);
        };
    }, [token]);
};

export default useInactivityLogout;