// proveedor.js - frontend logic para CRUD de proveedores
let proveedorEditando = null;

const form = document.getElementById('formProveedor');
const titulo = document.getElementById('titulo') || document.querySelector('.form-card h3');
const btnSubmit = document.getElementById('btnSubmit');
const btnReset = document.getElementById('btnReset');
const respuesta = document.getElementById('respuesta');
const buscador = document.getElementById('buscador');
const cuerpoProveedores = document.getElementById('cuerpoProveedores');
const inputId = document.getElementById('id_proveedor');
const telefonoCodigo = document.getElementById('telefono_codigo');

const PHONE_PREFIX_CACHE_KEY = 'crm-phone-prefixes-v1';
const PHONE_PREFIX_CACHE_EXP_KEY = 'crm-phone-prefixes-exp-v1';
const PHONE_PREFIX_CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30;

document.addEventListener('DOMContentLoaded', () => {
    cargarPrefijosTelefonicos();
    cargarProveedores();
    if (form) form.addEventListener('submit', function(e){ e.preventDefault(); guardarProveedor(); });
    if (buscador) buscador.addEventListener('input', filtrarTabla);
    if (btnReset) btnReset.addEventListener('click', resetForm);
});

async function cargarPrefijosTelefonicos() {
    if (!telefonoCodigo) return;

    try {
        const cacheExp = Number(localStorage.getItem(PHONE_PREFIX_CACHE_EXP_KEY) || 0);
        const ahora = Date.now();

        if (cacheExp > ahora) {
            const cacheData = JSON.parse(localStorage.getItem(PHONE_PREFIX_CACHE_KEY) || '[]');
            if (Array.isArray(cacheData) && cacheData.length > 0) {
                renderOpcionesPrefijo(cacheData);
                return;
            }
        }

        const res = await fetch('https://restcountries.com/v3.1/all?fields=name,idd,cca2');
        if (!res.ok) throw new Error('No se pudo obtener prefijos desde API');

        const countries = await res.json();
        const opciones = normalizarPrefijos(countries);
        if (!opciones.length) throw new Error('API sin prefijos validos');

        renderOpcionesPrefijo(opciones);
        localStorage.setItem(PHONE_PREFIX_CACHE_KEY, JSON.stringify(opciones));
        localStorage.setItem(PHONE_PREFIX_CACHE_EXP_KEY, String(ahora + PHONE_PREFIX_CACHE_TTL_MS));
    } catch (err) {
        console.warn('Usando prefijos fallback:', err);
        renderOpcionesPrefijo(prefijosFallback());
    }
}

function normalizarPrefijos(countries) {
    if (!Array.isArray(countries)) return [];

    const seen = new Set();
    const opciones = [];

    countries.forEach(c => {
        const root = c?.idd?.root || '';
        const suffixes = Array.isArray(c?.idd?.suffixes) ? c.idd.suffixes : [];
        const code = (c?.cca2 || '').toUpperCase();

        if (!root || !suffixes.length) return;

        suffixes.forEach(s => {
            const valor = `${root}${s}`;
            if (!/^\+\d+$/.test(valor) || seen.has(valor)) return;
            seen.add(valor);

            opciones.push({
                value: valor,
                label: `${code || 'PAIS'} ${valor}`
            });
        });
    });

    opciones.sort((a, b) => a.label.localeCompare(b.label, 'es'));
    return opciones;
}

function prefijosFallback() {
    return [
        { value: '+51', label: 'PE +51' },
        { value: '+52', label: 'MX +52' },
        { value: '+54', label: 'AR +54' },
        { value: '+56', label: 'CL +56' },
        { value: '+57', label: 'CO +57' },
        { value: '+58', label: 'VE +58' },
        { value: '+34', label: 'ES +34' },
        { value: '+1', label: 'US +1' }
    ];
}

function renderOpcionesPrefijo(opciones) {
    if (!telefonoCodigo) return;
    telefonoCodigo.innerHTML = '';

    opciones.forEach(op => {
        const option = document.createElement('option');
        option.value = op.value;
        option.textContent = op.label;
        telefonoCodigo.appendChild(option);
    });

    const tiene51 = opciones.some(op => op.value === '+51');
    telefonoCodigo.value = tiene51 ? '+51' : (opciones[0]?.value || '+51');
}

function setCodigoTelefonicoSeguro(codigo) {
    if (!telefonoCodigo) return;
    const value = String(codigo || '').trim();
    if (!value) return;

    const existe = Array.from(telefonoCodigo.options).some(opt => opt.value === value);
    if (!existe) {
        const extra = document.createElement('option');
        extra.value = value;
        extra.textContent = `OT ${value}`;
        telefonoCodigo.appendChild(extra);
    }
    telefonoCodigo.value = value;
}

function cargarProveedores(){
    fetch(CRM_API.endpoint('proveedor.php', 'accion=listar'))
    .then(r=>r.json())
    .then(data=>{
        cuerpoProveedores.innerHTML = '';
        if (data.estado === 'ok'){
            const lista = data.proveedores || data.datos || [];
            if (lista.length === 0) {
                cuerpoProveedores.innerHTML = '<tr><td colspan="9" style="text-align:center;">No hay proveedores</td></tr>';
                return;
            }
            lista.forEach(p => {
                const tr = document.createElement('tr');
                const fecha = p.fecha_registro ? formatearFecha(p.fecha_registro) : '';
                tr.innerHTML = `
                    <td>${p.id_proveedor}</td>
                    <td>${escapeHtml(p.nombre)}</td>
                    <td>${escapeHtml(p.ruc || '')}</td>
                    <td>${escapeHtml(p.telefono || '')}</td>
                    <td>${escapeHtml(p.email || '')}</td>
                    <td>${fecha}</td>
                    <td>${escapeHtml(p.dueño || '')}</td>
                    <td>${escapeHtml(p.servicio || '')}</td>
                    <td class="acciones-cell" style="white-space: nowrap; text-align:center;">
                        <button class="action-menu" style="background:none; border:none; cursor:pointer; color:#94a3b8; font-size:18px;">
                            <i class="fas fa-ellipsis-h"></i>
                        </button>
                    </td>
                `;

                const menuBtn = tr.querySelector('.action-menu');
                if (menuBtn) {
                    menuBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        mostrarMenuAccionesProveedor(p, menuBtn);
                    });
                }

                cuerpoProveedores.appendChild(tr);
            });
        } else {
            cuerpoProveedores.innerHTML = '<tr><td colspan="9" style="text-align:center;">Error al cargar</td></tr>';
        }
    })
    .catch(err=>{
        console.error(err);
        cuerpoProveedores.innerHTML = '<tr><td colspan="9" style="text-align:center;">Error al cargar</td></tr>';
    });
}

function guardarProveedor(){
    const id = inputId ? inputId.value : '';
    const nombre = document.getElementById('nombre').value.trim();
    const ruc = document.getElementById('ruc').value.trim();
    const dueño = document.getElementById('dueño').value.trim();
    const servicio = document.getElementById('servicio').value.trim();
    const email = document.getElementById('email').value.trim();
    const numeroTelefono = document.getElementById('telefono').value.trim();
    const codigoTelefono = telefonoCodigo ? telefonoCodigo.value : '+51';
    const telefono = numeroTelefono ? `${codigoTelefono} ${numeroTelefono}` : '';

    if (nombre === '') { mostrarRespuesta('El nombre es obligatorio', false); return; }
    if (ruc === '') { mostrarRespuesta('El RUC es obligatorio', false); return; }

    const payload = { nombre, ruc, dueño: dueño  || null, servicio: servicio || null, email: email || null, telefono };
    const accion = id ? 'actualizar' : 'crear';
    if (id) payload.id_proveedor = parseInt(id,10);

    fetch(CRM_API.endpoint('proveedor.php', 'accion=' + accion), {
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
            cargarProveedores();
            if (data.id) highlightRow(data.id);
        } else mostrarRespuesta(data.mensaje || 'Error', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al guardar', false); });
}

function editarProveedor(id){
    fetch(CRM_API.endpoint('proveedor.php', 'accion=obtener&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            const p = data.proveedor || data.datos || {};
            inputId.value = p.id_proveedor || '';
            document.getElementById('nombre').value = p.nombre || '';
            document.getElementById('ruc').value = p.ruc || '';
            document.getElementById('dueño').value = p.dueño || '';
            document.getElementById('servicio').value = p.servicio || '';
            document.getElementById('email').value = p.email || '';
            const telefonoPartes = separarTelefono(p.telefono || '');
            setCodigoTelefonicoSeguro(telefonoPartes.codigo);
            document.getElementById('telefono').value = telefonoPartes.numero;
            if (titulo) titulo.innerHTML = '<i class="fas fa-edit"></i> Editar Proveedor';
            if (btnSubmit) btnSubmit.innerHTML = '<i class="fas fa-save"></i> Actualizar Proveedor';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else mostrarRespuesta(data.mensaje || 'Proveedor no encontrado', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al cargar', false); });
}

function eliminarProveedor(id){
    if (!confirm('¿Eliminar proveedor?')) return;
    fetch(CRM_API.endpoint('proveedor.php', 'accion=eliminar&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            mostrarRespuesta(data.mensaje, true);
            cargarProveedores();
        } else mostrarRespuesta(data.mensaje || 'Error al eliminar', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al eliminar', false); });
}

function mostrarMenuAccionesProveedor(proveedor, btn) {
    document.querySelectorAll('.proveedor-actions-menu').forEach(el => el.remove());

    const menu = document.createElement('div');
    menu.className = 'proveedor-actions-menu';
    menu.style.cssText = 'position:absolute; background:white; border:1px solid #e2e8f0; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); z-index:1000; min-width:150px;';
    menu.innerHTML = `
        <button class="menu-edit" style="width:100%; padding:10px 16px; border:none; background:none; text-align:left; cursor:pointer; font-size:13px; border-bottom:1px solid #e2e8f0;">
            <i class="fas fa-edit"></i> Editar
        </button>
        <button class="menu-delete" style="width:100%; padding:10px 16px; border:none; background:none; text-align:left; cursor:pointer; font-size:13px; color:#ef4444;">
            <i class="fas fa-trash"></i> Eliminar
        </button>
    `;

    document.body.appendChild(menu);
    const rect = btn.getBoundingClientRect();
    menu.style.top = (rect.bottom + 5) + 'px';
    menu.style.left = (rect.left - 100) + 'px';

    const editBtn = menu.querySelector('.menu-edit');
    const deleteBtn = menu.querySelector('.menu-delete');

    if (editBtn) {
        editBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            editarProveedor(proveedor.id_proveedor);
            menu.remove();
        });
    }

    if (deleteBtn) {
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            eliminarProveedor(proveedor.id_proveedor);
            menu.remove();
        });
    }

    setTimeout(() => {
        document.addEventListener('click', () => menu.remove(), { once: true });
    }, 0);
}

function filtrarTabla(){
    const q = buscador ? buscador.value.toLowerCase() : '';
    document.querySelectorAll('#cuerpoProveedores tr').forEach(tr => {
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
    proveedorEditando = null;
    if (inputId) inputId.value = '';
    if (form) form.reset();
    if (telefonoCodigo) telefonoCodigo.value = '+51';
    if (titulo) titulo.innerHTML = '<i class="fas fa-building"></i> Registrar Proveedor';
    if (btnSubmit) btnSubmit.innerHTML = '<i class="fas fa-save"></i> Guardar';
}

function separarTelefono(telefonoRaw) {
    const telefono = String(telefonoRaw || '').trim();
    if (!telefono) {
        return { codigo: '+51', numero: '' };
    }

    const match = telefono.match(/^(\+\d{1,4})\s*(.*)$/);
    if (!match) {
        return { codigo: '+51', numero: telefono };
    }

    return {
        codigo: match[1] || '+51',
        numero: (match[2] || '').trim()
    };
}

function highlightRow(id_proveedor){
    const filas = document.querySelectorAll('#cuerpoProveedores tr');
    filas.forEach(f => {
        if (f.firstElementChild && f.firstElementChild.textContent == id_proveedor) {
            f.classList.add('highlight');
            f.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(()=>f.classList.remove('highlight'), 3000);
        }
    });
}

function escapeHtml(str){ if (!str) return ''; return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;'); }

function formatearFecha(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-ES') + ' ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}
