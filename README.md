# 📻 Pixel-Chill-FM (Pixel Chill OS Player)

¡Bienvenido a **Pixel Chill FM**! Un reproductor de audio web interactivo con una marcada estética retro de tipo *pixel art*. Emula la interfaz de un sistema operativo clásico ("Pixel Chill OS") dentro de una ventana de navegador simulada, diseñado específicamente para ambientar sesiones de estudio, programación (*coding*) o relajación (*cozy relax*).

El reproductor permite cargar archivos de música locales, procesar y sincronizar letras en formato de karaoke, y cuenta con un visualizador de frecuencias de audio dinámico y reactivo en tiempo real.

---

## 📸 Presentación de la Interfaz

<p align="center">
  <img src="presentacion.png" alt="Vista previa de la interfaz de Pixel Chill FM" width="90%">
</p>

---

## ✨ Características Principales

- **Estética Retro de Sistema Operativo:** Ventana simulada de 16 bits con botones decorativos de control (minimizar, maximizar, cerrar), barra de dirección url y reloj digital.
- **Carga de Música Flexible (Álbumes / Carpetas):** Soporte doble para arrastrar o subir carpetas enteras de música mediante directorios, o archivos individuales a través de un cargador adaptado para smartphones.
- **Sincronización de Letras (Karaoke Real-Time):** Lee de manera asíncrona archivos de texto estáticos (`.txt`) o dinámicos (`.lrc`). Si el archivo tiene el mismo nombre que la canción, las letras se sincronizarán línea por línea con tipografía retro (`VT323`). Puedes hacer clic en una línea para saltar a ese tiempo de la canción.
- **Visualizador de Audio Reactivo (Web Audio API):** Genera barras pixeladas animadas en la paleta de HSL que responden de forma fidedigna a las frecuencias físicas de tu música mediante análisis de transformada rápida de Fourier (`fftSize: 64`). Si la música se detiene, el canvas renderiza una onda sinusoidal de espera.
- **Elementos Físicos Animados:** Incluye un disco de vinilo decorativo que rota de manera fluida al reproducir música y una aguja fonográfica mecánica que se posa sobre el plato de manera automática.
- **Ciclo de Día / Noche Dinámico:** Cuenta con un interruptor de tema claro/oscuro que alterna instantáneamente los estilos CSS de la app. Esto transmuta el fondo del paisaje de un cielo nocturno estrellado a un amanecer diurno lavanda.
- **Diseño Mobile-First con Sistema de Pestañas:** La maquetación con Tailwind oculta las columnas paralelas en pantallas de smartphones e inyecta una barra de navegación por pestañas (`PLAYER`, `LETRA`, `LISTA`) para optimizar el espacio de interacción.

---

## 🛠️ Controles e Interacciones del Reproductor

La consola central de comandos incluye soporte nativo para los siguientes modos:
- **Barra de progreso deslizable:** Permite adelantar o retrasar el tiempo actual de la pista en reproducción.
- **Shuffle (Aleatorio):** Alterna el orden de reproducción eligiendo índices al azar.
- **Controles Básicos:** Botones para saltar a la canción anterior, reproducir/pausar y pasar a la siguiente canción del álbum.
- **Modos de repetición:** Permite configurar un ciclo de bucle infinito (Desactivado $\rightarrow$ Repetir Canción Actual $\rightarrow$ Repetir Álbum Completo).
- **Atenuador de Volumen:** Control deslizante estilizado que modifica el volumen del nodo de reproducción en tiempo real.

---

## 🚀 Tecnologías Utilizadas
- **HTML5 Semántico:** Contenedores multimedia y estructuración de la interfaz simulada.

- **Tailwind CSS:** Gestión fluida de layouts para lograr una visualización en 3 columnas en ordenadores y pestañas adaptativas en terminales móviles.

- **CSS Custom Properties (Variables):** Administración ágil de paletas de color con reasignaciones específicas para el comportamiento del .dark-theme.

- **Web Audio API:** Creación de un AnalyserNode y mapeo de datos binarios (Uint8Array) para graficar frecuencias reales directamente sobre un elemento <canvas>.

- **FileReader API:** Mecanismo asíncrono en JavaScript para leer y parsear cadenas de texto plano locales en memoria sin necesidad de subidas a servidores backend.

- **Google Fonts:** Fuentes integradas de soporte pixelado como 'Press Start 2P' y 'VT323'.

---

## 💻 Ejecución Local
Dado que todo el procesamiento se ejecuta estrictamente del lado del cliente (frontend), no se requieren compiladores ni servidores Node.js.

1. Clona el repositorio en tu ordenador local:
   git clone [https://github.com/tu-usuario/Pixel-Chill-FM.git](https://github.com/tu-usuario/Pixel-Chill-FM.git)
2. Abre el directorio del proyecto.
3. Abre el archivo pixel_chill_fm_player.html directamente en tu navegador web.

---

## 📂 Arquitectura de Archivos del Proyecto

El repositorio se organiza de forma compacta y modular bajo la siguiente estructura:

```text
Pixel-Chill-FM/
├── pixel_chill_fm_player.html   # Estructura principal de la app y maquetación responsiva.
├── README.md                    # Documentación del proyecto.
├── presentacion.png             # Imagen ilustrativa para el README.
├── styles.css                   # Definiciones de paletas HSL, variables CSS de tema y bordes rígidos.
└── scripts.js                   # Lógica del reproductor, FileReader, parseo de LRC y Web Audio API.
