(function () {
    const form = document.getElementById('loginForm');
    const message = document.getElementById('loginMessage');

    if (!form) return;

    form.addEventListener('submit', function (event) {
        event.preventDefault();

        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        if (!window.CRMAuth || typeof window.CRMAuth.login !== 'function') {
            message.textContent = 'No se pudo iniciar sesión en este momento';
            message.classList.remove('success');
            return;
        }

        const result = window.CRMAuth.login(username, password);
        if (!result.ok) {
            message.textContent = result.message;
            message.classList.remove('success');
            return;
        }

        message.textContent = 'Acceso correcto. Redirigiendo...';
        message.classList.add('success');
        window.location.href = result.redirectTo;
    });
})();
