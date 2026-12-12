# Noche de Velitas — Camino de Luz

Aplicación web interactiva para celebrar el Día de las Velitas. Cada visitante puede personalizar una vela con su nombre, forma, color y deseo. Después de encenderla, la vela recorre el camino de luz y participa en la formación del árbol de Navidad de 1.000 velitas.

## Contenido

- [Características](#características)
- [Tecnologías utilizadas](#tecnologías-utilizadas)
- [Requisitos](#requisitos)
- [Instalación rápida en Windows](#instalación-rápida-en-windows)
- [Instalación detallada con XAMPP y MySQL](#instalación-detallada-con-xampp-y-mysql)
- [Configuración de variables](#configuración-de-variables)
- [Comandos disponibles](#comandos-disponibles)
- [Cómo usar la aplicación](#cómo-usar-la-aplicación)
- [Base de datos](#base-de-datos)
- [Respaldo local sin MySQL](#respaldo-local-sin-mysql)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Solución de problemas](#solución-de-problemas)
- [Publicación de una versión de producción](#publicación-de-una-versión-de-producción)

## Características

- Escena 3D nocturna con Three.js.
- Camino de velas y árbol de Navidad de 1.000 velitas.
- Ángel guía y animación de encendido progresivo.
- Canción navideña con control de sonido.
- Personalización en tres pasos: nombre, forma y color.
- Formas disponibles: clásica, cuadrada y corazón.
- Campo opcional para escribir un deseo.
- Nombre visible dentro de la vela personalizada.
- Guardado de velas por sesión de navegador.
- Persistencia principal en MySQL.
- Respaldo automático en `data/velitas.json` cuando MySQL no está disponible.

## Tecnologías utilizadas

- React 19 y React DOM.
- TypeScript.
- Vite 8.
- Express 4 para el servidor local y la API.
- Three.js para la escena 3D.
- Tailwind CSS 4.
- Lucide React para iconos.
- MySQL mediante `mysql2`.
- Node.js y npm.

## Requisitos

1. Windows 10 u 11.
2. Node.js 20.19 o superior, o Node.js 22.12 o superior.
3. npm, incluido con Node.js.
4. XAMPP si quieres usar MySQL y guardar los datos en la base de datos.
5. Microsoft Edge, Google Chrome o Firefox actualizado.

Verifica Node.js y npm con:

```powershell
node --version
npm --version
```

## Instalación rápida en Windows

### Opción A: archivo automático

1. Abre la carpeta:

   `C:\xampp\htdocs\noche de velitas`

2. Haz doble clic en `iniciar-velitas.bat`.
3. Espera la instalación inicial.
4. Abre [http://localhost:3000](http://localhost:3000).

El archivo instala las dependencias si no existe `node_modules` y después inicia el servidor.

### Opción B: PowerShell

```powershell
cd "C:\xampp\htdocs\noche de velitas"
npm install
npm run dev
```

Luego abre:

```text
http://localhost:3000
```

Mantén abierta la ventana de PowerShell mientras uses la aplicación. Para detener el servidor, presiona `Ctrl + C`.

## Instalación detallada con XAMPP y MySQL

### 1. Iniciar MySQL

1. Abre **XAMPP Control Panel**.
2. Pulsa **Start** en el módulo **MySQL**.
3. Comprueba que MySQL use el puerto `3306`.
4. Apache no es obligatorio para esta aplicación: Node.js sirve la web en el puerto `3000`.

### 2. Crear la configuración local

Copia `.env.example` como `.env`:

```powershell
Copy-Item .env.example .env
```

Revisa este contenido:

```env
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=
MYSQL_DATABASE=dia_velitas
```

Si el usuario `root` tiene contraseña, escríbela en `MYSQL_PASSWORD`.

### 3. Instalar e iniciar

```powershell
npm install
npm run dev
```

La aplicación estará en `http://localhost:3000`.

### 4. Crear las tablas manualmente

El servidor intenta crear automáticamente la base `dia_velitas` y las tablas. Si prefieres usar phpMyAdmin:

1. Abre [http://localhost/phpmyadmin](http://localhost/phpmyadmin).
2. Entra en **Importar**.
3. Selecciona `database.sql`.
4. Pulsa **Continuar**.
5. Reinicia `npm run dev`.

## Configuración de variables

Usa `.env.example` como plantilla. No subas `.env` a Git si contiene contraseñas.

| Variable | Predeterminado | Descripción |
|---|---:|---|
| `MYSQL_HOST` | `127.0.0.1` | Dirección de MySQL |
| `MYSQL_PORT` | `3306` | Puerto de MySQL |
| `MYSQL_USER` | `root` | Usuario de la base de datos |
| `MYSQL_PASSWORD` | vacío | Contraseña de MySQL |
| `MYSQL_DATABASE` | `dia_velitas` | Base de datos usada por la app |
| `PORT` | `3000` | Puerto de la aplicación web |

Después de cambiar `.env`, reinicia el servidor.

## Comandos disponibles

```powershell
# Instalar dependencias
npm install

# Iniciar desarrollo local
npm run dev

# Revisar TypeScript
npm run lint

# Crear versión optimizada
npm run build

# Previsualizar el resultado de Vite
npm run preview

# Iniciar el servidor definido en package.json
npm run start
```

Comprobación recomendada:

```powershell
npm run lint
npm run build
```

## Cómo usar la aplicación

1. Abre `http://localhost:3000`.
2. Pulsa **Diseñar mi vela**.
3. Escribe el nombre.
4. Pulsa **Siguiente**.
5. Elige una forma: **Clásica**, **Cuadrada** o **Corazón**.
6. Pulsa **Siguiente**.
7. Elige el color de la luz.
8. Escribe un deseo opcional.
9. Pulsa **Encender mi vela**.
10. Observa el camino de luz y la formación del árbol.

Los navegadores pueden bloquear el audio automático. Si no se escucha la canción, pulsa el botón **Sonido** dentro de la aplicación.

## Base de datos

La aplicación usa la base `dia_velitas` con estas tablas:

### `users`

Guarda el identificador de sesión del navegador y el nombre asociado.

- `id`: identificador interno.
- `session_id`: sesión del visitante.
- `display_name`: nombre del visitante.
- `created_at`: fecha de creación.

### `candles`

Guarda las velas personalizadas.

- `id`: identificador de la vela.
- `user_id`: usuario dueño.
- `name`: nombre mostrado.
- `wish`: deseo escrito.
- `shape`: forma, por ejemplo `classic`, `square` o `heart`.
- `color`: color seleccionado.
- `is_lit`: estado de encendido.
- `path_order`: posición en el camino.
- `created_at`: fecha de creación.

Rutas principales de la API:

| Método | Ruta | Función |
|---|---|---|
| `GET` | `/api/candles` | Cargar velas |
| `POST` | `/api/candles` | Crear o actualizar la vela principal |
| `PATCH` | `/api/candles/:id/light` | Encender o apagar una vela |
| `POST` | `/api/candles/reset-lights` | Reiniciar luces |
| `POST` | `/api/candles/light-all` | Encender todas las velas |

## Respaldo local sin MySQL

Si MySQL está apagado, tiene una contraseña incorrecta o no puede conectarse, la aplicación guarda la vela principal en:

```text
data/velitas.json
```

Así puedes continuar probando la experiencia 3D sin perder la personalización. Cuando MySQL esté configurado, la aplicación usará la base de datos.

No borres `data/velitas.json` mientras el servidor esté ejecutándose. Haz una copia de seguridad antes de moverlo o editarlo.

## Estructura del proyecto

```text
noche de velitas/
├── assets/                  Recursos visuales y audio
├── data/                    Respaldo local de velas
├── public/                  Archivos públicos
├── src/
│   ├── components/
│   │   ├── CandleSvg.tsx    Vista previa de la vela
│   │   ├── PersonalizationWizard.tsx
│   │   ├── PersonalizationModal.tsx
│   │   ├── VelitasStage.tsx Escena alternativa 2D
│   │   ├── VelitasStage3D.tsx Escena principal 3D
│   │   └── three/            Modelos y objetos Three.js
│   ├── types/candle.ts       Formas y colores
│   ├── utils/sound.ts        Música y efectos
│   ├── App.tsx               Estado principal y API
│   └── index.css             Estilos y animaciones
├── database.sql              Estructura MySQL
├── server.ts                 Servidor Express y API
├── vite.config.ts            Configuración de Vite
├── .env.example              Plantilla de configuración
├── iniciar-velitas.bat       Inicio automático en Windows
├── package.json              Dependencias y comandos
└── README.md                 Esta documentación
```

## Solución de problemas

### El navegador no puede acceder al sitio

Comprueba que PowerShell siga abierto y que el servidor muestre:

```text
Noche de Velitas server running on http://localhost:3000
```

Reinicia con:

```powershell
npm run dev
```

### El puerto 3000 está ocupado

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
```

Puedes usar otro puerto:

```powershell
$env:PORT=3001
npm run dev
```

Abre `http://localhost:3001`.

### MySQL muestra “Access denied for user root”

1. Comprueba que MySQL esté iniciado en XAMPP.
2. Revisa `MYSQL_PASSWORD` en `.env`.
3. Confirma el puerto `3306`.
4. Si no conoces la contraseña, puedes usar el respaldo en `data/velitas.json`.

### Aparece un error 503 al guardar

Reinicia el servidor después de modificar `.env`:

```powershell
Ctrl + C
npm run dev
```

La versión actual también tiene respaldo local automático si MySQL no responde.

### La canción no se escucha

Pulsa **Sonido** dentro de la aplicación y revisa el volumen de Windows. El navegador puede bloquear la reproducción automática hasta que el usuario interactúe con la página.

### La escena 3D se ve lenta

- Cierra aplicaciones pesadas.
- Usa un navegador actualizado.
- Actualiza el controlador de la tarjeta gráfica.
- Comprueba que el navegador tenga aceleración gráfica activa.

### Las dependencias están dañadas

Detén el servidor y reinstala:

```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
npm install
npm run lint
npm run build
```

## Publicación de una versión de producción

Genera los archivos optimizados con:

```powershell
npm run build
```

El resultado se crea en `dist/`. Antes de usarlo en otro equipo:

1. Copia el proyecto sin `node_modules`.
2. Ejecuta `npm install`.
3. Configura `.env` con las credenciales correctas.
4. Inicia MySQL y crea `dia_velitas`.
5. Ejecuta `npm run build`.
6. Inicia el servidor con `npm run start` o con el proceso Node configurado para el proyecto.
7. Nunca publiques `.env` ni contraseñas.

## Información rápida

- Proyecto: **Noche de Velitas — Camino de Luz**
- Carpeta local: `C:\xampp\htdocs\noche de velitas`
- URL: `http://localhost:3000`
- Base de datos: `dia_velitas`
- Configuración: `.env`
- Respaldo: `data/velitas.json`
- Inicio automático: `iniciar-velitas.bat`
