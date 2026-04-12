(function(){
    let charts = {};
    let dashboardData = { clientes: [], movimientos: [], totales: {} };

    function qs(sel, ctx=document) { return ctx.querySelector(sel); }
    function qsa(sel, ctx=document) { return Array.from(ctx.querySelectorAll(sel)); }

    async function fetchJSON(url){
        try {
            const res = await fetch(url);
            if(!res.ok) throw new Error('Network response was not ok');
            return await res.json();
        } catch(err) {
            console.error('Fetch error:', err);
            return null;
        }
    }

    function setGreeting() {
        const hour = new Date().getHours();
        const greetingEl = qs('#greeting-text');
        if(greetingEl) {
            let greeting = '¡Buen día';
            if(hour >= 12 && hour < 18) greeting = '¡Buenas tardes';
            else if(hour >= 18) greeting = '¡Buenas noches';
            greetingEl.textContent = greeting + ', Carlos Hernandez!';
        }
    }

    function formatCurrency(num) {
        return '$' + Number(num).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }

    function escapeHtml(text) {
        if(!text) return '';
        const map = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    async function loadDashboard(){
        try {
            setGreeting();

            const [cRes, pRes, mRes] = await Promise.all([
                fetchJSON(CRM_API.endpoint('clientes.php', 'accion=listar')),
                fetchJSON(CRM_API.endpoint('proveedor.php', 'accion=listar')),
                fetchJSON(CRM_API.endpoint('movimientos.php', 'accion=listar'))
            ]);

            const clientes = (cRes && cRes.estado === 'ok') ? cRes.clientes : [];
            const movimientos = (mRes && mRes.estado === 'ok') ? (mRes.movimientos || []) : [];
            const totales = (mRes && mRes.estado === 'ok') ? (mRes.totales || {}) : {};
            dashboardData = { clientes, movimientos, totales };
            refreshDashboardByPeriod();
            initQuickNavigation();

        } catch(err) {
            console.error('Error cargando dashboard:', err);
        }
    }

    function getDaysFromSelector() {
        const period = qs('#period-select');
        const days = parseInt(period ? period.value : '30', 10);
        return Number.isFinite(days) ? days : 30;
    }

    function isWithinDays(dateValue, days) {
        if (!dateValue) return false;
        const date = new Date(dateValue);
        if (Number.isNaN(date.getTime())) return false;
        const now = new Date();
        const diff = now - date;
        return diff >= 0 && diff <= days * 24 * 60 * 60 * 1000;
    }

    function refreshDashboardByPeriod() {
        const days = getDaysFromSelector();
        const movimientosFiltrados = dashboardData.movimientos.filter(m => isWithinDays(m.fecha || m.fecha_registro, days));
        const clientesFiltrados = dashboardData.clientes.filter(c => isWithinDays(c.fecha_registro, days));

        const totalesFiltrados = movimientosFiltrados.reduce((acc, m) => {
            const monto = parseFloat(m.monto) || 0;
            if ((m.tipo || '').toLowerCase() === 'ingreso') acc.totalIngresos += monto;
            else acc.totalEgresos += monto;
            return acc;
        }, { totalIngresos: 0, totalEgresos: 0 });

        updateStats(clientesFiltrados, movimientosFiltrados, totalesFiltrados);
        renderCharts(movimientosFiltrados);
        populateTables(clientesFiltrados, movimientosFiltrados);
    }

    function initQuickNavigation() {
        qsa('.stat-card[data-link]').forEach(card => {
            if (card.dataset.bound === '1') return;
            card.dataset.bound = '1';
            card.addEventListener('click', () => {
                const link = card.getAttribute('data-link');
                if (link) window.location.href = link;
            });
        });
    }

    function updateStats(clientes, movimientos, totales) {
        const ingresos = parseFloat(totales.totalIngresos || 0);
        const egresos = parseFloat(totales.totalEgresos || 0);
        
        const clientesRecientes = clientes.length;

        const facturasVencidas = movimientos.filter(m => {
            if(m.estado === 'pagado' || m.estado === 'completado') return false;
            if(!m.fecha) return false;
            const diff = new Date() - new Date(m.fecha);
            return diff > 30 * 24 * 60 * 60 * 1000; 
        }).length;

        // Actualizar valores
        const el = (id, val) => {
            const e = qs(id);
            if(e) e.textContent = val;
        };

        el('#stat-ingresos', formatCurrency(ingresos));
        el('#stat-totales', formatCurrency(ingresos + egresos));
        el('#stat-facturas', formatCurrency(ingresos * 0.3)); // Facturas pendientes (aproximado)
        el('#stat-clientes', clientesRecientes);

        // Impuestos
        el('#tax-ivf', formatCurrency(ingresos * 0.21));
        el('#tax-variation', '-5%');
    }

    function renderCharts(movimientos) {
        // Agrupar movimientos por fecha
        const mapIngreso = new Map();
        const mapEgreso = new Map();

        movimientos.forEach(m => {
            const fecha = (m.fecha || m.fecha_registro || '').slice(0, 10);
            if(!fecha) return;
            const tipo = (m.tipo || '').toLowerCase();
            const monto = parseFloat(m.monto) || 0;

            if(tipo === 'ingreso') {
                mapIngreso.set(fecha, (mapIngreso.get(fecha) || 0) + monto);
            } else {
                mapEgreso.set(fecha, (mapEgreso.get(fecha) || 0) + monto);
            }
        });

        // Obtener últimas 6 fechas
        let allDates = Array.from(new Set([...mapIngreso.keys(), ...mapEgreso.keys()])).sort().reverse().slice(0, 6).reverse();
        if(allDates.length === 0) {
            // Crear últimos 6 días
            for(let i = 5; i >= 0; i--) {
                const d = new Date();
                d.setDate(d.getDate() - i);
                allDates.push(d.toISOString().slice(0, 10));
            }
        }

        const ingresos = allDates.map(d => parseFloat((mapIngreso.get(d) || 0).toFixed(2)));
        const egresos = allDates.map(d => parseFloat((mapEgreso.get(d) || 0).toFixed(2)));

        // Formatear labels (solo mes-día)
        const labels = allDates.map(d => {
            const date = new Date(d + 'T00:00:00');
            return date.toLocaleDateString('es-ES', { month: 'short', day: 'numeric' });
        });

        renderLineChart(labels, ingresos, egresos);
    }

    function renderLineChart(labels, ingresos, egresos) {
        const canvas = qs('#chart-financiero');
        if(!canvas) return;

        if(charts.financiero) charts.financiero.destroy();

        const ctx = canvas.getContext('2d');
        charts.financiero = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Ingresos',
                        data: ingresos,
                        borderColor: '#3b82f6',
                        backgroundColor: 'transparent',
                        borderWidth: 3,
                        fill: false,
                        tension: 0.3,
                        pointBackgroundColor: '#3b82f6',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    },
                    {
                        label: 'Egresos',
                        data: egresos,
                        borderColor: '#10b981',
                        backgroundColor: 'transparent',
                        borderWidth: 3,
                        fill: false,
                        tension: 0.3,
                        pointBackgroundColor: '#10b981',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            usePointStyle: true,
                            padding: 20,
                            font: { size: 12, weight: 600 }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        stacked: false,
                        grid: { color: 'rgba(0,0,0,0.05)' },
                        ticks: { callback: v => '$' + v }
                    },
                    x: {
                        grid: { display: false }
                    }
                }
            }
        });
    }

    function populateTables(clientes, movimientos) {
        // Tabla de facturas vencidas
        const invoicesTbody = qs('#invoices-tbody');
        if(invoicesTbody) {
            const vencidas = movimientos
                .filter(m => m.estado !== 'pagado' && m.estado !== 'completado' && m.fecha)
                .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
                .slice(0, 5);

            if(vencidas.length === 0) {
                invoicesTbody.innerHTML = '<tr><td colspan="4" class="text-center">No hay facturas pendientes</td></tr>';
            } else {
                invoicesTbody.innerHTML = vencidas.map(m => {
                    const estado = (m.estado || 'pendiente').toLowerCase();
                    
                    return `<tr>
                        <td><strong>${escapeHtml(m.cliente_nombre || 'Sin cliente')}</strong></td>
                        <td>${m.fecha || '-'}</td>
                        <td>${formatCurrency(m.monto || 0)}</td>
                        <td><span style="color: ${estado === 'vencida' ? '#ef4444' : '#f59e0b'}; font-size: 11px; font-weight: 600;">${estado.toUpperCase()}</span></td>
                    </tr>`;
                }).join('');
            }
        }

        // Tabla de clientes recientes
        const clientsTbody = qs('#clients-tbody');
        if(clientsTbody) {
            const recientes = clientes
                .filter(c => c.fecha_registro)
                .sort((a, b) => new Date(b.fecha_registro) - new Date(a.fecha_registro))
                .slice(0, 5);

            if(recientes.length === 0) {
                clientsTbody.innerHTML = '<tr><td colspan="3" class="text-center">No hay clientes recientes</td></tr>';
            } else {
                clientsTbody.innerHTML = recientes.map(c => {
                    return `<tr>
                        <td><strong>${escapeHtml(c.nombre || '-')}</strong></td>
                        <td>${c.fecha_registro || '-'}</td>
                        <td>${escapeHtml(c.telefono || '-')}</td>
                    </tr>`;
                }).join('');
            }
        }
    }

    // Cargar al hacer load de DOM
    document.addEventListener('DOMContentLoaded', () => {
        const period = qs('#period-select');
        if (period) period.addEventListener('change', refreshDashboardByPeriod);
        loadDashboard();
    });

})();
