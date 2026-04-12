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
        listarCategorias();
        break;
    case 'obtener':
        obtenerCategoria();
        break;
    case 'crear':
        crearCategoria();
        break;
    case 'actualizar':
        actualizarCategoria();
        break;
    case 'eliminar':
        eliminarCategoria();
        break;
    default:
        echo json_encode(['estado' => 'error', 'mensaje' => 'Acción no válida']);
}

function listarCategorias() {
    global $conn;
    try {
        $sql = "SELECT id_categoria, nombre, tipo FROM categorias ORDER BY id_categoria ASC";
        $result = $conn->query($sql);
        if (!$result) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $categorias = [];
        while ($row = $result->fetch_assoc()) $categorias[] = $row;
        echo json_encode(['estado' => 'ok', 'categorias' => $categorias]);
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function obtenerCategoria() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }

        $sql = "SELECT id_categoria, nombre, tipo FROM categorias WHERE id_categoria = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $res = $stmt->get_result();
        $categoria = $res->fetch_assoc();
        if ($categoria) echo json_encode(['estado' => 'ok', 'categoria' => $categoria]);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Categoría no encontrada']);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function crearCategoria() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
        $nombre = trim($data['nombre'] ?? '');
        $tipo = trim($data['tipo'] ?? '');

        if ($nombre === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El nombre es obligatorio']); return; }
        if ($tipo === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El tipo es obligatorio']); return; }

        $sql = "INSERT INTO categorias (nombre, tipo) VALUES (?, ?)";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ss', $nombre, $tipo);

        if ($stmt->execute()) {
            $newId = $conn->insert_id;
            echo json_encode(['estado' => 'ok', 'mensaje' => 'Categoría registrada correctamente', 'id' => $newId]);
        } else {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error al registrar: ' . $stmt->error]);
        }
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function actualizarCategoria() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
        $id = intval($data['id_categoria'] ?? 0);
        $nombre = trim($data['nombre'] ?? '');
        $tipo = trim($data['tipo'] ?? '');

        if ($id <= 0 || $nombre === '' || $tipo === '') { 
            echo json_encode(['estado' => 'error', 'mensaje' => 'Datos incompletos']); return; 
        }

        $sql = "UPDATE categorias SET nombre = ?, tipo = ? WHERE id_categoria = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('ssi', $nombre, $tipo, $id);

        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Categoría actualizada correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al actualizar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function eliminarCategoria() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }
        $sql = "DELETE FROM categorias WHERE id_categoria = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Categoría eliminada correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al eliminar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

$conn->close();
?>
