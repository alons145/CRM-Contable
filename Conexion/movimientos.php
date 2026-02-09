<?php
require '../Conexion/conection.php';

$tipo = $_POST['tipo'] ?? '';
$monto = $_POST['monto'] ?? 0;
$fecha = $_POST['fecha'] ?? '';
$descripcion = $_POST['descripcion'] ?? '';
$clientes_id = $_POST['clientes_id'] ?? null;
$proveedor_id = $_POST['proveedor_id'] ?? null;
$categoria_id = $_POST['categoria_id'] ?? null;

if ($tipo == '' || $monto <= 0 || $fecha == '') { 
    echo json_encode([
        "estado" => "error",
        "mensaje" => "Datos incompletos"
    ]);
    exit;
}

$sql = "INSERT INTO movimientos (tipo,
monto, fecha, descripcion, clientes_id, proveedor_id, categoria_id) VALUES
(?, ?, ?, ?, ?, ?, ?)";

$stmt = $conn->prepare($sql);
$stmt->bind_param(
    "sdssiii", $tipo, 
    $monto, 
    $fecha, 
    $descripcion, 
    $clientes_id, 
    $proveedor_id, 
    $categoria_id
);

$stmt->execute();

echo json_encode([
    "estado" => "ok",
    "mensaje" => "Movimiento registrado correctamente"
]);