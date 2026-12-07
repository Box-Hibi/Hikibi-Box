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
