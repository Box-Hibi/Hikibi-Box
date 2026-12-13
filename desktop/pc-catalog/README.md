# HIKIBIBOX

Aplicación musical **para PC Windows** con React/TypeScript y Tauri/Rust. Usa los logotipos y GIF originales proporcionados por el usuario, iconos SVG, acabado metálico translúcido y tipografías locales seleccionables.

## Ejecutar y compilar en Windows

Abre `release/HIKIBIBOX.exe`. Conserva la carpeta `release/tools/audio` junto al ejecutable: contiene el motor de audio. El paquete portátil ZIP incluye ambos. WebView2 debe estar instalado.

Para desarrollo:

```powershell
npm.cmd install
npm.cmd run dev
# Web: http://127.0.0.1:1420
npm.cmd run build
powershell -ExecutionPolicy Bypass -File scripts/build-desktop.ps1 -NoBundle
```

El script utiliza Rust/MSVC local en .build-tools si está disponible. [Requisitos oficiales de Tauri](https://v2.tauri.app/start/prerequisites/).

## Búsqueda y reproducción

**Inicio** permite buscar por canción o artista y pegar enlaces públicos de YouTube o YouTube Music en la barra superior. Rust ejecuta el [yt-dlp local](https://github.com/yt-dlp/yt-dlp) con el Node incluido y comprueba los formatos antes de entregar el flujo HTTPS al elemento de audio del WebView. Se prioriza AAC/M4A compatible con Windows; el códec mostrado corresponde al resultado real. No hay reproductor oficial incrustado, cuentas, cookies ni claves. Apple Music y Deezer no están integrados.

El motor admite dos solicitudes simultáneas, limita procesos a 45 segundos y valida los identificadores y dominios. No ejecuta búsquedas mediante un intérprete de comandos. Una selección antigua no reemplaza la más reciente. Los enlaces caducados se renuevan una vez antes de mostrar el error. No se guardan URLs de reproducción en la biblioteca: se resuelven de nuevo al seleccionar una canción.

La app no inserta anuncios ni usa reproductores externos. No elimina mensajes o publicidad que formen parte del audio original. Una fuente puede cambiar disponibilidad, caducar enlaces, exigir autenticación, limitar consultas o bloquear accesos; se informa del error y se permite elegir otra pista. No se eluden restricciones de la fuente.

[Audius](https://docs.audius.co/api/) fue el proveedor anterior: el código de compatibilidad conserva la reproducción de entradas Audius ya guardadas. Su catálogo es independiente.

## Tu biblioteca

Organización inspirada en la biblioteca móvil de Spotify dentro de la ventana de PC: filtros Todo/Playlists/Canciones/Favoritos, búsqueda interna, orden reciente o alfabético y vistas de lista/cuadrícula con portadas. Las playlists se crean con **+**, admiten cambiar nombre, añadir/quitar canciones y eliminar la lista sin eliminar las canciones. Perfil, canciones, favoritos y playlists se guardan localmente.

Se ocultan las barras de desplazamiento; rueda, teclado y panel táctil siguen funcionando. El control para ampliar está en una esquina de la portada y aparece al acercar el puntero o al recibir foco. El logo de carga de audio aparece en el botón de reproducción. Las etiquetas de la interfaz no se seleccionan; los campos de texto siguen siendo editables.

## Letras sincronizadas

Se consulta [LRCLIB](https://lrclib.net/docs) por título, artista y duración, sin API key. Distingue letra sincronizada, texto sin tiempos, instrumental, ausencia y error de red. **Ajustar letras** permite cargar un archivo LRC propio (máximo 200 KB), guardar un desfase por canción y restablecer la búsqueda automática. Los archivos y desfases se conservan localmente. Un desfase positivo adelanta la letra. Al pulsar una línea se salta al instante corregido.

El parser admite tiempos por línea, etiquetas repetidas, metadato offset y marcas de palabra Enhanced LRC. Se resalta la palabra solo si hay tiempos de palabra reales. LRCLIB puede devolver solamente tiempos por línea.

**Traducir debajo de cada línea** activa [MyMemory](https://mymemory.translated.net/doc/spec.php) sin clave. Elige idioma original y destino. Las líneas se envían al servicio y se traducen por orden con caché de sesión; las traducciones comparten la marca temporal y el resaltado de su línea original. Las traducciones son automáticas y pueden contener errores. El uso anónimo tiene un [límite de 5.000 caracteres al día](https://mymemory.translated.net/doc/usagelimits.php). Un fallo de traducción no interrumpe el audio ni las letras originales.

**lrc.red todavía no está activo.** Su [API](https://lrc.red/api) exige identificar la app con enlace y correo de contacto, además de atribución. No se han inventado esos datos para este proyecto local. No se necesita ninguna clave para LRCLIB ni MyMemory. El antiguo conector Musixmatch ya no se utiliza en la interfaz ni está expuesto como comando o middleware activo.

## Personalización y archivos

**Ajustes** agrupa tema claro/oscuro, movimiento, fuentes de interfaz/letras y edición del perfil. Las familias Sistema, Outfit, Space Grotesk, Cormorant Garamond y UnifrakturCook se distribuyen localmente mediante Fontsource. Se respeta movimiento reducido.

- UI: src/Modules/UI/playerControls.tsx, LibraryPanel.tsx, library.css.
- Letras: automaticLyrics.ts, playback.ts, lyricsPanel.tsx, LyricsTools.tsx, lyricsPreferences.ts, lyricsTranslation.ts.
- Audio público: src-tauri/src/music.rs y server/music-api.ts (desarrollo).
- Traducción nativa: src-tauri/src/translation.rs.
- Herramientas redistribuidas y licencias: tools/audio/NOTICE.md y LICENSE-*.

## Verificación

```powershell
npm.cmd test
npm.cmd run test:e2e
npx.cmd playwright test --config=playwright.direct.config.ts
cargo test --release --lib --manifest-path src-tauri/Cargo.toml
```

Las pruebas deterministas de Edge usan audio de prueba y respuestas controladas. La prueba direct usa el backend y la fuente real, sin rutas simuladas; su disponibilidad depende de la red. El ejecutable se genera por separado con el script de Windows.

## Perfil local y personaje

En el primer inicio se solicita un nombre obligatorio y una foto opcional. El perfil se guarda localmente con la clave `hb-profile-v1`; la foto se recorta al centro y se reduce a 256 × 256 píxeles. No se sube a un servidor. La bienvenida deja de aparecer mientras exista un nombre guardado.

Abre **Ajustes → Gestionar nombre y foto** para editar el perfil. **Restablecer bienvenida** pide confirmación, borra el nombre y conserva foto, favoritos, música y apariencia. Si el almacenamiento falla, la pantalla informa del error y permite reintentar.

El componente modular está en `src/Modules/UI/Profile.tsx`. Para sustituir el personaje, reemplaza `public/branding/companion.png` y vuelve a compilar. Si falta la imagen, se usa el logotipo. La imagen actual fue aportada para uso personal; antes de distribuirla, debe sustituirse o contar con permiso de su titular.

El personaje aparece junto al título del buscador y sobresale del panel de bienvenida. `src/Modules/UI/companionAssets.ts` define las imágenes locales para reposo, bienvenida y reproducción; por ahora las tres usan la imagen entregada. El logo usa la espiral blanca sobre negro en tema oscuro y el original naranja con fondo cálido en tema claro.

## Temas personalizados

Abre **Ajustes → Temas y personalización**. Explorar incluye cuatro estilos gratuitos y tus temas guardados. Crear tema ofrece vista previa de colores, opacidad, desenfoque, bordes y reflejo de portada. **Guardar y aplicar** conserva el tema en este PC; cerrar el editor descarta la vista previa no guardada. **Restablecer original** recupera el diseño previo.

Exporta a **.boxTheme** o **JSON**: ambos contienen el mismo documento de texto UTF-8, normalmente menos de 1 KB. Adjunta ese archivo a Discord. Importar permite elegirlo desde la PC o pegar su enlace HTTPS público directo; no hay carpetas que mover ni cuentas. Los enlaces de adjuntos pueden caducar: en ese caso usa el archivo descargado. En el navegador el servidor debe permitir CORS; el EXE usa su descargador nativo.

Formato versionado: format=HiKibiBox.theme, version=1, name, author opcional, mode (dark/light), colors (background/panel/text/muted/accent en #RRGGBB), glass (opacity 20–100, blur 0–40, radius 0–32, artworkGlow booleano). Límite de archivo: 64 KB; máximo 40 temas locales. Se validan todos los valores; no se ejecutan CSS, scripts ni rutas aportadas por un tema. Los campos ajenos al formato se descartan. El archivo no incluye datos del perfil, canciones ni enlaces de audio.

## Ajustes de escritorio, portadas y transiciones

Ajustes se organiza en Apariencia, Reproducción, Bibliotecas y Audio, en una ventana de cristal translúcido. Apariencia permite ajustar tamaño de interfaz (12–18 px), letras (18–34 px), tipografías y temas. **Añadir playlist** está visible en Tu biblioteca; al abrir una playlist puedes cambiar nombre y portada. Las imágenes propias se ajustan completas a 400 × 400 y se guardan en este PC. Inicio muestra tus canciones recientes cuando todavía no has buscado.

Bibliotecas permite elegir **YouTube** o **SoundCloud**. YouTube combina consultas centradas en audio con duración de 35 segundos a 15 minutos e indicadores musicales; excluye títulos de vlogs, gameplays, reacciones, entrevistas y tutoriales. Es una clasificación heurística, no una garantía absoluta. Se puede desactivar en Ajustes. Los enlaces directos elegidos por el usuario no pasan por el filtro de descubrimiento. SoundCloud reproduce contenido público mediante HLS.js, sin reproductor incrustado ni cuentas.

Las carátulas se buscan en iTunes por título y artista, con comparación de coincidencias y duración. Se solicita imagen cuadrada de 600 × 600 cuando existe, con enlace a su ficha. Si no hay coincidencia, se muestra la miniatura completa dentro de un contenedor cuadrado; si falla la imagen, un icono musical limpio. No se borran marcas de las imágenes ni se recortan logos: se sustituye la miniatura por la carátula cuando está disponible. La búsqueda de carátula corre aparte del audio, con caché local de referencias y peticiones espaciadas.

Los resultados de búsqueda se reutilizan durante 5 minutos y los enlaces resueltos durante 8 minutos en la sesión; no se guardan archivos de canciones. Los enlaces que fallan se renuevan una vez. La siguiente canción se prepara en segundo plano cuando hay cola y reproducción secuencial. **Crossfade** (0–12 segundos, 3 por defecto) mezcla dos canales al cambiar de canción; pausar o buscar una posición detiene el canal saliente. Al final de una canción solo se anticipa la transición si la siguiente ya está preparada. Si la conexión no entrega audio a tiempo, no se promete inicio instantáneo.

HLS.js: Copyright (c) 2017 Dailymotion (http://www.dailymotion.com), Apache License 2.0. Se conserva su aviso en licenses/hls.js-LICENSE.txt. Fuente: https://github.com/video-dev/hls.js.


## Sesiones locales y distribución

Consulta RELEASES.md para playlists públicas, cola, recomendaciones, normalización, límites de caché, mascotas y actualizaciones firmadas. El instalador EXE incluye el motor de audio. La reproducción sigue usando WebView2; no se garantiza gapless nativo ni un consumo del 25% de Spotify.
