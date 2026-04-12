console.log('Theme.js cargado');

const ThemeManager = {
    STORAGE_KEY: 'crm-theme',
    
    init() {
        console.log('Inicializando ThemeManager');
        this.loadTheme();
        const btn = document.getElementById('theme-toggle');
        if (btn) {
            console.log('Botón encontrado, agregando listener');
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggle();
            });
        } else {
            console.log('Botón theme-toggle NO encontrado');
        }
    },
    
    loadTheme() {
        const saved = localStorage.getItem(this.STORAGE_KEY);
        const systemDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        const isDark = saved ? saved === 'dark' : systemDark;
        
        console.log('Tema guardado:', saved, 'Sistema oscuro:', systemDark, 'Aplicar oscuro:', isDark);
        this.setTheme(isDark);
    },
    
    toggle() {
        console.log('Toggle activado');
        const isDark = document.body.classList.contains('dark-mode');
        this.setTheme(!isDark);
    },
    
    setTheme(isDark) {
        console.log('Aplicar tema - Dark mode:', isDark);
        
        if (isDark) {
            document.body.classList.add('dark-mode');
            localStorage.setItem(this.STORAGE_KEY, 'dark');
        } else {
            document.body.classList.remove('dark-mode');
            localStorage.setItem(this.STORAGE_KEY, 'light');
        }
        const btn = document.getElementById('theme-toggle');
        if (btn) {
            const icon = btn.querySelector('i');
            if (icon) {
                icon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
                btn.title = isDark ? 'Modo claro' : 'Modo oscuro';
                console.log('Icono actualizado a:', isDark ? 'sun' : 'moon');
            }
        }
    }
};

// Inicializar inmediatamente
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        console.log('DOM listo, inicializando');
        ThemeManager.init();
    });
} else {
    console.log('DOM ya listo, inicializando');
    ThemeManager.init();
}
