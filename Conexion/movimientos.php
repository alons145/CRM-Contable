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

function columnExists($conn, $table, $column) {
    $table = $conn->real_escape_string($table);
    $column = $conn->real_escape_string($column);
    $res = $conn->query("SHOW COLUMNS FROM `".$table."` LIKE '".$column."'");
    return $res && $res->num_rows > 0;
}

$accion = $_GET['accion'] ?? '';

switch($accion) {
    case 'listar':
        listarMovimientos();
        break;
    case 'obtener':
        obtenerMovimiento();
        break;
    case 'crear':
        crearMovimiento();
        break;
    case 'actualizar':
        actualizarMovimiento();
        break;
    case 'eliminar':
        eliminarMovimiento();
        break;
    default:
        echo json_encode(['estado' => 'error', 'mensaje' => 'Acción no válida']);
}

function listarMovimientos() {
    global $conn;
    try {
        $debug = isset($_GET['debug']) && $_GET['debug'] == '1';
        if ($debug) {
            $res2 = $conn->query("SELECT * FROM movimientos LIMIT 100");
            if (!$res2) { echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta debug: '.$conn->error]); return; }
            $raw = [];
            while ($r = $res2->fetch_assoc()) $raw[] = $r;
            echo json_encode(['estado' => 'ok', 'debug' => true, 'count' => count($raw), 'raw' => $raw]);
            return;
        }
        $idCol = columnExists($conn, 'movimientos', 'id_movimiento') ? 'id_movimiento' : 'id';
        $clienteFilter = intval($_GET['cliente_id'] ?? 0);
        $where = '';
        if ($clienteFilter > 0) $where = "WHERE clientes_id = " . $clienteFilter;
        $sql = "SELECT m.`".$idCol."` AS id_movimiento, m.tipo, m.monto, m.fecha, m.categoria_id, m.proveedor_id, m.descripcion, m.clientes_id, ";
        $sql .= "c.nombre as categoria_nombre, p.nombre as proveedor_nombre ";
        $sql .= "FROM movimientos m ";
        $sql .= "LEFT JOIN categorias c ON m.categoria_id = c.id_categoria ";
        $sql .= "LEFT JOIN proveedores p ON m.proveedor_id = p.id_proveedor ";
        $sql .= $where . " ";
        // ordenar por id (o id_movimiento) ascendente: del menor al mayor
        $sql .= "ORDER BY m.`".$idCol."` ASC";
        $result = $conn->query($sql);
        if (!$result) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en consulta: ' . $conn->error]);
            return;
        }
        $movimientos = [];
        while ($row = $result->fetch_assoc()) $movimientos[] = $row;

        // calcular totales desde la BD para mayor eficiencia
        $sumSql = "SELECT 
            IFNULL(SUM(CASE WHEN tipo = 'ingreso' THEN monto ELSE 0 END),0) AS totalIngresos, 
            IFNULL(SUM(CASE WHEN tipo = 'egreso' THEN monto ELSE 0 END),0) AS totalEgresos
            FROM movimientos " . $where;
        $sumRes = $conn->query($sumSql);
        $totales = ['totalIngresos' => 0, 'totalEgresos' => 0, 'totalSaldo' => 0];
        if ($sumRes) {
            $s = $sumRes->fetch_assoc();
            $totales['totalIngresos'] = floatval($s['totalIngresos'] ?? 0);
            $totales['totalEgresos'] = floatval($s['totalEgresos'] ?? 0);
            $totales['totalSaldo'] = $totales['totalIngresos'] - $totales['totalEgresos'];
        }

        echo json_encode(['estado' => 'ok', 'movimientos' => $movimientos, 'totales' => $totales]);
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function obtenerMovimiento() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }

        $idCol = columnExists($conn, 'movimientos', 'id_movimiento') ? 'id_movimiento' : 'id';
        $sql = "SELECT m.`".$idCol."` AS id_movimiento, tipo, monto, fecha, categoria_id, proveedor_id, descripcion, clientes_id FROM movimientos m WHERE m.`".$idCol."` = ? LIMIT 1";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $res = $stmt->get_result();
        $movimiento = $res->fetch_assoc();
        if ($movimiento) echo json_encode(['estado' => 'ok', 'movimiento' => $movimiento]);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Movimiento no encontrado']);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function crearMovimiento() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
        
        $tipo = trim($data['tipo'] ?? '');
        $monto = floatval($data['monto'] ?? 0);
        $fecha = trim($data['fecha'] ?? '');
        $categoria_id = intval($data['categoria_id'] ?? 0);
        $proveedor_id = isset($data['proveedor_id']) && $data['proveedor_id'] !== '' && $data['proveedor_id'] !== '0' ? intval($data['proveedor_id']) : null;
        $clientes_id = isset($data['clientes_id']) && $data['clientes_id'] !== '' && $data['clientes_id'] !== '0' ? intval($data['clientes_id']) : null;
        $descripcion = isset($data['descripcion']) && $data['descripcion'] !== '' ? trim($data['descripcion']) : null;

        if ($tipo === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'El tipo es obligatorio']); return; }
        if ($monto <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'El monto debe ser mayor a 0']); return; }
        if ($fecha === '') { echo json_encode(['estado' => 'error', 'mensaje' => 'La fecha es obligatoria']); return; }
        if ($categoria_id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'La categoría es obligatoria']); return; }

        $sql = "INSERT INTO movimientos (tipo, monto, fecha, categoria_id, proveedor_id, descripcion, clientes_id) VALUES (?, ?, ?, ?, ?, ?, ?)";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('sdsiisi', $tipo, $monto, $fecha, $categoria_id, $proveedor_id, $descripcion, $clientes_id);

        if ($stmt->execute()) {
            $newId = $conn->insert_id;
            echo json_encode(['estado' => 'ok', 'mensaje' => 'Movimiento registrado correctamente', 'id' => $newId]);
        } else {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error al registrar: ' . $stmt->error]);
        }
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function actualizarMovimiento() {
    global $conn;
    try {
        $data = json_decode(file_get_contents('php://input'), true);
        if (!$data) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'JSON inválido']);
            return;
        }
        
        $id = intval($data['id_movimiento'] ?? 0);
        $tipo = trim($data['tipo'] ?? '');
        $monto = floatval($data['monto'] ?? 0);
        $fecha = trim($data['fecha'] ?? '');
        $categoria_id = intval($data['categoria_id'] ?? 0);
        $proveedor_id = isset($data['proveedor_id']) && $data['proveedor_id'] !== '' && $data['proveedor_id'] !== '0' ? intval($data['proveedor_id']) : null;
        $clientes_id = isset($data['clientes_id']) && $data['clientes_id'] !== '' && $data['clientes_id'] !== '0' ? intval($data['clientes_id']) : null;
        $descripcion = isset($data['descripcion']) && $data['descripcion'] !== '' ? trim($data['descripcion']) : null;

        if ($id <= 0 || $tipo === '' || $monto <= 0 || $fecha === '' || $categoria_id <= 0) { 
            echo json_encode(['estado' => 'error', 'mensaje' => 'Datos incompletos']); return; 
        }

        $idCol = columnExists($conn, 'movimientos', 'id_movimiento') ? 'id_movimiento' : 'id';
            $sql = "UPDATE movimientos SET tipo = ?, monto = ?, fecha = ?, categoria_id = ?, proveedor_id = ?, descripcion = ?, clientes_id = ? WHERE " . "`".$idCol."` = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('sdsiisii', $tipo, $monto, $fecha, $categoria_id, $proveedor_id, $descripcion, $clientes_id, $id);

        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Movimiento actualizado correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al actualizar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

function eliminarMovimiento() {
    global $conn;
    try {
        $id = intval($_GET['id'] ?? 0);
        if ($id <= 0) { echo json_encode(['estado' => 'error', 'mensaje' => 'ID inválido']); return; }
        
        $idCol = columnExists($conn, 'movimientos', 'id_movimiento') ? 'id_movimiento' : 'id';
        $sql = "DELETE FROM movimientos WHERE `".$idCol."` = ?";
        $stmt = $conn->prepare($sql);
        if (!$stmt) {
            echo json_encode(['estado' => 'error', 'mensaje' => 'Error en prepare: ' . $conn->error]);
            return;
        }
        $stmt->bind_param('i', $id);
        if ($stmt->execute()) echo json_encode(['estado' => 'ok', 'mensaje' => 'Movimiento eliminado correctamente']);
        else echo json_encode(['estado' => 'error', 'mensaje' => 'Error al eliminar: ' . $stmt->error]);
        $stmt->close();
    } catch (Exception $e) {
        echo json_encode(['estado' => 'error', 'mensaje' => 'Excepción: ' . $e->getMessage()]);
    }
}

$conn->close();
?>