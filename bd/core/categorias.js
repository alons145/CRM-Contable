let categoriaEditando = null;

const form = document.getElementById('formCategoria');
const titulo = document.getElementById('titulo') || document.querySelector('.form-card h3');
const btnSubmit = document.getElementById('btnSubmit');
const btnReset = document.getElementById('btnReset');
const respuesta = document.getElementById('respuesta');
const buscador = document.getElementById('buscador');
const cuerpoCategoriass = document.getElementById('cuerpoCategoriass');
const inputId = document.getElementById('id_categoria');

document.addEventListener('DOMContentLoaded', () => {
    cargarCategorias();
    if (form) form.addEventListener('submit', function(e){ e.preventDefault(); guardarCategoria(); });
    if (buscador) buscador.addEventListener('input', filtrarTabla);
    if (btnReset) btnReset.addEventListener('click', resetForm);
});

function cargarCategorias(){
    fetch(CRM_API.endpoint('categorias.php', 'accion=listar'))
    .then(r=>r.json())
    .then(data=>{
        cuerpoCategoriass.innerHTML = '';
        if (data.estado === 'ok'){
            const lista = data.categorias || data.datos || [];
            if (lista.length === 0) {
                cuerpoCategoriass.innerHTML = '<tr><td colspan="4" style="text-align:center;">No hay categorías</td></tr>';
                return;
            }
            lista.forEach(c => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${c.id_categoria}</td>
                    <td>${escapeHtml(c.nombre)}</td>
                    <td>${escapeHtml(c.tipo)}</td>
                    <td style="display: flex; gap: 8px;">
                        <button class="btn btn-sm btn-info" onclick="editarCategoria(${c.id_categoria})" style="flex: 1;">Editar</button>
                        <button class="btn btn-sm btn-danger" onclick="eliminarCategoria(${c.id_categoria})" style="flex: 1;">Eliminar</button>
                    </td>
                `;
                cuerpoCategoriass.appendChild(tr);
            });
        } else {
            cuerpoCategoriass.innerHTML = '<tr><td colspan="4" style="text-align:center;">Error al cargar</td></tr>';
        }
    })
    .catch(err=>{
        console.error(err);
        cuerpoCategoriass.innerHTML = '<tr><td colspan="4" style="text-align:center;">Error al cargar</td></tr>';
    });
}

function guardarCategoria(){
    const id = inputId ? inputId.value : '';
    const nombre = document.getElementById('nombre').value.trim();
    const tipo = document.getElementById('tipo').value.trim();

    if (nombre === '') { mostrarRespuesta('El nombre es obligatorio', false); return; }
    if (tipo === '') { mostrarRespuesta('El tipo es obligatorio', false); return; }

    const payload = { nombre, tipo };
    const accion = id ? 'actualizar' : 'crear';
    if (id) payload.id_categoria = parseInt(id, 10);

    fetch(CRM_API.endpoint('categorias.php', 'accion=' + accion), {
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
            cargarCategorias();
            if (data.id) highlightRow(data.id);
        } else mostrarRespuesta(data.mensaje || 'Error', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al guardar', false); });
}

function editarCategoria(id){
    fetch(CRM_API.endpoint('categorias.php', 'accion=obtener&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            const c = data.categoria || data.datos || {};
            inputId.value = c.id_categoria || '';
            document.getElementById('nombre').value = c.nombre || '';
            document.getElementById('tipo').value = c.tipo || '';
            if (titulo) titulo.innerHTML = '<i class="fas fa-edit"></i> Editar Categoría';
            if (btnSubmit) btnSubmit.innerHTML = '<i class="fas fa-save"></i> Actualizar Categoría';
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else mostrarRespuesta(data.mensaje || 'Categoría no encontrada', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al cargar', false); });
}

function eliminarCategoria(id){
    if (!confirm('¿Eliminar categoría?')) return;
    fetch(CRM_API.endpoint('categorias.php', 'accion=eliminar&id=' + id))
    .then(r=>r.json())
    .then(data=>{
        if (data.estado === 'ok'){
            mostrarRespuesta(data.mensaje, true);
            cargarCategorias();
        } else mostrarRespuesta(data.mensaje || 'Error al eliminar', false);
    })
    .catch(err=>{ console.error(err); mostrarRespuesta('Error al eliminar', false); });
}

function filtrarTabla(){
    const q = buscador ? buscador.value.toLowerCase() : '';
    document.querySelectorAll('#cuerpoCategoriass tr').forEach(tr => {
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
    categoriaEditando = null;
    if (inputId) inputId.value = '';
    if (form) form.reset();
    if (titulo) titulo.innerHTML = '<i class="fas fa-folder-plus"></i> Registrar Categoría';
    if (btnSubmit) btnSubmit.innerHTML = '<i class="fas fa-save"></i> Guardar';
}

function highlightRow(id_categoria){
    const filas = document.querySelectorAll('#cuerpoCategoriass tr');
    filas.forEach(f => {
        if (f.firstElementChild && f.firstElementChild.textContent == id_categoria) {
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
