# Distribución de HiKibi Box para PC

El instalador incluye tools/audio y crea el acceso a la aplicación. El ZIP portable contiene el EXE, tools y licencias; hay que extraerlo completo. No mover solamente el EXE.

Repositorio configurado: https://github.com/Box-Hibi/Hikibi-Box

La clave privada de actualizaciones queda fuera de este proyecto, en la carpeta .hikibibox-signing del usuario de Windows. Haz una copia privada de esa carpeta: perderla impide firmar nuevas actualizaciones para las instalaciones existentes. Nunca subirla a GitHub. La app incluye solo la clave pública.

Para preparar una versión: actualizar la versión solo con aprobación del propietario y ejecutar scripts/build-desktop.ps1. Se producen instalador firmado, firma .sig y latest.json. Publicar los tres en el release cuyo tag coincida con v y la versión. El ZIP portable es adicional. No se ha publicado nada automáticamente.

La app consulta latest.json una vez al inicio. Descarga e instala solo al aceptar el aviso; Ignorar recuerda esa versión. La firma se verifica antes de instalar. El instalador puede cerrar y volver a abrir la app: guarda cambios antes de aceptar. Esta firma protege el actualizador; no es un certificado comercial de Windows/SmartScreen.

Para novedades y alertas, editar las notas de un release público de este repositorio. La campana abre un menú anclado con avisos leídos y descartados persistentes. El historial reúne el changelog local y las publicaciones públicas paginadas (hasta 20 páginas de 100, con límite de 4 MB por página), como texto sin ejecutar HTML. No hay servicio residente ni comprobación constante.

Extracción: src-tauri/src/music.rs está separado de los importadores y de la UI. Para actualizar el extractor sustituir tools/audio/yt-dlp.exe y su licencia/verificación por una versión oficial revisada, ejecutar las pruebas y publicar una nueva versión firmada. Nunca descargar ni ejecutar motores arbitrarios desde un tema o una playlist. Las fuentes que requieren autenticación o cambian su acceso pueden fallar; el error deja la biblioteca utilizable.

Consumo: recomendaciones locales con hasta 1000 escuchas; un stream activo y un único candidato preparado; HLS con buffers acotados; búsquedas y enlaces en memoria con caducidad; caché indexada de audio directo por bloques de 256 KiB, con prioridad para reproducción y cancelación de trabajos abandonados. El presupuesto limita esta caché y configura también el caché de red de WebView2 al reiniciar; no incluye las descargas explícitas, perfil, temas ni archivos del instalador. HLS no se conserva en la caché de bloques.

Límites: el reproductor sigue usando los elementos de audio de WebView2, no un motor WASAPI con transición garantizada muestra a muestra. La precarga y crossfade reducen pausas; la red puede impedir una transición continua. La normalización atenúa usando loudnessDb de YouTube cuando existe; no equivale a analizar ReplayGain/R128 de todas las fuentes. Sin datos conserva volumen original. No se ha demostrado consumo del 25% de Spotify.

Playlists: hasta 100 metadatos públicos por importación, con revisión de coincidencias. Spotify/Apple Music pueden entregar solo una vista parcial o bloquearla; el pegado Artista — Canción es la alternativa explícita. Las novedades locales significan canciones nuevas en tu biblioteca, no estrenos globales. Las preferencias no se envían a un servidor de recomendaciones; al pulsar un artista se busca en la fuente musical elegida.

Mascotas: public/branding/companion-welcome.png y companion-session.png, reemplazables en companionAssets.ts. Fondos retirados con image_gen integrado, instrucción: quitar únicamente el fondo exterior y conservar la pose y detalles originales con transparencia alpha. Se mantienen los originales enviados por el usuario en Descargas.
