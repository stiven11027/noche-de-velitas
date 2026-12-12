import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

interface CodeExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SQL_CODE = `-- Base de datos MySQL / MariaDB para Día de las Velitas
CREATE DATABASE IF NOT EXISTS dia_velitas CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE dia_velitas;

CREATE TABLE IF NOT EXISTS velas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(40) NOT NULL,
  deseo VARCHAR(120) DEFAULT '',
  forma ENUM('classic', 'star', 'lantern', 'spiral', 'chalice') NOT NULL DEFAULT 'classic',
  color ENUM('amber', 'crimson', 'ivory', 'emerald', 'sky', 'violet', 'rose') NOT NULL DEFAULT 'amber',
  es_principal TINYINT(1) NOT NULL DEFAULT 0,
  encendida TINYINT(1) NOT NULL DEFAULT 0,
  orden_camino INT NOT NULL DEFAULT 1,
  creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO velas (nombre, deseo, forma, color, es_principal, encendida, orden_camino) VALUES
('Abuela Rosa', 'Salud y paz en el hogar', 'lantern', 'amber', 0, 0, 1),
('Mateo', 'Alegría para toda la familia', 'classic', 'crimson', 0, 0, 2),
('Camila', 'Nuevos sueños cumplidos', 'star', 'ivory', 0, 0, 3),
('Familia Gómez', 'Unión en cada diciembre', 'lantern', 'emerald', 0, 0, 4),
('Sebastián', 'Camino lleno de luz', 'spiral', 'sky', 0, 0, 5),
('Valeria', 'Esperanza y gratitud', 'chalice', 'rose', 0, 0, 6),
('Don Carlos', 'Trabajo y prosperidad', 'classic', 'amber', 0, 0, 7),
('Mi Vela Principal', 'Que nuestra luz ilumine todo el árbol de Navidad', 'star', 'amber', 1, 0, 8);
`;

const PHP_API_CODE = `<?php
// api.php — Backend PHP + PDO MySQL para Noche de Velitas
header('Content-Type: application/json; charset=utf-8');

$pdo = new PDO(
  'mysql:host=localhost;dbname=dia_velitas;charset=utf8mb4',
  'root',
  '',
  [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
);

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
  $stmt = $pdo->query('SELECT * FROM velas ORDER BY orden_camino ASC, id ASC');
  echo json_encode($stmt->fetchAll(PDO::FETCH_ASSOC));
  exit;
}

if ($method === 'POST') {
  $data = json_decode(file_get_contents('php://input'), true);
  $action = $data['action'] ?? 'create';

  if ($action === 'create') {
    $nombre = trim(substr($data['nombre'] ?? '', 0, 40));
    if ($nombre === '') {
      http_response_code(400);
      echo json_encode(['error' => 'El nombre es obligatorio']);
      exit;
    }
    $deseo = trim(substr($data['deseo'] ?? '', 0, 120));
    $forma = in_array($data['forma'] ?? '', ['classic','star','lantern','spiral','chalice']) ? $data['forma'] : 'classic';
    $color = in_array($data['color'] ?? '', ['amber','crimson','ivory','emerald','sky','violet','rose']) ? $data['color'] : 'amber';
    $esPrincipal = !empty($data['es_principal']) ? 1 : 0;

    if ($esPrincipal) {
      $pdo->exec('UPDATE velas SET es_principal = 0');
    }

    $maxOrden = (int)$pdo->query('SELECT COALESCE(MAX(orden_camino), 0) FROM velas')->fetchColumn();
    $stmt = $pdo->prepare('INSERT INTO velas (nombre, deseo, forma, color, es_principal, encendida, orden_camino) VALUES (?, ?, ?, ?, ?, 0, ?)');
    $stmt->execute([$nombre, $deseo, $forma, $color, $esPrincipal, $maxOrden + 1]);

    echo json_encode(['ok' => true, 'id' => $pdo->lastInsertId()]);
    exit;
  }

  if ($action === 'toggle_light') {
    $id = (int)($data['id'] ?? 0);
    $stmt = $pdo->prepare('UPDATE velas SET encendida = NOT encendida WHERE id = ?');
    $stmt->execute([$id]);
    echo json_encode(['ok' => true]);
    exit;
  }

  if ($action === 'light_all') {
    $pdo->exec('UPDATE velas SET encendida = 1');
    echo json_encode(['ok' => true]);
    exit;
  }
}
?>`;

const HTML_PHP_CODE = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Noche de Velitas — 7 de Diciembre</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <header class="topbar">
    <h1>Noche de Velitas · 7 de Diciembre</h1>
    <div class="actions">
      <button id="btnCamino">Camino Largo</button>
      <button id="btnEncender" class="primary">Encender Camino</button>
      <button id="btnArbol">Elevar Árbol de Navidad</button>
    </div>
  </header>

  <main class="layout">
    <section class="escenario">
      <canvas id="velitasCanvas"></canvas>
    </section>

    <aside class="panel">
      <h2>Personaliza tu vela</h2>
      <form id="formVela">
        <div class="paso" data-paso="1">
          <label>1. Nombre en tu vela</label>
          <input type="text" id="nombre" required maxlength="40" placeholder="Tu nombre" />
          <label>Deseo (opcional)</label>
          <input type="text" id="deseo" maxlength="120" placeholder="Paz y luz" />
        </div>
        <div class="paso" data-paso="2">
          <label>2. Forma</label>
          <select id="forma">
            <option value="classic">Clásica</option>
            <option value="star">Estrella</option>
            <option value="lantern">Farol</option>
            <option value="spiral">Espiral</option>
            <option value="chalice">Cáliz</option>
          </select>
        </div>
        <div class="paso" data-paso="3">
          <label>3. Color</label>
          <select id="color">
            <option value="amber">Dorado Miel</option>
            <option value="crimson">Rojo Nochebuena</option>
            <option value="ivory">Blanco Marfil</option>
            <option value="emerald">Verde Esmeralda</option>
            <option value="sky">Azul Medianoche</option>
          </select>
        </div>
        <button type="submit" class="primary">Guardar Vela Principal</button>
      </form>
    </aside>
  </main>

  <script src="app.js"></script>
</body>
</html>`;

const CSS_CODE = `/* styles.css — Noche de Velitas */
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #090d16;
  color: #f1f5f9;
  min-height: 100vh;
}
.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}
.actions { display: flex; gap: 10px; }
button {
  padding: 10px 16px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.15);
  background: #131b2e;
  color: #f8fafc;
  cursor: pointer;
}
button.primary {
  background: #f59e0b;
  color: #090d16;
  font-weight: 600;
  border-color: #f59e0b;
}
.layout {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 20px;
  padding: 20px 24px;
}
#velitasCanvas {
  width: 100%;
  height: 580px;
  border-radius: 12px;
  border: 1px solid rgba(255,255,255,0.1);
  background: #070b14;
}
.panel {
  background: #111827;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.paso { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; }
input, select {
  padding: 10px;
  border-radius: 8px;
  background: #090d16;
  color: #fff;
  border: 1px solid rgba(255,255,255,0.15);
}`;

const JS_CODE = `// app.js — Animación de Camino Largo + Elevación en Árbol de Navidad
const canvas = document.getElementById('velitasCanvas');
const ctx = canvas.getContext('2d');
let velas = [];
let modoArbol = false;
let progresoArbol = 0;

async function cargarVelas() {
  const res = await fetch('api.php');
  velas = await res.json();
}

document.getElementById('formVela').addEventListener('submit', async (e) => {
  e.preventDefault();
  await fetch('api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'create',
      nombre: document.getElementById('nombre').value,
      deseo: document.getElementById('deseo').value,
      forma: document.getElementById('forma').value,
      color: document.getElementById('color').value,
      es_principal: true
    })
  });
  await cargarVelas();
});

document.getElementById('btnEncender').addEventListener('click', () => {
  velas.forEach((v, idx) => {
    setTimeout(() => { v.encendida = 1; }, idx * 280);
  });
  fetch('api.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'light_all' })
  });
});

document.getElementById('btnArbol').addEventListener('click', () => { modoArbol = true; });
document.getElementById('btnCamino').addEventListener('click', () => { modoArbol = false; });

function animar() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  progresoArbol += ((modoArbol ? 1 : 0) - progresoArbol) * 0.05;

  velas.forEach((v, i) => {
    const t = i / Math.max(1, velas.length - 1);
    const caminoX = (0.25 + Math.sin(t * Math.PI * 2) * 0.2 + t * 0.3) * canvas.width;
    const caminoY = (0.3 + t * 0.55) * canvas.height;

    const esMia = Number(v.es_principal) === 1;
    const arbolX = esMia ? canvas.width * 0.5 : canvas.width * (0.5 + ((i % 5) - 2) * 0.09);
    const arbolY = esMia ? canvas.height * 0.18 : canvas.height * (0.35 + Math.floor(i / 4) * 0.14);

    const x = caminoX + (arbolX - caminoX) * progresoArbol;
    const y = caminoY + (arbolY - caminoY) * progresoArbol;
    const alto = esMia ? 56 : 32;

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x - 10, y - alto, 20, alto);
    if (Number(v.encendida) === 1) {
      ctx.beginPath();
      ctx.arc(x, y - alto - 10, esMia ? 14 : 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.fill();
    }
    if (esMia) {
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.nombre, x, y + 18);
    }
  });
  requestAnimationFrame(animar);
}

cargarVelas().then(animar);`;

const FILES = [
  { key: 'sql', filename: 'database.sql', label: 'SQL (MySQL)', content: SQL_CODE },
  { key: 'php', filename: 'api.php', label: 'PHP (API)', content: PHP_API_CODE },
  { key: 'html', filename: 'index.php', label: 'HTML / PHP', content: HTML_PHP_CODE },
  { key: 'css', filename: 'styles.css', label: 'CSS', content: CSS_CODE },
  { key: 'js', filename: 'app.js', label: 'JavaScript', content: JS_CODE },
] as const;

export const CodeExportModal: React.FC<CodeExportModalProps> = ({ isOpen, onClose }) => {
  const [activeKey, setActiveKey] = useState<(typeof FILES)[number]['key']>('sql');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const activeFile = FILES.find((f) => f.key === activeKey) ?? FILES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-4xl bg-[#0E1525] border border-white/15 rounded-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 id="export-modal-title" className="text-base font-semibold text-slate-100">
              Código fuente SQL + PHP + JS + CSS + HTML
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Copia o descarga los archivos para desplegar este proyecto en un servidor PHP y MySQL.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-[#090D16] border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILES.map((file) => (
              <button
                key={file.key}
                type="button"
                onClick={() => setActiveKey(file.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeKey === file.key
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-800/70 text-slate-300 hover:text-white'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Descargar {activeFile.filename}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-5 bg-[#070A12]">
          <pre className="text-xs leading-relaxed text-slate-200 font-mono-code whitespace-pre">
            {activeFile.content}
          </pre>
        </div>
      </div>
    </div>
  );
};
