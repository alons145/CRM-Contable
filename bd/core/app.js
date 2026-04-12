let clienteEditando = null;
let clientesData = [];
let clienteSeleccionado = null;

const formulario = document.getElementById('formulario');
const btnSubmit = document.getElementById('btnSubmit');
const btnReset = document.getElementById('btnReset');
const respuesta = document.getElementById('respuesta');
const buscador = document.getElementById('buscador');
const cuerpoTabla = document.getElementById('cuerpoTabla');
const inputId = document.getElementById('id_cliente');
const telefonoCodigo = document.getElementById('telefono_codigo');
const btnVerMovimientos = document.getElementById('btnVerMovimientos');
const btnEditarCliente = document.getElementById('btnEditarCliente');
const btnContactarCliente = document.getElementById('btnContactarCliente');

document.addEventListener('DOMContentLoaded', () => {
    cargarClientes();
    formulario.addEventListener('submit', manejarFormulario);
    buscador.addEventListener('input', filtrarClientes);
    if (btnReset) btnReset.addEventListener('click', resetForm);
    if (btnVerMovimientos) btnVerMovimientos.addEventListener('click', abrirMovimientosClienteSeleccionado);
    if (btnEditarCliente) btnEditarCliente.addEventListener('click', editarClienteSeleccionado);
    if (btnContactarCliente) btnContactarCliente.addEventListener('click', contactarClienteSeleccionado);
});

function cargarClientes() {
    fetch(CRM_API.endpoint('clientes.php', 'accion=listar'))
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') {
                clientesData = data.clientes || [];
                mostrarClientes(clientesData);
            }
            else mostrarError('Error al cargar clientes: ' + (data.mensaje||''));
        })
        .catch(err => mostrarError('Error de conexión: ' + err));
}

function mostrarClientes(clientes) {
    cuerpoTabla.innerHTML = '';
    if (!clientes || clientes.length === 0) {
        cuerpoTabla.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:20px;">No hay clientes registrados</td></tr>';
        return;
    }

    clientes.forEach(c => {
        const estadoText = c.estado == 1 ? 'Activo' : 'Inactivo';
        const estadoClass = c.estado == 1 ? 'active' : 'inactive';
        const fecha = c.fecha_registro ? formatearFecha(c.fecha_registro) : '-';

        const fila = document.createElement('tr');
        fila.style.cursor = 'pointer';
        fila.innerHTML = `
            <td><input type="checkbox"></td>
            <td><strong>${escapeHtml(c.nombre)}</strong></td>
            <td>${escapeHtml(c.empresa || '-')}</td>
            <td>${escapeHtml(c.direccion || '-')}</td>
            <td>${escapeHtml(c.telefono || '-')}</td>
            <td>${escapeHtml(c.email || '-')}</td>
            <td><span class="status-badge ${estadoClass}"><i class="fas fa-circle"></i> ${estadoText}</span></td>
            <td>${fecha}</td>
            <td>
                <button class="action-menu" style="background:none; border:none; cursor:pointer; color:#94a3b8; font-size:18px;">
                    <i class="fas fa-ellipsis-h"></i>
                </button>
            </td>
        `;
        
        fila.addEventListener('click', (e) => {
            if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') {
                mostrarPerfilCliente(c);
            }
        });
        const menuBtn = fila.querySelector('.action-menu');
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            mostrarMenuAcciones(c, menuBtn);
        });

        cuerpoTabla.appendChild(fila);
    });
}

function mostrarPerfilCliente(cliente) {
    clienteSeleccionado = cliente;

    const profileName = document.getElementById('profile-name');
    const profileEmail = document.getElementById('profile-email');
    const profilePhone = document.getElementById('profile-phone');
    const profileCompany = document.getElementById('profile-company');
    const purchaseHistory = document.getElementById('purchaseHistory');

    profileName.textContent = escapeHtml(cliente.nombre || '-');
    profileEmail.textContent = escapeHtml(cliente.email || '-');
    profilePhone.textContent = escapeHtml(cliente.telefono || '-');
    profileCompany.textContent = escapeHtml(cliente.empresa || '-');

    fetch(CRM_API.endpoint('movimientos.php', `accion=listar&cliente_id=${cliente.id_cliente}`))
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok' && data.movimientos) {
                const movimientos = data.movimientos.slice(0, 5); 
                if (movimientos.length === 0) {
                    purchaseHistory.innerHTML = '<tr><td colspan="3" style="text-align:center; padding:10px;">Sin compras registradas</td></tr>';
                } else {
                    purchaseHistory.innerHTML = movimientos.map(m => `
                        <tr>
                            <td>${m.fecha || '-'}</td>
                            <td>$${parseFloat(m.monto || 0).toFixed(2)}</td>
                            <td><span class="status-badge ${m.estado === 'pagado' ? 'active' : 'pending'}">${m.estado || 'Pendiente'}</span></td>
                        </tr>
                    `).join('');
                }
            }
        })
        .catch(err => console.error('Error cargando movimientos:', err));
}

function mostrarMenuAcciones(cliente, btn) {
    const menu = document.createElement('div');
    menu.style.cssText = 'position:absolute; background:white; border:1px solid #e2e8f0; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); z-index:1000; min-width:150px;';
    menu.innerHTML = `
        <button style="width:100%; padding:10px 16px; border:none; background:none; text-align:left; cursor:pointer; font-size:13px; border-bottom:1px solid #e2e8f0;" onclick="editarClienteFn(${cliente.id_cliente})">
            <i class="fas fa-edit"></i> Editar
        </button>
        <button style="width:100%; padding:10px 16px; border:none; background:none; text-align:left; cursor:pointer; font-size:13px; border-bottom:1px solid #e2e8f0;" onclick="verMovimientosFn(${cliente.id_cliente})">
            <i class="fas fa-file-invoice"></i> Ver Movimientos
        </button>
        <button style="width:100%; padding:10px 16px; border:none; background:none; text-align:left; cursor:pointer; font-size:13px; color:#ef4444;" onclick="eliminarClienteFn(${cliente.id_cliente})">
            <i class="fas fa-trash"></i> Eliminar
        </button>
    `;
    
    document.body.appendChild(menu);
    const rect = btn.getBoundingClientRect();
    menu.style.top = (rect.bottom + 5) + 'px';
    menu.style.left = (rect.left - 100) + 'px';
    
    setTimeout(() => {
        document.addEventListener('click', () => menu.remove(), { once: true });
    }, 0);
}

function editarClienteFn(id) {
    editarCliente(id);
}

function verMovimientosFn(id) {
    window.location.href = `movimientos.html?cliente_id=${id}`;
}

function abrirMovimientosClienteSeleccionado() {
    if (!clienteSeleccionado || !clienteSeleccionado.id_cliente) {
        mostrarError('Selecciona un cliente para ver sus movimientos');
        return;
    }
    verMovimientosFn(clienteSeleccionado.id_cliente);
}

function editarClienteSeleccionado() {
    if (!clienteSeleccionado || !clienteSeleccionado.id_cliente) {
        mostrarError('Selecciona un cliente para editarlo');
        return;
    }
    editarCliente(clienteSeleccionado.id_cliente);
}

function contactarClienteSeleccionado() {
    if (!clienteSeleccionado) {
        mostrarError('Selecciona un cliente para contactarlo');
        return;
    }

    const email = clienteSeleccionado.email ? String(clienteSeleccionado.email).trim() : '';
    const telefono = clienteSeleccionado.telefono ? String(clienteSeleccionado.telefono).trim() : '';

    if (email) {
        window.location.href = `mailto:${encodeURIComponent(email)}`;
        return;
    }

    if (telefono) {
        window.location.href = `tel:${telefono}`;
        return;
    }

    mostrarError('El cliente no tiene email ni teléfono registrado');
}

function eliminarClienteFn(id) {
    eliminarCliente(id);
}

function filtrarClientes() {
    const texto = buscador.value.toLowerCase();
    const filas = cuerpoTabla.querySelectorAll('tr');
    filas.forEach(fila => {
        fila.style.display = fila.textContent.toLowerCase().includes(texto) ? '' : 'none';
    });
}

function manejarFormulario(e) {
    e.preventDefault();
    const estadoVal = document.getElementById('estado').value;
    const numeroTelefono = document.getElementById('telefono').value.trim();
    const codigoTelefono = telefonoCodigo ? telefonoCodigo.value : '+51';
    const telefonoCompleto = numeroTelefono ? `${codigoTelefono} ${numeroTelefono}` : null;

    const datos = {
        id_cliente: clienteEditando || null,
        nombre: document.getElementById('nombre').value.trim(),
        email: document.getElementById('email').value.trim() || null,
        telefono: telefonoCompleto,
        direccion: document.getElementById('direccion').value.trim() || null,
        empresa: document.getElementById('empresa')?.value.trim() || null,
        estado: estadoVal !== '' ? parseInt(estadoVal, 10) : 1
    };

    if (!datos.nombre) {
        mostrarError('El nombre es obligatorio');
        return;
    }

    if (clienteEditando) actualizarCliente(datos);
    else crearCliente(datos);
}

function crearCliente(datos) {
    fetch(CRM_API.endpoint('clientes.php', 'accion=crear'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    })
    .then(r => r.json())
    .then(data => {
        if (data.estado === 'ok') {
            mostrarExito(data.mensaje || 'Cliente registrado correctamente');
            formulario.reset();
            clienteEditando = null;
            cargarClientes();
        } else mostrarError(data.mensaje || 'Error al crear cliente');
    })
    .catch(err => mostrarError('Error: ' + err));
}

function editarCliente(id) {
    fetch(CRM_API.endpoint('clientes.php', `accion=obtener&id=${id}`))
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') {
                const c = data.cliente;
                clienteEditando = c.id_cliente;
                inputId.value = c.id_cliente;
                document.getElementById('nombre').value = c.nombre || '';
                document.getElementById('email').value = c.email || '';
                const telefonoPartes = separarTelefono(c.telefono || '');
                if (telefonoCodigo) telefonoCodigo.value = telefonoPartes.codigo;
                document.getElementById('telefono').value = telefonoPartes.numero;
                document.getElementById('direccion').value = c.direccion || '';
                document.getElementById('empresa').value = c.empresa || '';
                document.getElementById('estado').value = c.estado !== undefined ? c.estado : 1;
                btnSubmit.innerHTML = '<i class="fas fa-save"></i> Actualizar';
                document.querySelector('.form-card h3').innerHTML = '<i class="fas fa-edit"></i> Editar Cliente';
                const formCard = document.querySelector('.form-card');
                formCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            } else mostrarError(data.mensaje || 'Cliente no encontrado');
        })
        .catch(err => mostrarError('Error: ' + err));
}

function actualizarCliente(datos) {
    fetch(CRM_API.endpoint('clientes.php', 'accion=actualizar'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos)
    })
    .then(r => r.json())
    .then(data => {
        if (data.estado === 'ok') {
            mostrarExito(data.mensaje || 'Cliente actualizado correctamente');
            formulario.reset();
            clienteEditando = null;
            inputId.value = '';
            btnSubmit.innerHTML = '<i class="fas fa-save"></i> Guardar';
            document.querySelector('.form-card h3').innerHTML = '<i class="fas fa-user-plus"></i> Registrar Cliente';
            cargarClientes();
        } else mostrarError(data.mensaje || 'Error al actualizar cliente');
    })
    .catch(err => mostrarError('Error: ' + err));
}

function eliminarCliente(id) {
    if (!confirm('¿Está seguro de que desea eliminar este cliente?')) return;
    fetch(CRM_API.endpoint('clientes.php', 'accion=eliminar&id=' + id))
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') {
                mostrarExito(data.mensaje || 'Cliente eliminado');
                cargarClientes();
            } else mostrarError(data.mensaje || 'Error al eliminar');
        })
        .catch(err => mostrarError('Error: ' + err));
}

function mostrarExito(msg) {
    respuesta.className = 'alert success';
    respuesta.textContent = msg;
    respuesta.style.display = 'block';
    setTimeout(() => respuesta.style.display = 'none', 4000);
}

function mostrarError(msg) {
    respuesta.className = 'alert error';
    respuesta.textContent = msg;
    respuesta.style.display = 'block';
}

function resetForm() {
    clienteEditando = null;
    inputId.value = '';
    if (telefonoCodigo) telefonoCodigo.value = '+51';
    btnSubmit.innerHTML = '<i class="fas fa-save"></i> Guardar';
    document.querySelector('.form-card h3').innerHTML = '<i class="fas fa-user-plus"></i> Registrar Cliente';
    respuesta.style.display = 'none';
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

function formatearFecha(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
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