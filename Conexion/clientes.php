<?php

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
    exit;
}
header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');

require 'conection.php';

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
    $sql = "SELECT id_cliente, nombre, email, telefono, direccion, fecha_registro, estado FROM clientes ORDER BY id_cliente ASC";
    $result = $conn->query($sql);
    $clientes = [];
    while ($row = $result->fetch_assoc()) $clientes[] = $row;
    echo json_encode(['estado' => 'ok', 'clientes' => $clientes]);
}

function obtenerCliente() {
    global $conn;
    $id = intval($_GET['id'] ?? 0);
    if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }

    $sql = "SELECT id_cliente, nombre, email, telefono, direccion, fecha_registro, estado FROM clientes WHERE id_cliente = ?";
    $stmt = $conn->prepare($sql);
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

    $sql = "INSERT INTO clientes (nombre, email, telefono, direccion, estado) VALUES (?, ?, ?, ?, ?)";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param('ssssi', $nombre, $email, $telefono, $direccion, $estado);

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

    $sql = "UPDATE clientes SET nombre = ?, email = ?, telefono = ?, direccion = ?, estado = ? WHERE id_cliente = ?";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param('ssssii', $nombre, $email, $telefono, $direccion, $estado, $id);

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