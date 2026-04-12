<?php

error_reporting(E_ALL);
ini_set('display_errors', '0');
mysqli_report(MYSQLI_REPORT_OFF);

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
    exit;
}
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

require 'conection.php';

function columnExists($conn, $table, $column) {
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $res = $conn->query("SHOW COLUMNS FROM `".$table."` LIKE '".$column."'");
    return $res && $res->num_rows > 0;
}

function ensureEmpresaColumn($conn) {
    if (!columnExists($conn, 'clientes', 'empresa')) {
        // Migracion ligera para mantener compatibilidad con la vista actual.
        $conn->query("ALTER TABLE clientes ADD COLUMN empresa VARCHAR(150) NULL AFTER direccion");
    }
}

ensureEmpresaColumn($conn);

$accion = $_GET['accion'] ?? '';

switch($accion) {
    case 'listar':
        listarClientes();
        break;
    case 'obtener':
        obtenerCliente();
        break;
    case 'crear':
        crearCliente();
        break;
    case 'actualizar':
        actualizarCliente();
        break;
    case 'eliminar':
        eliminarCliente();
        break;
    default:
        echo json_encode(['estado' => 'error', 'mensaje' => 'Acción no válida']);
}

function listarClientes() {
    global $conn;
    $hasEmpresa = columnExists($conn, 'clientes', 'empresa');
    $empresaSelect = $hasEmpresa ? 'empresa' : "'' AS empresa";
    $sql = "SELECT id_cliente, nombre, email, telefono, direccion, {$empresaSelect}, fecha_registro, estado FROM clientes ORDER BY id_cliente ASC";
    $result = $conn->query($sql);
    if (!$result) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Error al listar clientes: ' . $conn->error]);
        return;
    }
    $clientes = [];
    while ($row = $result->fetch_assoc()) $clientes[] = $row;
    echo json_encode(['estado' => 'ok', 'clientes' => $clientes]);
}

function obtenerCliente() {
    global $conn;
    $id = intval($_GET['id'] ?? 0);
    if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }

    $hasEmpresa = columnExists($conn, 'clientes', 'empresa');
    $empresaSelect = $hasEmpresa ? 'empresa' : "'' AS empresa";
    $sql = "SELECT id_cliente, nombre, email, telefono, direccion, {$empresaSelect}, fecha_registro, estado FROM clientes WHERE id_cliente = ?";
    $stmt = $conn->prepare($sql);
    if (!$stmt) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
        return;
    }
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $res = $stmt->get_result();
    $cliente = $res->fetch_assoc();
    if ($cliente) echo json_encode(['estado' => 'ok', 'cliente' => $cliente]);
    else echo json_encode(['estado' => 'error', 'mensaje' => 'Cliente no encontrado']);
}

function crearCliente() {
    global $conn;
    $data = json_decode(file_get_contents('php://input'), true);
    $nombre = trim($data['nombre'] ?? '');
    $email = isset($data['email']) ? trim($data['email']) : null;
    $telefono = trim($data['telefono'] ?? '');
    $direccion = trim($data['direccion'] ?? '');
    $empresa = trim($data['empresa'] ?? '');
    $estado = intval($data['estado'] ?? 1);

    if ($nombre === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El nombre es obligatorio']); return; }

    if ($email) {
        $sql_check = "SELECT id_cliente FROM clientes WHERE email = ?";
        $stmt_check = $conn->prepare($sql_check);
        $stmt_check->bind_param('s', $email);
        $stmt_check->execute();
        if ($stmt_check->get_result()->num_rows > 0) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'El email ya está registrado']);
            return;
        }
    }

    $hasEmpresa = columnExists($conn, 'clientes', 'empresa');
    if ($hasEmpresa) {
        $sql = "INSERT INTO clientes (nombre, email, telefono, direccion, empresa, estado) VALUES (?, ?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('sssssi', $nombre, $email, $telefono, $direccion, $empresa, $estado);
    } else {
        $sql = "INSERT INTO clientes (nombre, email, telefono, direccion, estado) VALUES (?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ssssi', $nombre, $email, $telefono, $direccion, $estado);
    }

    if ($stmt->execute()) {
        $newId = $conn->insert_id;
        echo json_encode(['estado' => 'ok', 'mensaje' => 'Cliente registrado correctamente', 'id' => $newId]);
    } else {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Error al registrar: ' . $conn->error]);
    }
}

function actualizarCliente() {
    global $conn;
    $data = json_decode(file_get_contents('php://input'), true);
    $id = intval($data['id_cliente'] ?? 0);
    $nombre = trim($data['nombre'] ?? '');
    $email = isset($data['email']) ? trim($data['email']) : null;
    $telefono = trim($data['telefono'] ?? '');
    $direccion = trim($data['direccion'] ?? '');
    $empresa = trim($data['empresa'] ?? '');
    $estado = intval($data['estado'] ?? 1);

    if ($id <= 0 || $nombre === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'Datos incompletos']); return; }

    if ($email) {
        $sql_check = "SELECT id_cliente FROM clientes WHERE email = ? AND id_cliente <> ?";
        $stmt_check = $conn->prepare($sql_check);
        $stmt_check->bind_param('si', $email, $id);
        $stmt_check->execute();
        if ($stmt_check->get_result()->num_rows > 0) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'El email ya está en uso por otro cliente']);
            return;
        }
    }

    $hasEmpresa = columnExists($conn, 'clientes', 'empresa');
    if ($hasEmpresa) {
        $sql = "UPDATE clientes SET nombre = ?, email = ?, telefono = ?, direccion = ?, empresa = ?, estado = ? WHERE id_cliente = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('sssssii', $nombre, $email, $telefono, $direccion, $empresa, $estado, $id);
    } else {
        $sql = "UPDATE clientes SET nombre = ?, email = ?, telefono = ?, direccion = ?, estado = ? WHERE id_cliente = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ssssii', $nombre, $email, $telefono, $direccion, $estado, $id);
    }

    if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Cliente actualizado correctamente']);
    else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al actualizar: ' . $conn->error]);
}

function eliminarCliente() {
    global $conn;
    $id = intval($_GET['id'] ?? 0);
    if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }
    $sql = "DELETE FROM clientes WHERE id_cliente = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param('i', $id);
    if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Cliente eliminado correctamente']);
    else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al eliminar: ' . $conn->error]);
}

$conn->close();
?>