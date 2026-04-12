// movimientos.js - frontend logic para CRUD de movimientos
let movimientoEditando = null;
let categorias = [];
let proveedores = [];

const form = document.getElementById('formMovimiento');
const titulo = document.getElementById('titulo');
const btnSubmit = document.getElementById('btnSubmit');
const btnReset = document.getElementById('btnReset');
const respuesta = document.getElementById('respuesta');
const buscador = document.getElementById('buscador');
const cuerpoMovimientos = document.getElementById('cuerpoMovimientos');
const inputId = document.getElementById('id_movimiento');
const selectCategoria = document.getElementById('categoria_id');
const selectProveedor = document.getElementById('proveedor_id');
const selectClienteForm = document.getElementById('clientes_id');

document.addEventListener('DOMContentLoaded', () => {
    cargarCategorias();
    cargarProveedores();
    cargarClientes().then(() => {
        cargarMovimientos();
    });
    if (form) form.addEventListener('submit', function(e){ e.preventDefault(); guardarMovimiento(); });
    if (buscador) buscador.addEventListener('input', filtrarTabla);
    if (btnReset) btnReset.addEventListener('click', resetForm);
});

function cargarCategorias(){
    fetch(CRM_API.endpoint('categorias.php', 'accion=listar'))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            categorias = data.categorias || [];
            selectCategoria.innerHTML = '<option value="">Seleccione categoría</option>';
            categorias.forEach(c => {
                const opt = document.createElement('option');
                opt.value = c.id_categoria;
                opt.textContent = c.nombre + ' (' + c.tipo + ')';
                selectCategoria.appendChild(opt);
            });
        }
    })
    .catch(err=>console.error(err));
}

function cargarClientes(){
    return fetch(CRM_API.endpoint('clientes.php', 'accion=listar'))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            const clientes = data.clientes || [];
            if (selectClienteForm) {
                selectClienteForm.innerHTML = '<option value="">Seleccione cliente (opcional)</option>';
                clientes.forEach(c => {
                    const opt = document.createElement('option');
                    opt.value = c.id_cliente;
                    opt.textContent = c.nombre;
                    selectClienteForm.appendChild(opt);
                });
            }
            // si se abrió la página con cliente_id en la URL, seleccionar y ocultar el select
            try {
                const params = new URLSearchParams(window.location.search);
                const clienteIdFromUrl = params.get('cliente_id');
                if (clienteIdFromUrl && selectClienteForm) {
                    // esperar que las opciones estén cargadas
                    selectClienteForm.value = clienteIdFromUrl;
                    // mostrar nombre en lugar del select
                    const cont = document.getElementById('cliente_display_container');
                    if (cont) {
                        const clienteObj = clientes.find(x => String(x.id_cliente) === String(clienteIdFromUrl));
                        const nombre = clienteObj ? clienteObj.nombre : ('Cliente ' + clienteIdFromUrl);
                        cont.innerHTML = '<div class="cliente-display-chip">Cliente: <strong>' + escapeHtml(nombre) + '</strong></div>';
                        // agregar input hidden con id 'clientes_id' para que el formulario lo recoja
                        const hidden = document.createElement('input');
                        hidden.type = 'hidden'; hidden.id = 'clientes_id'; hidden.name = 'clientes_id'; hidden.value = clienteIdFromUrl;
                        cont.appendChild(hidden);
                    }
                }
            } catch(e) { console.error(e); }
            // no usamos select de filtro en esta vista; solo el select del formulario o el hidden
        }
        return data;
    })
    .catch(err=>{ console.error(err); return {estado:'error'}; });
}

function cargarProveedores(){
    fetch(CRM_API.endpoint('proveedor.php', 'accion=listar'))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            proveedores = data.proveedores || [];
            selectProveedor.innerHTML = '<option value="">Seleccione proveedor (opcional)</option>';
            proveedores.forEach(p => {
                const opt = document.createElement('option');
                opt.value = p.id_proveedor;
                opt.textContent = p.nombre;
                selectProveedor.appendChild(opt);
            });
        }
    })
    .catch(err=>console.error(err));
}

function cargarMovimientos(){
    let url = CRM_API.endpoint('movimientos.php', 'accion=listar');
    try {
        const params = new URLSearchParams(window.location.search);
        const clienteIdFromUrl = params.get('cliente_id');
        if (clienteIdFromUrl) url += '&cliente_id=' + encodeURIComponent(clienteIdFromUrl);
    } catch(e) { /* ignore */ }
    fetch(url)
    .then(r=>r.json())
    .then(data=>{
        cuerpoMovimientos.innerHTML = '';
        if (data.estado === 'ok'){
            const lista = data.movimientos || [];
            // preferir totales calculados en servidor si están disponibles
            let totalIngresos = 0, totalEgresos = 0;
            if (data.totales) {
                totalIngresos = parseFloat(data.totales.totalIngresos) || 0;
                totalEgresos = parseFloat(data.totales.totalEgresos) || 0;
            }
            if (lista.length === 0) {
                cuerpoMovimientos.innerHTML = '<tr><td colspan="8" style="text-align:center;">No hay movimientos</td></tr>';
                calcularTotales([]);
                return;
            }
            // si no vinieron totales desde el servidor, calculamos localmente
            lista.forEach(m => {
                const tr = document.createElement('tr');
                const catNombre = m.categoria_nombre || 'N/A';
                const provNombre = m.proveedor_nombre || 'N/A';
                const monto = parseFloat(m.monto) || 0;
                const rowId = (m.id_movimiento !== undefined && m.id_movimiento !== null) ? m.id_movimiento : (m.id !== undefined ? m.id : '');
                
                if (!data.totales) {
                    if (m.tipo === 'ingreso') totalIngresos += monto;
                    else totalEgresos += monto;
                }
                
                tr.innerHTML = `
                    <td>${rowId}</td>
                    <td>${m.tipo === 'ingreso' ? '<span class="badge badge-success">Ingreso</span>' : '<span class="badge badge-danger">Egreso</span>'}</td>
                    <td>$ ${monto.toFixed(2)}</td>
                    <td>${m.fecha}</td>
                    <td>${escapeHtml(catNombre)}</td>
                    <td>${escapeHtml(provNombre)}</td>
                    <td>${escapeHtml(m.descripcion || '')}</td>
                    <td class="acciones-cell">
                        <div class="acciones-wrap">
                            <button class="btn btn-sm btn-info" onclick="editarMovimiento(${rowId})">Editar</button>
                            <button class="btn btn-sm btn-danger" onclick="eliminarMovimiento(${rowId})">Eliminar</button>
                        </div>
                    </td>
                `;
                cuerpoMovimientos.appendChild(tr);
            });
            
            document.getElementById('totalIngresos').textContent = totalIngresos.toFixed(2);
            document.getElementById('totalEgresos').textContent = totalEgresos.toFixed(2);
            document.getElementById('totalSaldo').textContent = (totalIngresos - totalEgresos).toFixed(2);
        } else {
            cuerpoMovimientos.innerHTML = '<tr><td colspan="8" style="text-align:center;">Error al cargar</td></tr>';
        }
    })
    .catch(err=>{
        console.error(err);
        cuerpoMovimientos.innerHTML = '<tr><td colspan="8" style="text-align:center;">Error al cargar</td></tr>';
    });
}

function guardarMovimiento(){
    const id = inputId ? inputId.value : '';
    const tipo = document.getElementById('tipo').value.trim();
    const monto = document.getElementById('monto').value.trim();
    const fecha = document.getElementById('fecha').value.trim();
    const categoria_id = document.getElementById('categoria_id').value.trim();
    const proveedor_id = document.getElementById('proveedor_id').value.trim();
    const clientes_id = document.getElementById('clientes_id') ? document.getElementById('clientes_id').value.trim() : '';
    const descripcion = document.getElementById('descripcion').value.trim();

    if (tipo === '') { mostrarRespuesta('El tipo es obligatorio', false); return; }
    if (monto === '' || parseFloat(monto) <= 0) { mostrarRespuesta('El monto debe ser mayor a 0', false); return; }
    if (fecha === '') { mostrarRespuesta('La fecha es obligatoria', false); return; }
    if (categoria_id === '') { mostrarRespuesta('La categoría es obligatoria', false); return; }

    const payload = { tipo, monto: parseFloat(monto), fecha, categoria_id: parseInt(categoria_id), descripcion: descripcion || null };
    if (proveedor_id !== '') payload.proveedor_id = parseInt(proveedor_id);
    if (clientes_id !== '') payload.clientes_id = parseInt(clientes_id);
    
    const accion = id ? 'actualizar' : 'crear';
    if (id) payload.id_movimiento = parseInt(id, 10);

    fetch(CRM_API.endpoint('movimientos.php', 'accion=' + accion), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            mostrarRespuesta(data.mensaje, true);
            form.reset();
            resetForm();
            cargarMovimientos();
            if (data.id) highlightRow(data.id);
        } else mostrarRespuesta(data.mensaje || 'Error', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al guardar', false); });
}

function editarMovimiento(id){
    fetch(CRM_API.endpoint('movimientos.php', 'accion=obtener&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            const m = data.movimiento || {};
            inputId.value = m.id_movimiento || '';
            document.getElementById('tipo').value = m.tipo || '';
            document.getElementById('monto').value = m.monto || '';
            document.getElementById('fecha').value = m.fecha || '';
            document.getElementById('categoria_id').value = m.categoria_id || '';
            document.getElementById('proveedor_id').value = m.proveedor_id || '';
            if (document.getElementById('clientes_id') && m.clientes_id !== undefined && m.clientes_id !== null) {
                document.getElementById('clientes_id').value = m.clientes_id;
            }
            document.getElementById('descripcion').value = m.descripcion || '';
            if (titulo) titulo.textContent = 'Editar Movimiento';
            btnSubmit.textContent = 'Actualizar Movimiento';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else mostrarRespuesta(data.mensaje || 'Movimiento no encontrado', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al cargar', false); });
}

function eliminarMovimiento(id){
    if (!confirm('¿Eliminar movimiento?')) return;
    fetch(CRM_API.endpoint('movimientos.php', 'accion=eliminar&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            mostrarRespuesta(data.mensaje, true);
            cargarMovimientos();
        } else mostrarRespuesta(data.mensaje || 'Error al eliminar', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al eliminar', false); });
}

function filtrarTabla(){
    const q = buscador ? buscador.value.toLowerCase() : '';
    document.querySelectorAll('#cuerpoMovimientos tr').forEach(tr => {
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? '' : 'none';
    });
}

function mostrarRespuesta(msg, ok){
    if (!respuesta) return;
    respuesta.textContent = msg;
    respuesta.className = ok ? 'alert alert-success' : 'alert alert-danger';
    respuesta.style.display = 'block';
    setTimeout(()=>{ respuesta.textContent = ''; respuesta.className = 'alert'; respuesta.style.display = 'none'; }, 3500);
}

function resetForm(){
    movimientoEditando = null;
    if (inputId) inputId.value = '';
    if (form) form.reset();
    if (titulo) titulo.textContent = 'Registrar Movimiento';
    if (btnSubmit) btnSubmit.textContent = 'Registrar Movimiento';
}

function highlightRow(id_movimiento){
    const filas = document.querySelectorAll('#cuerpoMovimientos tr');
    filas.forEach(f => {
        if (f.firstElementChild && f.firstElementChild.textContent == id_movimiento) {
            f.classList.add('highlight');
            f.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(()=>f.classList.remove('highlight'), 3000);
        }
    });
}

function escapeHtml(str){ if (!str) return ''; return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }

function calcularTotales(movimientos){
    let totalIngresos = 0, totalEgresos = 0;
    movimientos.forEach(m => {
        const monto = parseFloat(m.monto) || 0;
        if (m.tipo === 'ingreso') totalIngresos += monto;
        else totalEgresos += monto;
    });
    document.getElementById('totalIngresos').textContent = totalIngresos.toFixed(2);
    document.getElementById('totalEgresos').textContent = totalEgresos.toFixed(2);
    document.getElementById('totalSaldo').textContent = (totalIngresos - totalEgresos).toFixed(2);
}
