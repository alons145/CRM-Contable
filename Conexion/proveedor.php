<?php

error_reporting(E_ALL);
ini_set('display_errors', '0');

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
        listarProveedores();
        break;
    case 'obtener':
        obtenerProveedor();
        break;
    case 'crear':
        crearProveedor();
        break;
    case 'actualizar':
        actualizarProveedor();
        break;
    case 'eliminar':
        eliminarProveedor();
        break;
    default:
        echo json_encode(['estado' => 'error', 'mensaje' => 'Acción no válida']);
}

function listarProveedores() {
    global $conn;
    try {
        $sql = "SELECT id_proveedor, nombre, ruc, dueño, servicio, email, telefono, fecha_registro FROM proveedores ORDER BY id_proveedor ASC";
        $result = $conn->query($sql);
        if (!$result) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $proveedores = [];
        while ($row = $result->fetch_assoc()) $proveedores[] = $row;
        echo json_encode(['estado' => 'ok', 'proveedores' => $proveedores]);
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function obtenerProveedor() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }

        $sql = "SELECT id_proveedor, nombre, ruc, dueño, servicio, email, telefono, fecha_registro FROM proveedores WHERE id_proveedor = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $res = $stmt->get_result();
        $proveedor = $res->fetch_assoc();
        if ($proveedor) echo json_encode(['estado' => 'ok', 'proveedor' => $proveedor]);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Proveedor no encontrado']);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function crearProveedor() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
       $nombre = trim($data['nombre'] ?? '');
        $ruc = trim($data['ruc'] ?? '');
        $dueño = isset($data['dueño']) && $data['dueño'] !== '' ? trim($data['dueño']) : null;
        $servicio = isset($data['servicio']) && $data['servicio'] !== '' ? trim($data['servicio']) : null;
        $email = isset($data['email']) && $data['email'] !== '' ? trim($data['email']) : null;
        $telefono = trim($data['telefono'] ?? '');

        if ($nombre === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El nombre es obligatorio']); return; }
        if ($ruc === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El RUC es obligatorio']); return; }

        $sql = "INSERT INTO proveedores (nombre, ruc, dueño, servicio, email, telefono) VALUES (?, ?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ssssss', $nombre, $ruc, $dueño, $servicio, $email, $telefono);

        if ($stmt->execute()) {
            $newId = $conn->insert_id;
            echo json_encode(['estado' => 'ok', 'mensaje' => 'Proveedor registrado correctamente', 'id' => $newId]);
        } else {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error al registrar: ' . $stmt->error]);
        }
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function actualizarProveedor() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
        $id = intval($data['id_proveedor'] ?? 0);
        $nombre = trim($data['nombre'] ?? '');
        $ruc = trim($data['ruc'] ?? '');
        $dueño = isset($data['dueño']) && $data['dueño'] !== '' ? trim($data['dueño']) : null;
        $servicio = isset($data['servicio']) && $data['servicio'] !== '' ? trim($data['servicio']) : null;
        $email = isset($data['email']) && $data['email'] !== '' ? trim($data['email']) : null;
        $telefono = trim($data['telefono'] ?? '');

        if ($id <= 0 || $nombre === '' || $ruc === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'Datos incompletos']); return; }

        $sql = "UPDATE proveedores SET nombre = ?, ruc = ?, dueño = ?, servicio = ?, email = ?, telefono = ? WHERE id_proveedor = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ssssssi', $nombre, $ruc, $dueño, $servicio, $email, $telefono, $id);

        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Proveedor actualizado correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al actualizar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function eliminarProveedor() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }
        $sql = "DELETE FROM proveedores WHERE id_proveedor = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Proveedor eliminado correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al eliminar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

$conn->close();
?>
