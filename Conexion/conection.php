<?php 
$host = "localhost";
$user = "root";
$password = "";
$bd = "crm_contable";

$conn = new mysqli($host, $user, $password, $bd);

if ($conn ->connect_error) {
    die("Error de conexion: " . $conn->connect_error);
}