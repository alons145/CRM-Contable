(function () {
    const STORAGE_KEY = 'crmSession';
    const USERS = [
        { username: 'contador', password: 'conta123', role: 'contador', name: 'Usuario Contador' },
        { username: 'operador', password: 'opera123', role: 'operativo', name: 'Usuario Operativo' }
    ];

    function getCurrentPage() {
        const parts = window.location.pathname.split('/');
        return (parts[parts.length - 1] || 'index.html').toLowerCase();
    }

    function parseSession() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const session = JSON.parse(raw);
            if (!session || !session.role || !session.username) return null;
            return session;
        } catch (error) {
            return null;
        }
    }

    function saveSession(session) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }

    function clearSession() {
        localStorage.removeItem(STORAGE_KEY);
    }

    function routeForRole(role) {
        return role === 'contador' ? 'contador.html' : 'index.html';
    }

    function navigateTo(url) {
        if (getCurrentPage() === url.toLowerCase()) return;
        window.location.href = url;
    }

    function shouldProtect(page) {
        return page !== 'login.html';
    }

    function guardByRole(session, page) {
        if (session.role !== 'contador' && page === 'contador.html') {
            navigateTo('index.html');
            return false;
        }
        return true;
    }

    function hideContadorLinksForOperativo(role) {
        if (role === 'contador') return;
        document.querySelectorAll('a[href="contador.html"], [data-role="contador"]').forEach(el => {
            el.style.display = 'none';
        });
    }

    function injectLogoutButton() {
        const container = document.querySelector('.top-bar-right');
        if (!container) return;
        if (document.getElementById('btnLogout')) return;

        const btn = document.createElement('button');
        btn.id = 'btnLogout';
        btn.className = 'icon-btn';
        btn.title = 'Cerrar sesión';
        btn.innerHTML = '<i class="fas fa-sign-out-alt"></i>';
        btn.addEventListener('click', () => {
            clearSession();
            navigateTo('login.html');
        });

        container.insertBefore(btn, container.firstChild);
    }

    function applyAuthUI() {
        const session = parseSession();
        if (!session) return;
        hideContadorLinksForOperativo(session.role);
        injectLogoutButton();
    }

    function validateCredentials(username, password) {
        return USERS.find(u => u.username === username && u.password === password) || null;
    }

    function login(username, password) {
        const user = validateCredentials(String(username || '').trim(), String(password || '').trim());
        if (!user) {
            return { ok: false, message: 'Credenciales inválidas' };
        }

        const session = {
            username: user.username,
            name: user.name,
            role: user.role,
            loginAt: new Date().toISOString()
        };
        saveSession(session);
        return { ok: true, session: session, redirectTo: routeForRole(session.role) };
    }

    function logout() {
        clearSession();
        navigateTo('login.html');
    }

    function getSession() {
        return parseSession();
    }

    function guard() {
        const page = getCurrentPage();
        const session = parseSession();

        if (page === 'login.html') {
            if (session) navigateTo(routeForRole(session.role));
            return;
        }

        if (shouldProtect(page) && !session) {
            navigateTo('login.html');
            return;
        }

        if (session) guardByRole(session, page);
    }

    window.CRMAuth = {
        login: login,
        logout: logout,
        getSession: getSession,
        guard: guard,
        applyAuthUI: applyAuthUI,
        routeForRole: routeForRole
    };

    guard();
    document.addEventListener('DOMContentLoaded', applyAuthUI);
})();
