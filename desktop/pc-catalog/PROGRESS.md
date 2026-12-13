PC ? pc-rebuild (base pc-original). Android 0.58 como referencia. Sin dise?o nuevo.
Motor yt-dlp + dos pistas WebView2. Reserva para audio, verificaci?n al reintentar, precarga, fundido cos/sin. Descargas Rust directas (3), offline por ID. Mixes, favoritos, ranking, temporizador y ficha b?sica de artista.
Pendiente: probar proveedores y reinicio offline, medir recursos/latencia, EQ, ampliar perfiles y comprobar paridad de letras/HD. Sin cambios sociales. Rust local en ../HikibiBox/.build-tools.

Motor 12/12: Rust directo YouTube, Opus, lectura parcial hibiaudio.localhost, WebView2. Sin MPV. yt-dlp de respaldo.
node scripts/audio-speed.cjs dQw4w9WgXcQ kJQP7kiw5Fk 9bZkp7q19f0
ms busqueda/extraccion/HTTP hasta cabeceras/bloque/canplay/reloj desde solicitud
1150/220/38/73/144/411; 795/180/31/62/71/261; 750/173/10/21/38/224.
Base eac952e dos primeros: 3648/6416 y 3011/5996, ambos ERR_BLOCKED_BY_ORB.
node scripts/audio-speed.cjs --click: resultados 1356 ms, clic a reloj 515 ms, 10 s continuos. WebView2 silenciado, perfil aislado. 6 tests Rust. Binario release/motor-rust.

## PC libmpv 2026-12-12
Backup backup/pre-libmpv (914cfe4). scripts/mpv-setup.ps1 antes de compilar. Rust + 2 decks libmpv. release/motor-libmpv/hikibibox.exe y pruebas.json. 13 tests Rust. 6/6 completas sin precarga (2 YouTube, 4 Audius), 392-2056 ms hasta audio-pts, sin pausas detectadas. Crossfade 3 s verificado. Pruebas silenciadas. En ronda previa Despacito con yt-dlp 11 s, Uptown Funk no disponible. SoundCloud requiere SOUNDCLOUD_ACCESS_TOKEN para ruta nativa, sin validar. Pendiente reconexion bajo corte forzado.

PC motor-libmpv-02. HTTP 403 en rangos finales de YouTube. Respaldo HLS del mismo video mediante yt-dlp + libmpv. Cinco pistas completas sin pausas detectadas, 6234-7449 ms. Crossfade correcto. 13 tests Rust. Pendiente reducir demora del respaldo.

PC motor-libmpv-03. 403 y espera de extractor agotada en tercera solicitud reproducidos. Cola 3/3, CDN limitado, HLS comprobado, log en LocalAppData/com.hikibibox.desktop/logs/playback.log. Reinicio inducido Opus a AAC en 12.02 s. 6/6 completas en paralelo (1.88-11.01 s), 13 tests Rust. Portadas de origen 12/12 sin consultas extra. Acceso Prueba 03 independiente. No se reprodujo el fallo universal.

PC 05: release/motor-05. Java persistente (JDK instalado) + NewPipe 0.27.1 sin /next, Rust y yt-dlp de respaldo. Compilar node scripts/newpipe-build.cjs antes de Cargo. Cache HIKIBI_AUDIO_CACHE_MB=512 (16-4096), enlaces 90 s. 6/6 completas, 5 <2 s, sin yt-dlp. Medidas pruebas.json. JVM inicializada antes de medir.

PC 06. Rama pc-design, respaldo backup/pre-design-05. HTML en design/reference.html. Desktop usa usePlayer compartido, interfaz previa en src/legacy.tsx y playerControls.tsx. Ejecutable release/interfaz-06. scripts/desktop-test.cjs con perfil aislado, 16 tests Node y 13 Rust. Sin servicio Google/chat identificado. Vista de video animada con enlace externo. No se probaron descargas reales ni importaciones externas completas.

PC 07 · Windows x64 · pc-catalog. Respaldo backup/desktop-06. Catálogo Music, artistas y álbumes por ID, mixes, biblioteca e importación, ganancia inicial, mascota y diseño adaptable. E2E con perfil aislado de 390 a 3840 px y reproducción real. Node 16/16. Rust 13 correctas, una omitida. Memoria privada 233/256 MiB (reposo/reproducción), meta pendiente. No se verificó autenticación social remota ni importación externa completa. Código independiente en desktop/pc-catalog de la rama pc-catalog-07. Requiere Java 17+ y WebView2.
