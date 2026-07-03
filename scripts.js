// Array de canciones del playlist
let playlist = [];
let currentIndex = -1;
let isPlaying = false;
let isShuffle = false;
let repeatMode = 0; // 0 = no repetir, 1 = repetir canción, 2 = repetir playlist
let needsUserGesture = false;

// Diccionario para almacenar letras leídas: {nombreCancionSinExtension: "contenido de la letra"}
let lyricFiles = {};

// Sincronización de Letras (Array de {time: segundos, text: "texto"})
let parsedLyrics = [];
let lastHighlightedIndex = -1;

// Referencia del Audio Real
const audio = new Audio();
audio.crossOrigin = "anonymous";

// Web Audio API para el Visualizador
let audioCtx = null;
let analyser = null;
let sourceNode = null;
let canvas = document.getElementById('visualizer-canvas');
let canvasCtx = canvas.getContext('2d');
let animationFrameId = null;

// Elementos del DOM
const trackTitle = document.getElementById('track-title');
const trackArtist = document.getElementById('track-artist');
const playBtn = document.getElementById('btn-play');
const shuffleBtn = document.getElementById('btn-shuffle');
const repeatBtn = document.getElementById('btn-repeat');
const progressBar = document.getElementById('progress-bar');
const currentTimeEl = document.getElementById('current-time');
const totalDurationEl = document.getElementById('total-duration');
const volumeSlider = document.getElementById('volume-slider');
const volumeIndicator = document.getElementById('volume-indicator');
const lyricsBox = document.getElementById('lyrics-box');
const playlistContainer = document.getElementById('playlist-container');
const songsCounter = document.getElementById('songs-counter');
const vinylRecord = document.getElementById('vinyl-record');
const vinylNeedle = document.getElementById('vinyl-needle');
const themeToggleBtn = document.getElementById('theme-toggle');

// Inicializador del Canvas en carga
window.addEventListener('load', () => {
    resizeCanvas();
    drawIdleVisualizer();
    setupVolume();
    setupTheme();
    trackTitle.innerText = "SUBE TU MÚSICA";
    trackArtist.innerText = "PIXEL CHILL FM";
});

window.addEventListener('resize', () => {
    resizeCanvas();
    if (!isPlaying) drawIdleVisualizer();
});

// Asegurar tamaño adaptativo del lienzo del visualizador
function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight || 150;
}

// --- MANEJO DE ARCHIVOS SUBIDOS ---

// Manejador de carga de directorio (Álbum)
document.getElementById('album-uploader').addEventListener('change', (e) => {
    processUploadedFiles(Array.from(e.target.files));
});

// Manejador de carga de archivos sueltos (Celular/PC)
document.getElementById('files-uploader').addEventListener('change', (e) => {
    processUploadedFiles(Array.from(e.target.files));
});

// Procesar los archivos subidos, separar música de letras
function processUploadedFiles(files) {
    playlist = [];
    lyricFiles = {};

    const audioExtensions = ['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac'];
    const lyricExtensions = ['.lrc', '.txt'];

    // Primera pasada: Buscar y guardar archivos de letras
    files.forEach(file => {
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        const baseName = file.name.substring(0, file.name.lastIndexOf('.')).trim().toLowerCase();
        
        if (lyricExtensions.includes(ext)) {
            const reader = new FileReader();
            reader.onload = function(evt) {
                lyricFiles[baseName] = evt.target.result;
                // Si es la canción que se está reproduciendo ahora, volver a cargar letras
                if (currentIndex !== -1 && playlist[currentIndex] && playlist[currentIndex].cleanName.toLowerCase() === baseName) {
                    parseAndDisplayLyrics(evt.target.result);
                }
            };
            reader.readAsText(file);
        }
    });

    // Segunda pasada: Registrar las canciones de música
    files.forEach(file => {
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();
        if (audioExtensions.includes(ext)) {
            const baseName = file.name.substring(0, file.name.lastIndexOf('.'));
            
            // Parseo del nombre del archivo para separar Artista - Título
            let title = baseName;
            let artist = "Artista Desconocido";
            
            if (baseName.includes('-')) {
                const parts = baseName.split('-');
                artist = parts[0].trim();
                title = parts[1].trim();
            }

            playlist.push({
                title: title,
                artist: artist,
                cleanName: baseName.trim(),
                file: file,
                srcUrl: URL.createObjectURL(file)
            });
        }
    });

    // Ordenar canciones alfabéticamente
    playlist.sort((a, b) => a.title.localeCompare(b.title));

    if (playlist.length > 0) {
        currentIndex = 0;
        updatePlaylistUI();
        loadTrack(currentIndex);
        triggerPlay();
    } else {
        alert("No se encontraron archivos de audio soportados. Intenta de nuevo.");
    }
}

// Actualizar la interfaz de la Lista de Reproducción
function updatePlaylistUI() {
    songsCounter.innerText = `${playlist.length} canciones`;
    playlistContainer.innerHTML = '';

    playlist.forEach((song, index) => {
        const item = document.createElement('div');
        item.className = `p-2 flex justify-between items-center border-b border-b-[var(--color-purple-dark)]/10 cursor-pointer hover:bg-[var(--color-lavender)]/30 ${index === currentIndex ? 'bg-[var(--color-lavender)] font-bold' : ''}`;
        item.onclick = () => {
            currentIndex = index;
            loadTrack(currentIndex);
            triggerPlay();
        };

        const iconColor = 'var(--color-pink-light)';
        const textColor = 'var(--color-purple-dark)';
        const accentColor = 'var(--color-purple-mid)';

        item.innerHTML = `
            <div class="flex items-center gap-2 overflow-hidden mr-2 w-full">
                <span class="w-4 text-center" style="color: ${iconColor};">${index === currentIndex ? '<svg class="w-3 h-3 inline-block" viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M4 2L12 8L4 14V2Z"/></svg>' : index + 1}</span>
                <div class="truncate">
                    <p class="truncate uppercase font-bold text-[8px]" style="color: ${textColor};">${song.title}</p>
                    <p class="text-[7px] truncate" style="color: ${accentColor};">${song.artist}</p>
                </div>
            </div>
            <span class="text-[7px]" style="color: ${accentColor};">LOCAL</span>
        `;
        playlistContainer.appendChild(item);
    });
}

// --- REPRODUCTOR DE AUDIO REAL ---

// Cargar canción seleccionada
function loadTrack(index) {
    if (index < 0 || index >= playlist.length) return;
    
    const track = playlist[index];
    audio.src = track.srcUrl;
    
    trackTitle.innerText = track.title;
    trackArtist.innerText = track.artist;
    
    progressBar.value = 0;
    currentTimeEl.innerText = "00:00";
    totalDurationEl.innerText = "00:00";

    // Buscar letras asociadas en nuestro diccionario de subidas
    const baseKey = track.cleanName.toLowerCase();
    if (lyricFiles[baseKey]) {
        parseAndDisplayLyrics(lyricFiles[baseKey]);
    } else {
        lyricsBox.innerHTML = `
            <div class="my-auto text-lg leading-relaxed px-2" style="color: var(--color-lyrics-active); opacity: 0.7;">
                No se encontró archivo de letras (.lrc / .txt) para esta canción.<br>
                <span class="text-xs" style="opacity: 0.8;">Para sincronizar, sube un archivo con el mismo nombre de la canción.</span>
            </div>
        `;
        parsedLyrics = [];
    }

    updatePlaylistUI();
    resetVinylState();
}

function triggerPlay() {
    initAudioContext();
    audio.play().then(() => {
        isPlaying = true;
        playBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 2H6V14H4V2ZM10 2H12V14H10V2Z" fill="var(--color-purple-dark)"/></svg>';
        playBtn.className = "flex-[1.5] py-3 text-sm pixel-border-soft bg-[var(--color-purple-mid)] hover:bg-[var(--color-purple-mid)] active:translate-y-0.5 flex justify-center items-center";
        vinylRecord.classList.add('spin-active');
        vinylNeedle.style.transform = 'rotate(5deg)';
        startVisualizer();
    }).catch(e => {
        console.info("INFO: La reproducción automática fue bloqueada por el navegador. Esperando interacción del usuario (clic/toque).");
        needsUserGesture = true;
        // Si la reproducción automática falla, esperamos a que el usuario haga clic en cualquier lugar.
        window.addEventListener('click', handleFirstGesture, { once: true });
        window.addEventListener('touchend', handleFirstGesture, { once: true });
    });
}

function togglePlay() {
    if (playlist.length === 0) return;
    initAudioContext();

    if (isPlaying) {
        audio.pause();
        isPlaying = false;
        playBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 2L12 8L4 14V2Z" fill="var(--color-purple-dark)"/></svg>'; // El ícono usa el color de texto
        playBtn.className = "flex-[1.5] py-3 text-sm pixel-border-soft bg-[var(--color-bg-dark)] hover:bg-[var(--color-pink-mid)] active:translate-y-0.5 flex justify-center items-center";
        vinylRecord.classList.remove('spin-active');
        vinylNeedle.style.transform = 'rotate(-15deg)';
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        drawIdleVisualizer();
    } else {
        triggerPlay();
    }
}

function nextTrack() {
    if (playlist.length === 0) return;
    
    if (isShuffle) {
        currentIndex = Math.floor(Math.random() * playlist.length);
    } else {
        currentIndex = (currentIndex + 1) % playlist.length;
    }
    
    loadTrack(currentIndex);
    triggerPlay();
}

function prevTrack() {
    if (playlist.length === 0) return;
    currentIndex = (currentIndex - 1 + playlist.length) % playlist.length;
    loadTrack(currentIndex);
    triggerPlay();
}

function toggleShuffle() {
    isShuffle = !isShuffle;
    shuffleBtn.classList.toggle('active', isShuffle);
}

function toggleRepeat() {
    repeatMode = (repeatMode + 1) % 3;
    const repeatIcon = repeatBtn.querySelector('svg');
    const repeatOneIcon = '<svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 2H6V6H8V2H10V8H4V2ZM2 8C2 4.68629 4.68629 2 8 2H12L10 0V4L12 6H8C5.79086 6 4 7.79086 4 10H2V8ZM14 8V6H12C10.2091 6 8 7.79086 8 10H10C10 8.89543 10.8954 8 12 8H14Z" fill="var(--color-purple-mid)"/></svg>';
    const repeatAllIcon = '<svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 8C2 4.68629 4.68629 2 8 2H12L10 0V4L12 6H8C5.79086 6 4 7.79086 4 10H2V8ZM14 8V6H12C10.2091 6 8 7.79086 8 10H10C10 8.89543 10.8954 8 12 8H14Z" fill="var(--color-purple-mid)"/></svg>';

    switch (repeatMode) {
        case 0: // No repetir
            repeatBtn.classList.remove('active');
            repeatBtn.innerHTML = repeatAllIcon;
            break;
        case 1: // Repetir canción
            repeatBtn.classList.add('active');
            repeatBtn.innerHTML = repeatOneIcon;
            break;
        case 2: // Repetir playlist
            repeatBtn.classList.add('active');
            repeatBtn.innerHTML = repeatAllIcon;
            break;
    }
}

function resetVinylState() {
    vinylRecord.classList.remove('spin-active');
    vinylNeedle.style.transform = 'rotate(-15deg)';
}

// --- METADATOS Y TIEMPO ---

audio.addEventListener('durationchange', () => {
    totalDurationEl.innerText = formatTime(audio.duration);
});

audio.addEventListener('timeupdate', () => {
    if (audio.duration) {
        const currentPercent = (audio.currentTime / audio.duration) * 100;
        progressBar.value = currentPercent;
        currentTimeEl.innerText = formatTime(audio.currentTime);
        updateLyricsSycronization(audio.currentTime);
    }
});

progressBar.addEventListener('input', () => {
    if (audio.duration) {
        audio.currentTime = (progressBar.value / 100) * audio.duration;
    }
});

audio.addEventListener('ended', () => {
    switch (repeatMode) {
        case 1: // Repetir canción
            audio.currentTime = 0;
            triggerPlay();
            break;
        case 2: // Repetir playlist
            nextTrack();
            break;
        default: // No repetir (y no es la última canción)
            if (currentIndex < playlist.length - 1 || isShuffle) {
                nextTrack();
            } else {
                // La playlist ha terminado
                isPlaying = false;
                playBtn.innerHTML = '<svg class="w-4 h-4" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 2L12 8L4 14V2Z" fill="var(--color-purple-dark)"/></svg>';
                playBtn.className = "flex-[1.5] py-3 text-sm pixel-border-soft bg-[var(--color-bg-dark)] hover:bg-[var(--color-pink-mid)] active:translate-y-0.5 flex justify-center items-center";
                resetVinylState();
                if (animationFrameId) cancelAnimationFrame(animationFrameId);
                drawIdleVisualizer();
            }
    }
});

function formatTime(seconds) {
    if (isNaN(seconds)) return "00:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function setupVolume() {
    volumeSlider.addEventListener('input', () => {
        audio.volume = volumeSlider.value / 100;
        volumeIndicator.innerText = `${volumeSlider.value}%`;
    });
}

function handleFirstGesture() {
    if (needsUserGesture) {
        needsUserGesture = false;
        triggerPlay();
    }
}

// --- STREAMING_CHUNK: Lógica de Parseo de Letras (.lrc y .txt) ---

function parseAndDisplayLyrics(text) {
    parsedLyrics = [];
    lyricsBox.innerHTML = '';
    
    const lines = text.split('\n');
    const lrcRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

    let isLRC = false;

    lines.forEach((line, index) => {
        const match = lrcRegex.exec(line);
        if (match) {
            isLRC = true;
            const mins = parseInt(match[1], 10);
            const secs = parseInt(match[2], 10);
            const ms = parseInt(match[3], 10);
            
            // Tiempo total convertido a segundos
            const totalSecs = mins * 60 + secs + (ms / 100);
            const lyricText = match[4].trim();
            
            if (lyricText) {
                parsedLyrics.push({ time: totalSecs, text: lyricText, id: `lyric-line-${index}` });
            }
        } else {
            // Si no tiene tags de tiempo, procesamos como línea de texto regular
            const trimmed = line.trim();
            if (trimmed && !line.startsWith('[')) {
                parsedLyrics.push({ text: trimmed, id: `lyric-line-${index}` });
            }
        }
    });

    // Renderizar letras en pantalla
    if (parsedLyrics.length > 0) {
        parsedLyrics.forEach((lyric) => {
            const lineDiv = document.createElement('div');
            lineDiv.id = lyric.id;
            lineDiv.className = "transition-all duration-300 py-1 text-[var(--color-purple-dark)] opacity-60 hover:opacity-100 cursor-pointer";
            lineDiv.innerText = lyric.text;
            
            // Permite saltar a ese tiempo de la canción haciendo clic en la letra
            if (isLRC && lyric.time !== undefined) {
                lineDiv.onclick = () => {
                    audio.currentTime = lyric.time;
                };
            }
            
            lyricsBox.appendChild(lineDiv);
        });
    } else {
        lyricsBox.innerHTML = `<div class="text-[var(--color-purple-mid)] m-auto leading-relaxed" style="color: var(--color-purple-mid)">${text}</div>`;
    }
}

// Sincronizar resaltado de karaoke en tiempo real
function updateLyricsSycronization(currentTime) {
    if (parsedLyrics.length === 0 || parsedLyrics[0].time === undefined) return;

    let activeIndex = -1;
    
    // Buscar la línea de letra correspondiente al tiempo actual
    for (let i = 0; i < parsedLyrics.length; i++) {
        if (currentTime >= parsedLyrics[i].time) {
            activeIndex = i;
        } else {
            break;
        }
    }

    if (activeIndex !== -1 && activeIndex !== lastHighlightedIndex) {
        // Quitar resaltado anterior
        if (lastHighlightedIndex !== -1 && parsedLyrics[lastHighlightedIndex]) {
            const prevEl = document.getElementById(parsedLyrics[lastHighlightedIndex].id);
            if (prevEl) {
                prevEl.className = "transition-all duration-300 py-1 text-[var(--color-purple-dark)] opacity-60 hover:opacity-100 cursor-pointer";
                prevEl.style.fontSize = "24px";
            }
        }

        // Resaltar línea activa
        const activeEl = document.getElementById(parsedLyrics[activeIndex].id);
        if (activeEl) {
            activeEl.className = "transition-all duration-300 py-1 text-[var(--color-lyrics-active)] font-bold";
            activeEl.style.fontSize = "32px";
            
            // Scroll suave para mantener centrada la línea activa
            lyricsBox.scrollTo({
                top: activeEl.offsetTop - (lyricsBox.clientHeight / 2) + (activeEl.clientHeight / 2),
                behavior: 'smooth'
            });
        }

        lastHighlightedIndex = activeIndex;
    }
}

// --- STREAMING_CHUNK: Visualizador Gráfico Web Audio API Real ---

function initAudioContext() {
    if (audioCtx) return;

    try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64; // Bajo fft para un visualizador estilo pixel de barras anchas
        
        sourceNode = audioCtx.createMediaElementSource(audio);
        sourceNode.connect(analyser);
        analyser.connect(audioCtx.destination);
        
        document.getElementById('visualizer-status').innerText = "REALTIME AUDIO";
    } catch (e) {
        console.warn("AudioContext bloqueado o no soportado por navegador antiguo.", e);
    }
}

function startVisualizer() {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    
    const bufferLength = analyser ? analyser.frequencyBinCount : 16;
    const dataArray = new Uint8Array(bufferLength);

    function draw() {
        animationFrameId = requestAnimationFrame(draw);

        if (analyser) {
            analyser.getByteFrequencyData(dataArray);
        } else {
            // Generador alternativo de ondas para simular actividad si no hay permiso o se usa demo sintética
            for (let i = 0; i < dataArray.length; i++) {
                dataArray[i] = Math.sin(Date.now() * 0.01 + i) * 30 + 50;
            }
        }

        // Limpiar el canvas en lugar de rellenarlo para que el fondo sea transparente
        canvasCtx.clearRect(0, 0, canvas.width, canvas.height);

        const barWidth = Math.ceil(canvas.width / bufferLength);
        let barHeight;
        let x = 0;

        for (let i = 0; i < bufferLength; i++) {
            // Mapear alturas de forma pixelada
            barHeight = (dataArray[i] / 255) * canvas.height * 0.85;

            // Colores alternados violetas/rosas pastel en retro
            const colorVal = Math.floor((dataArray[i] / 255) * 100);
            canvasCtx.fillStyle = `hsl(${340 + (i * 2)}, 100%, ${60 + colorVal / 4}%)`; // Tonos rojos/rosados

            // Dibujar barra con pasos estilo píxel (paso a paso rígido)
            const pixelHeight = Math.max(4, Math.floor(barHeight / 6) * 6);
            const drawY = canvas.height - pixelHeight;

            canvasCtx.fillRect(x, drawY, barWidth - 4, pixelHeight);

            x += barWidth;
        }
    }

    draw();
}

function drawIdleVisualizer() {
    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    // Limpiar el canvas para mantener la transparencia
    canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Dibujar una onda sinusoidal lenta pixelada cuando el reproductor está detenido
    canvasCtx.fillStyle = 'var(--color-pink-mid)';
    const points = 16;
    const barWidth = canvas.width / points;
    
    for (let i = 0; i < points; i++) {
        const sineVal = Math.sin(Date.now() * 0.002 + i * 0.5) * 15 + 20;
        const pixelHeight = Math.floor(sineVal / 6) * 6;
        canvasCtx.fillRect(i * barWidth, canvas.height - pixelHeight - 4, barWidth - 3, pixelHeight);
    }
    
    animationFrameId = requestAnimationFrame(drawIdleVisualizer);
}


// --- MANEJO DE TEMA OSCURO/CLARO ---
function setupTheme() {
    const savedTheme = localStorage.getItem('pixel-chill-theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 0C12.4183 0 16 3.58172 16 8C16 12.4183 12.4183 16 8 16C3.58172 16 0 12.4183 0 8C0 3.58172 3.58172 0 8 0ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2Z" fill="white"/></svg>';
    } else {
        document.body.classList.remove('dark-theme');
        themeToggleBtn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 2C4 3 2 5 2 8C2 11.3137 4.68629 14 8 14C11 14 13 12 14 10C11 11 8 10 8 6C8 4 9 2 11 2C9 2 7 2 6 2Z" fill="white"/></svg>';
    }

    // Aplicar el tema inicial correcto
    if (localStorage.getItem('pixel-chill-theme') === 'dark') {
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 0C12.4183 0 16 3.58172 16 8C16 12.4183 12.4183 16 8 16C3.58172 16 0 12.4183 0 8C0 3.58172 3.58172 0 8 0ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2Z" fill="white"/></svg>';
    }

    themeToggleBtn.addEventListener('click', () => {
        if (document.body.classList.contains('dark-theme')) {
            document.body.classList.remove('dark-theme');
            localStorage.setItem('pixel-chill-theme', 'light');
            themeToggleBtn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 2C4 3 2 5 2 8C2 11.3137 4.68629 14 8 14C11 14 13 12 14 10C11 11 8 10 8 6C8 4 9 2 11 2C9 2 7 2 6 2Z" fill="white"/></svg>';
        } else {
            document.body.classList.add('dark-theme');
            localStorage.setItem('pixel-chill-theme', 'dark');
            themeToggleBtn.innerHTML = '<svg class="w-5 h-5" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 0C12.4183 0 16 3.58172 16 8C16 12.4183 12.4183 16 8 16C3.58172 16 0 12.4183 0 8C0 3.58172 3.58172 0 8 0ZM8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2Z" fill="white"/></svg>';
        }
    });
}


// --- SISTEMA DE PESTAÑAS PARA MÓVILES ---

function switchTab(tabId) {
    const playerSide = document.getElementById('panel-player-side');
    const playerMain = document.getElementById('panel-player-main');
    const lyricsPanel = document.getElementById('panel-lyrics');
    const playlistPanel = document.getElementById('panel-playlist');

    const tabPlayer = document.getElementById('tab-player');
    const tabLyrics = document.getElementById('tab-lyrics');
    const tabPlaylist = document.getElementById('tab-playlist');

    // Resetear estados activos en UI de pestañas
    [tabPlayer, tabLyrics, tabPlaylist].forEach(tab => {
        tab.className = "flex-1 py-2 text-[9px] text-center bg-[var(--color-pink-light)] text-white border-2 border-transparent flex items-center justify-center gap-1";
    });

    // Ocultar todos los paneles en móvil
    [playerSide, playerMain, lyricsPanel, playlistPanel].forEach(p => p.classList.add('hidden'));
    // Asegurarse que los paneles de escritorio también se oculten si estaban visibles
    lyricsPanel.classList.remove('lg:flex');
    playlistPanel.classList.remove('lg:block');

    if (tabId === 'player') {
        [playerSide, playerMain].forEach(p => p.classList.remove('hidden'));
        tabPlayer.className = "flex-1 py-2 text-[9px] text-center bg-white border-2 border-[var(--color-purple-dark)] text-[var(--color-purple-dark)] flex items-center justify-center gap-1";
    } else if (tabId === 'lyrics') {
        lyricsPanel.classList.remove('hidden');
        lyricsPanel.classList.remove('lg:flex'); // Forzar visualización en móvil, sobreescribiendo la clase de escritorio
        lyricsPanel.classList.add('flex');
        tabLyrics.className = "flex-1 py-2 text-[9px] text-center bg-white border-2 border-[var(--color-purple-dark)] text-[var(--color-purple-dark)] flex items-center justify-center gap-1";
    } else if (tabId === 'playlist') {
        playlistPanel.classList.remove('hidden');
        tabPlaylist.className = "flex-1 py-2 text-[9px] text-center bg-white border-2 border-[var(--color-purple-dark)] text-[var(--color-purple-dark)] flex items-center justify-center gap-1";
    }
}