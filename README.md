<div align="center">
<img src="desktop/docs/assets/logo.png" width="88" alt="HikibiBox">

# HikibiBox

**Tu música. Tu espacio. A tu ritmo.**

Español · [English](README_EN.md)

[Descargar para Windows](https://box-hibi.github.io/Hikibi-Box/) · [Versiones y novedades](https://github.com/Box-Hibi/Hikibi-Box/releases) · [Comunidad en Discord](https://discord.gg/4P532p78KM)

</div>

HikibiBox es una aplicación de música para Windows, creada y mantenida por un solo desarrollador con ayuda de inteligencia artificial. Está pensada para disfrutar de la música sin anuncios dentro de la aplicación, organizar tus playlists y darle tu propio estilo al reproductor.

> **En beta.** La aplicación sigue evolucionando. Puedes escuchar música sin cuenta; conectar una cuenta de Google es opcional.

## Un vistazo a HikibiBox

![Biblioteca y reproductor de HikibiBox en Windows](desktop/docs/assets/hikibibox-windows.png)

*Captura de la aplicación en Windows con un tema personalizado. La apariencia puede variar según tus ajustes.*

![Ajustes del tema claro](desktop/docs/assets/settings-light.png)

*Interfaz real capturada durante las pruebas de visualización; no representa cuentas sociales reales.*

## Lo que puedes hacer

| Tu música | Tu experiencia |
| --- | --- |
| Buscar canciones y gestionar la cola | Personalizar temas, colores y tipografía |
| Crear playlists y guardar favoritos | Consultar letras sincronizadas cuando estén disponibles |
| Descargar música para escuchar sin conexión | Utilizar el reproductor sin iniciar sesión |
| Gestionar tus descargas locales | Conectar Google y vincular tu perfil con Supabase |

Las descargas y las letras dependen de la disponibilidad de cada fuente. Usa el contenido respetando sus derechos y condiciones.

## Amigos y perfil

La aplicación incluye perfil editable, solicitudes de amistad y lista de amigos conectados a Supabase. Puedes enviar, aceptar, rechazar y cancelar solicitudes, y eliminar amistades. **La validación completa entre dos cuentas reales sigue pendiente.**

Compartir playlists y canciones por chat, mensajería y presencia social en vivo siguen pendientes de integración. No se presentan como funciones terminadas de esta beta.

## Instalación

1. Abre la [página oficial de descargas](https://box-hibi.github.io/Hikibi-Box/).
2. Descarga el instalador de Windows x64 y sigue sus pasos.
3. Abre HikibiBox y continúa sin cuenta o conecta Google voluntariamente.

Consulta las notas de cada release para conocer las comprobaciones y limitaciones de esa versión.

## Desarrollo e integraciones

El código de escritorio está en [`desktop/`](desktop/). Utiliza **Tauri 2, Rust, React 19 y TypeScript**. Supabase proporciona la autenticación y los servicios de perfil y amistad. El motor auxiliar utiliza **yt-dlp**; sus componentes y avisos se documentan en [`desktop/tools/audio/NOTICE.md`](desktop/tools/audio/NOTICE.md).

Para preparar el entorno, consulta [la documentación técnica](desktop/README.md). Los archivos `.env` y las claves privadas no se publican. Cada instalación de desarrollo debe configurar localmente las variables de `.env.example`.

## Licencias y avisos

Este repositorio conserva su [LICENSE GPL-3.0](LICENSE) y los avisos aplicables a los materiales incluidos. Las dependencias conservan sus propias condiciones en [licencias de escritorio](desktop/licenses/) y [avisos del motor de audio](desktop/tools/audio/NOTICE.md). Esta presentación no cambia ni sustituye esas licencias.

No se establece una prohibición general de copiar o modificar materiales cuyos permisos ya están regulados por esas licencias. La procedencia y las condiciones de los recursos propios deben revisarse por separado antes de adoptar una licencia distinta para ellos.

## Créditos conservados

Los siguientes avisos se mantienen por la procedencia de los materiales presentes en el repositorio; no describen la interfaz ni las funciones actuales de HikibiBox.


> **Zyro Box** is a personal, modified version of [Mochy Music](https://github.com/realidkroo/Mochy-Music) by realidkroo, licensed under GPL-3.0. Custom name, icon and artwork; all original code credits belong to the Mochy Music authors and contributors.

<!-- mochy-credit:start · f208ad37 -->
## Forking Mochy

Forks are welcome, that's what open source is for! Just two asks:

- **Keep the credit.** If you rename it, please keep credits of this app, the other project that helped mochy possible.
- **Keep it free.** Mochy is not monetized and never will be. Please don't put features behind a paywall. A donation page is fine.

<!-- mochy-credit:end -->

---

## These incredible project helped mochy a lot! check them out too :3

- **ViviMusic** by [vivizzz007Z](https://github.com/vivizzz007Z) )[Their repo](https://github.com/vivizzz007/vivi-music)) -- For the base app. This app is a fork from this project.
- **Metrolist** by [Mostafa Alagamy](https://github.com/mostafaalagamy) ([Repository](https://github.com/mostafaalagamy/Metrolist)) -- For the base framework.
- **SimpMusic** by [maxrave-dev](https://github.com/maxrave-dev) ([Repository](https://github.com/maxrave-dev/SimpMusic)) -- For the lyrics API provider.
- **Archivetune** by [Rukamori](https://github.com/rukamori) ([Repository](https://github.com/rukamori/ArchiveTune)) -- For design and architectural inspiration.
- **RiMusic / InnerTube** by [fast4x](https://github.com/fast4x) ([Repository](https://github.com/fast4x/RiMusic)) -- For YouTube Music InnerTube API service wrapper.
- **LRCLib** by [tranxuanthang](https://github.com/tranxuanthang) ([Repository](https://github.com/tranxuanthang/lrclib) / [Website](https://lrclib.net/)) -- For synchronized LRC lyrics provider integration.
- **Monochrome Music** by [monochrome-music](https://github.com/monochrome-music) ([Repository](https://github.com/monochrome-music/monochrome) / ([Website](https://monochrome.st)) -- Flac streams, visit their web, very cool one.
- **Auto Eq** ([Web](https://autoeq.app)) -- The equalizer database
- **lrc.red** ([Web](https://lrc.red)) -- Word-timed lyrics for millions of songs, free for everyone
- **InnertubeX** by [nyxiereal](https://github.com/nyxiereal) [Their repo](https://github.com/metrolistGroup/innertubex) For The Youtube stream extration lib

---

## Open source APIs mochy talks to!!

These are the open source apis and server we get gets its lyrics, streams and data from. They r free for everyone because of these good people, so go give them a star!

- **LyricsPlus** by [Ibra Al Tabian](https://github.com/ibratabian17) ([repos](https://github.com/ibratabian17/LyricsPlus)) s
- **Better Lyrics API** by [Boidushya](https://github.com/boidushya) ([repos](https://github.com/better-lyrics/api)) 
- **LRCLIB** by [tranxuanthang](https://github.com/tranxuanthang) ([repos](https://github.com/tranxuanthang/lrclib) / [Website](https://lrclib.net/)) 
- **SimpMusic Lyrics** by [maxrave-dev](https://github.com/maxrave-dev) ([repos](https://github.com/maxrave-dev/SimpMusic))
- **Unison Lyrics** ([repos](https://github.com/better-lyrics/unison))

---
