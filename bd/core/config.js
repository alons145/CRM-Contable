(function () {
    const apiBase = new URL('./Conexion/', window.location.href).toString().replace(/\/$/, '');

    window.CRM_CONFIG = window.CRM_CONFIG || {};
    window.CRM_CONFIG.API_BASE = apiBase;

    window.CRM_API = window.CRM_API || {
        base: apiBase,
        endpoint(file, query = '') {
            const suffix = query ? (query.startsWith('?') ? query : '?' + query) : '';
            return this.base + '/' + file + suffix;
        }
    };
})();