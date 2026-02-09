let clienteEditando = null;

const formulario = document.getElementById('formulario');
const titulo = document.getElementById('titulo');
const btnSubmit = document.getElementById('btnSubmit');
const btnReset = document.getElementById('btnReset');
const respuesta = document.getElementById('respuesta');
const buscador = document.getElementById('buscador');
const cuerpoTabla = document.getElementById('cuerpoTabla');
const inputId = document.getElementById('id_cliente');

document.addEventListener('DOMContentLoaded', () => {
    cargarClientes();
    formulario.addEventListener('submit', manejarFormulario);
    buscador.addEventListener('input', filtrarClientes);
    if (btnReset) btnReset.addEventListener('click', resetForm);
});

function cargarClientes() {
    fetch('http://localhost/CRM/Conexion/clientes.php?accion=listar')
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') mostrarClientes(data.clientes);
            else mostrarError('Error al cargar clientes: ' + (data.mensaje||''));
        })
        .catch(err => mostrarError('Error de conexión: ' + err));
}

function mostrarClientes(clientes) {
    cuerpoTabla.innerHTML = '';
    if (!clientes || clientes.length === 0) {
        cuerpoTabla.innerHTML = '<tr><td colspan="8" style="text-align:center;">No hay clientes registrados</td></tr>';
        return;
    }

    clientes.forEach(c => {
        const estadoText = c.estado == 1 ? 'Activo' : 'Inactivo';
        const estadoClass = c.estado == 1 ? 'badge-success' : 'badge-danger';
        const fecha = c.fecha_registro ? formatearFecha(c.fecha_registro) : '';

        const fila = document.createElement('tr');
        fila.innerHTML = `
            <td>${c.id_cliente}</td>
            <td>${escapeHtml(c.nombre)}</td>
            <td>${escapeHtml(c.email || '')}</td>
            <td>${escapeHtml(c.telefono || '')}</td>
            <td>${escapeHtml(c.direccion || '')}</td>
            <td>${fecha}</td>
            <td><span class="badge ${estadoClass}">${estadoText}</span></td>
            <td class="acciones">
                <button class="btn btn-sm btn-info" onclick="editarCliente(${c.id_cliente})">Editar</button>
                <button class="btn btn-sm btn-danger" onclick="eliminarCliente(${c.id_cliente})">Eliminar</button>
                <button class="btn btn-sm btn-primary" onclick="verMovimientos(${c.id_cliente})">Movimientos</button>
            </td>
        `;
        cuerpoTabla.appendChild(fila);
    });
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
    const datos = {
        id_cliente: clienteEditando || null,
        nombre: document.getElementById('nombre').value.trim(),
        email: document.getElementById('email').value.trim() || null,
        telefono: document.getElementById('telefono').value.trim() || null,
        direccion: document.getElementById('direccion').value.trim() || null,
        estado: parseInt(document.getElementById('estado').value, 10) || 1
    };

    if (!datos.nombre) {
        mostrarError('El nombre es obligatorio');
        return;
    }

    if (clienteEditando) actualizarCliente(datos);
    else crearCliente(datos);
}

function crearCliente(datos) {
    fetch('http://localhost/CRM/Conexion/clientes.php?accion=crear', {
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
            // recargar y resaltar la fila nueva
            cargarClientes();
            if (data.id) {
                setTimeout(() => highlightRow(data.id), 300);
            }
        } else mostrarError(data.mensaje || 'Error al crear cliente');
    })
    .catch(err => mostrarError('Error: ' + err));
}

function highlightRow(id_cliente) {
    const filas = cuerpoTabla.querySelectorAll('tr');
    filas.forEach(f => {
        if (f.firstElementChild && f.firstElementChild.textContent == id_cliente) {
            f.classList.add('highlight');
            // desplazar la tabla para ver la fila (si hay scroll)
            f.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => f.classList.remove('highlight'), 3000);
        }
    });
}

function editarCliente(id) {
    fetch(`http://localhost/CRM/Conexion/clientes.php?accion=obtener&id=${id}`)
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') {
                const c = data.cliente;
                clienteEditando = c.id_cliente;
                inputId.value = c.id_cliente;
                document.getElementById('nombre').value = c.nombre || '';
                document.getElementById('email').value = c.email || '';
                document.getElementById('telefono').value = c.telefono || '';
                document.getElementById('direccion').value = c.direccion || '';
                document.getElementById('estado').value = c.estado || 1;
                titulo.textContent = 'Editar Cliente';
                btnSubmit.textContent = 'Actualizar Cliente';
                window.scrollTo({ top: 0, behavior: 'smooth' });
            } else mostrarError(data.mensaje || 'Cliente no encontrado');
        })
        .catch(err => mostrarError('Error: ' + err));
}

function actualizarCliente(datos) {
    fetch('http://localhost/CRM/Conexion/clientes.php?accion=actualizar', {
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
            titulo.textContent = 'Registrar Cliente';
            btnSubmit.textContent = 'Registrar Cliente';
            cargarClientes();
        } else mostrarError(data.mensaje || 'Error al actualizar cliente');
    })
    .catch(err => mostrarError('Error: ' + err));
}

function eliminarCliente(id) {
    if (!confirm('¿Eliminar este cliente?')) return;
    fetch('http://localhost/CRM/Conexion/clientes.php?accion=eliminar&id=' + id)
        .then(r => r.json())
        .then(data => {
            if (data.estado === 'ok') {
                mostrarExito(data.mensaje || 'Cliente eliminado');
                cargarClientes();
            } else mostrarError(data.mensaje || 'Error al eliminar');
        })
        .catch(err => mostrarError('Error: ' + err));
}

function verMovimientos(id) {
    window.location.href = `movimientos.html?cliente_id=${id}`;
}

function mostrarExito(msg) {
    respuesta.className = 'alert alert-success';
    respuesta.textContent = msg;
    respuesta.style.display = 'block';
    setTimeout(() => respuesta.style.display = 'none', 4000);
}

function mostrarError(msg) {
    respuesta.className = 'alert alert-danger';
    respuesta.textContent = msg;
    respuesta.style.display = 'block';
}

function resetForm() {
    clienteEditando = null;
    inputId.value = '';
    titulo.textContent = 'Registrar Cliente';
    btnSubmit.textContent = 'Registrar Cliente';
    respuesta.style.display = 'none';
}

function formatearFecha(fecha) {
    if (!fecha) return '';
    const d = new Date(fecha);
    return d.toLocaleDateString('es-ES') + ' ' + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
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