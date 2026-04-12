(function(){
    const API_MOVIMIENTOS = CRM_API.endpoint('movimientos.php', 'accion=listar');

    const filtroMes = document.getElementById('filtroMes');
    const filtroTipo = document.getElementById('filtroTipo');
    const searchContable = document.getElementById('searchContable');
    const btnExportCSV = document.getElementById('btnExportCSV');
    const cuerpoContable = document.getElementById('cuerpoContable');

    let movimientos = [];

    function formatAmount(value) {
        return Number(value || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function parseDate(value) {
        if (!value) return null;
        const d = new Date(value);
        return Number.isNaN(d.getTime()) ? null : d;
    }

    function getMesKey(value) {
        const d = parseDate(value);
        if (!d) return '';
        const month = String(d.getMonth() + 1).padStart(2, '0');
        return d.getFullYear() + '-' + month;
    }

    function getMesLabel(key) {
        const [year, month] = key.split('-');
        const date = new Date(Number(year), Number(month) - 1, 1);
        return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function poblarMeses() {
        const meses = Array.from(new Set(movimientos.map(m => getMesKey(m.fecha)).filter(Boolean))).sort().reverse();
        filtroMes.innerHTML = '<option value="">Todos los meses</option>';
        meses.forEach(key => {
            const option = document.createElement('option');
            option.value = key;
            option.textContent = getMesLabel(key);
            filtroMes.appendChild(option);
        });
    }

    function filtrarMovimientos() {
        const mes = filtroMes.value;
        const tipo = filtroTipo.value;
        const q = (searchContable.value || '').toLowerCase().trim();

        return movimientos.filter(m => {
            if (mes && getMesKey(m.fecha) !== mes) return false;
            if (tipo && (m.tipo || '').toLowerCase() !== tipo) return false;
            if (!q) return true;

            const texto = [
                m.fecha,
                m.tipo,
                m.categoria_nombre,
                m.proveedor_nombre,
                m.descripcion,
                m.monto
            ].join(' ').toLowerCase();

            return texto.includes(q);
        });
    }

    function renderKPIs(lista) {
        let ingresos = 0;
        let egresos = 0;

        lista.forEach(m => {
            const monto = parseFloat(m.monto) || 0;
            if ((m.tipo || '').toLowerCase() === 'ingreso') ingresos += monto;
            else egresos += monto;
        });

        const resultado = ingresos - egresos;
        const indice = ingresos > 0 ? (egresos / ingresos) * 100 : 0;

        document.getElementById('kpiIngresos').textContent = formatAmount(ingresos);
        document.getElementById('kpiEgresos').textContent = formatAmount(egresos);
        document.getElementById('kpiResultado').textContent = formatAmount(resultado);
        document.getElementById('kpiIndice').textContent = indice.toFixed(1);
    }

    function renderLibro(lista) {
        cuerpoContable.innerHTML = '';
        if (lista.length === 0) {
            cuerpoContable.innerHTML = '<tr><td colspan="7" style="text-align:center;">Sin movimientos para los filtros seleccionados</td></tr>';
            return;
        }

        const ordenados = [...lista].sort((a, b) => {
            const da = parseDate(a.fecha);
            const db = parseDate(b.fecha);
            if (!da && !db) return 0;
            if (!da) return 1;
            if (!db) return -1;
            return da - db;
        });

        let saldo = 0;

        ordenados.forEach((m, index) => {
            const tipo = (m.tipo || '').toLowerCase();
            const monto = parseFloat(m.monto) || 0;
            const debe = tipo === 'egreso' ? monto : 0;
            const haber = tipo === 'ingreso' ? monto : 0;
            saldo += haber - debe;

            const cuenta = tipo === 'ingreso' ? 'Ingresos operativos' : 'Gastos operativos';
            const detalle = m.descripcion || m.categoria_nombre || 'Movimiento';
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${index + 1}</td>
                <td>${escapeHtml(m.fecha || '-')}</td>
                <td>${escapeHtml(detalle)}</td>
                <td>${cuenta}</td>
                <td>$ ${formatAmount(debe)}</td>
                <td>$ ${formatAmount(haber)}</td>
                <td class="${saldo < 0 ? 'negativo' : ''}">$ ${formatAmount(saldo)}</td>
            `;
            cuerpoContable.appendChild(tr);
        });
    }

    function exportCSV(lista) {
        if (lista.length === 0) return;

        const encabezado = ['Asiento', 'Fecha', 'Detalle', 'Cuenta', 'Debe', 'Haber', 'Saldo'];
        const filas = [encabezado.join(',')];

        const ordenados = [...lista].sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
        let saldo = 0;

        ordenados.forEach((m, index) => {
            const tipo = (m.tipo || '').toLowerCase();
            const monto = parseFloat(m.monto) || 0;
            const debe = tipo === 'egreso' ? monto : 0;
            const haber = tipo === 'ingreso' ? monto : 0;
            saldo += haber - debe;
            const cuenta = tipo === 'ingreso' ? 'Ingresos operativos' : 'Gastos operativos';
            const detalle = (m.descripcion || m.categoria_nombre || 'Movimiento').replace(/,/g, ' ');

            filas.push([
                index + 1,
                m.fecha || '-',
                detalle,
                cuenta,
                debe.toFixed(2),
                haber.toFixed(2),
                saldo.toFixed(2)
            ].join(','));
        });

        const blob = new Blob([filas.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'libro-diario.csv';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function render() {
        const lista = filtrarMovimientos();
        renderKPIs(lista);
        renderLibro(lista);
    }

    async function cargarMovimientos() {
        try {
            const response = await fetch(API_MOVIMIENTOS);
            const data = await response.json();
            if (data.estado !== 'ok') {
                cuerpoContable.innerHTML = '<tr><td colspan="7" style="text-align:center;">Error al cargar movimientos</td></tr>';
                return;
            }

            movimientos = data.movimientos || [];
            poblarMeses();
            render();
        } catch (error) {
            console.error(error);
            cuerpoContable.innerHTML = '<tr><td colspan="7" style="text-align:center;">Error al cargar movimientos</td></tr>';
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        filtroMes.addEventListener('change', render);
        filtroTipo.addEventListener('change', render);
        searchContable.addEventListener('input', render);
        btnExportCSV.addEventListener('click', () => exportCSV(filtrarMovimientos()));
        cargarMovimientos();
    });
})();
