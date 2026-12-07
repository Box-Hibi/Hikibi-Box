# HikibiBox — especificaciones de interfaces basadas en el código actual

Fecha de auditoría: 5 de diciembre de 2026. Plataforma objetivo: Windows desktop.

## 0. Cómo utilizar este documento

Este documento describe la aplicación existente para que una IA de HTML/CSS pueda preparar un diseño sin acceder al repositorio. No es una declaración de que todas las funciones estén terminadas. La auditoría no modifica componentes, estilos, claves ni Supabase. El único archivo creado es este documento.

Se distingue entre **actual**, **recomendación de diseño** y **pendiente**. Una pantalla visible no demuestra que tenga un servicio remoto detrás. En particular, Supabase Auth está implementado, pero los perfiles, amigos y mensajes NO están conectados a tablas de Supabase.

Todas las rutas de archivos de este documento son relativas a la raíz del repositorio; el prefijo `desktop/` es parte de la ruta. No se incluyen credenciales, identificadores de cuentas reales, tokens ni datos personales.

### Criterios de clasificación

- **Implementada y verificada (IV):** código existente y comprobación concreta citada. La verificación puede ser de lógica unitaria, no necesariamente visual o integral.
- **Implementada pero no verificada (INV):** código conectado o mecanismo existente, sin validación integral actual.
- **Parcialmente implementada (P):** existe interfaz o una parte del flujo, pero falta conexión, persistencia remota u otra parte necesaria.
- **No implementada (NI):** no se encontró implementación en el código activo inspeccionado. Una petición histórica no cuenta como implementación.

### Límites de la auditoría

Se inspeccionaron entradas React, componentes de UI, CSS, modelos, servicios, configuración Tauri/Vite, manifiestos, archivos de bloqueo y pruebas. Se ejecutaron las 36 pruebas unitarias del comando `npm.cmd test` y TypeScript sin emisión: ambas verificaciones pasaron. No se ejecutó Playwright, no se compiló un instalador y no se inició sesión en una cuenta real durante esta auditoría. No se inspeccionó directamente el esquema remoto de Supabase. La apariencia se describe desde CSS/JSX; no se certifica equivalencia píxel a píxel con maquetas anteriores.

## 1. Estructura técnica

### 1.1 Tecnologías y dependencias

Versiones resueltas en `desktop/package-lock.json` y `desktop/src-tauri/Cargo.lock`, no inferidas del nombre de la app:

| Tecnología | Versión resuelta | Uso |
|---|---|---|
| React / React DOM | 19.3.1 | Renderizado, hooks y estado de pantallas |
| TypeScript | 5.9.3 | Tipado; configuración estricta |
| Vite | 6.4.6 | Desarrollo y empaquetado del frontend |
| Tauri Rust / API JS | 2.13.0 / 2.13.0 | Ventana nativa y comunicación con Rust |
| CLI Tauri JS | 2.12.6 | Comandos de desarrollo y construcción |
| Plugin deep-link Rust | 2.6.3 | Retorno OAuth |
| Plugin single-instance Rust | 2.5.5 | Reutilización de instancia al abrir un enlace |
| Supabase JS | 2.120.0 | Autenticación real |
| Lucide React | 1.86.0 | Iconos de perfil, notificaciones y otras vistas |
| HLS.js | 1.7.4 | Reproducción de fuentes HLS |
| html-to-image | 1.11.13 | Dependencia instalada; no implica que exista compartir perfil |
| Playwright | 1.65.1 | Pruebas de navegador |

Otros paquetes declarados: `@vitejs/plugin-react`, `@types/node`, tipos de React, plugin updater de Tauri y fuentes locales `@fontsource/outfit`, `space-grotesk`, `cormorant-garamond`, `unifrakturcook`. No se encontró React Router, Redux, Tailwind, Bootstrap, Material UI ni un kit de componentes equivalente en el manifiesto.

Backend Rust, edición 2021: Tauri y sus plugins; `serde`, `serde_json`, `url`, `tokio`, `reqwest`, `lofty` para metadatos, `image`, `base64`, APIs Windows, `rusqlite` bundled 0.43.0 y `chrono` declarados. Tener `rusqlite` declarado no prueba que exista un esquema de estadísticas o de perfiles: no se encontraron consultas SQL de esos apartados en el código activo inspeccionado.

### 1.2 Organización

```text
desktop/
  src/main.tsx                    entrada React + AuthProvider
  src/auth/                      cuenta, estado de autenticación, flujo OAuth
  src/Modules/UI/                 reproductor y componentes visuales
  src/Modules/UI/locales/         diccionarios JSON
  src/styles.css                 reglas base
  src-tauri/src/                 servicios nativos Rust
  src-tauri/tauri.conf.json       ventana, permisos de red y plugins
  src-tauri/capabilities/         capacidades de la ventana
  server/                        rutas auxiliares de desarrollo web
  public/branding/               logos, mascota, mixes y animaciones locales
  tests/                         pruebas unitarias
  tests/browser/                 pruebas Playwright
  docs/                          documentación y sitio web de distribución
  licenses/                      avisos de terceros
```

La raíz también conserva carpetas de otros alcances: `app/`, `modules/`, `providers/`, `gradle/`, `assets/`, `scripts/`, `docs/`, `fastlane/`. No son la entrada de la UI Tauri auditada. No reutilizar automáticamente sus diseños, identificadores o esquemas. `desktop/dist`, `node_modules`, `src-tauri/target`, resultados de pruebas y carpetas de release son artefactos o dependencias, no fuentes que deba editar el diseñador.

### 1.3 Navegación y ciclo de vida

Entrada: `desktop/src/main.tsx` → `AuthProvider` → `QPanel` → `PlayerControls`.

`desktop/src/Modules/UI/playerControls.tsx` centraliza reproducción, selección de vista y apertura de paneles. No hay rutas URL de React Router: se navega con estados y callbacks.

- Biblioteca: `discover`, `all`, `downloads`, `artists`, `favorites`.
- Social: `profile`, `edit`, `friends`, `requests`, `messages`, `personalization`, `account`, más `userId` opcional.
- Otros estados: ajustes, artista abierto, personalización musical, importación, cola, temporizador, atajos, galería de temas y reproductor expandido.
- Navegar a social cierra ajustes/personalización/artista. Inicio, Biblioteca, Descargas, Artistas y Favoritos cambian estados del contenedor.
- El trabajo de importación permanece montado al cerrar su modal. No debe detenerse por un cambio puramente visual.
- El audio usa elementos HTML audio reutilizados, con manejo HLS y transición entre decks. No convertir cambios de pestaña en desmontajes del reproductor.

### 1.4 Ventana y estructura visual actual

Configuración nativa: 1200 × 840 unidades lógicas; mínimo 960 × 640; etiqueta `main`; fondo inicial `#101014`. `create:false`: Rust construye la ventana y la muestra después de cargar la página. Destino de empaquetado configurado: NSIS. No se generó instalador en esta auditoría.

Dos disposiciones principales:

- Normal: barra lateral, barra superior, contenido y panel de reproducción. CSS base define lateral de 225 px, contenido con columna flexible y panel de 290 px, con ajustes por anchura.
- Studio, activada mediante el icono de cuatro cuadros: lateral de 88 px, espacio principal y dock inferior. La preferencia de disposición es local. No confundir este control con cuadrícula/lista de la biblioteca.
- Reproductor expandido: capa/modal con portada, información, controles y letras cuando existen.

Los CSS se superponen: `player.css`, `studio.css`, `desktopPolish.css`, `accent.css`, `collections.css`, `library.css` y estilos específicos. Las medidas base no son garantía de dimensión final en todos los modos. Hay reglas con `!important`; no agregar otra capa global sin revisar su cascada.

## 2. Sistema visual y componentes reutilizables

### 2.1 Estilos

CSS convencional importado desde React, clases globales, variables CSS, Flexbox y Grid; algunos estilos inline alimentados por preferencias. Uso de transparencia, gradientes, sombras, `backdrop-filter`, `color-mix`, `:has`, popovers y diálogos nativos.

Tokens actuales relevantes: `--bg`, `--panel`, `--text`, `--muted`, `--line`, `--accent`, `--accent-contrast`, `--accent-soft`, `--accent-glow`, `--ui-font`, `--profile-accent`. Valores de base observados: fondo `#101014`, panel `#202127`, texto `#f0f0f3`, secundario `#a5a6b1`, acento `#ff9b50`. Hay otros naranjas y colores específicos por perfil; **no existe un único naranja fijo para todas las pantallas**. Los temas pueden reemplazar estos valores.

Fuentes configurables: sistema/Segoe UI, Outfit, Space Grotesk, Cormorant Garamond y UnifrakturCook. Tipografía de UI y letras se seleccionan por separado. `typography.ts` importa fuentes locales; no añadir solicitudes a servicios de fuentes por necesidad del mockup.

Internacionalización propia en `i18n.ts`, `LanguagePicker.tsx` y `locales/`: español, inglés, portugués, francés, alemán, italiano, japonés, coreano, chino simplificado y ruso; opción automática. Hay textos sociales escritos directamente en español y todavía no pasados por `t()`. No afirmar cobertura total de traducción.

### 2.2 Recursos y reutilización

| Componente / archivo bajo `desktop/src/Modules/UI/` | Contrato que se debe conservar |
|---|---|
| `Icon.tsx` | SVG propios 24 × 24; tamaño y color heredables, nombres tipados |
| `DiscordCommunity.tsx`, `SocialIcons.tsx` | Icono específico Discord y accesos a redes |
| `SessionDialog.tsx` | Título, cierre, contenido y Escape mediante `<dialog>` |
| `ContextMenu.tsx` | Opciones, submenús, grupos, deshabilitados, acciones peligrosas y navegación por teclado |
| `TrackActions.tsx`, `PlayerTrackMenu.tsx` | Acciones musicales compartidas; no duplicar lógica en HTML |
| `DownloadButton.tsx` | Estado de descarga y acción asociada |
| `ProfileCard.tsx` | Vista de perfil, decoraciones, actividad y puntos de edición |
| `ProfileEditor.tsx` | Borrador local y guardado explícito |
| `Profile.tsx` | `ProfileWidget`, `Companion`, carga de imágenes y persistencia local |
| `NotificationPanel.tsx` | Listado filtrado, leído/eliminado y acciones por aviso |
| `LanguagePicker.tsx`, `AccentPicker.tsx` | Selectores compartidos |
| `BrandLoading.tsx` | Carga de marca |
| `LyricsTools.tsx`, `lyricsPanel.tsx` | Herramientas y representación de letras |
| `PlaylistEditor.tsx`, `PlaylistCoverEditor.tsx` | Edición y recorte de portadas |

Logos: `desktop/public/branding/logo-espiral.png` y `logo-espiral-blanco-transparente.png`. Mascota: `companion-session.png`, `companion-welcome.png`, seleccionadas por `companionAssets.ts`; imagen de sesión se usa también al escuchar. Mixes: `desktop/public/branding/mixes/mix-1.png` a `mix-4.png`. Animaciones: `animacion-entrada.gif`, `animacion-carga.gif`. Hay además `desktop/src/Modules/UI/logotipo.svg`.

Conservar placeholders: inicial del usuario, inicial del artista, icono musical y de playlist, gradiente de banner. No dejar imágenes rotas ni suponer que siempre existe una URL. Conservar créditos y avisos de terceros; el rediseño no autoriza eliminarlos.

## 3. Perfiles: modelo y reglas exactas

### 3.1 Datos locales

`LocalProfile` en `desktop/src/Modules/UI/Profile.tsx`:

| Campo | Regla actual | Persistencia / presentación |
|---|---|---|
| `name` | Obligatorio en los formularios actuales; trim; máximo 32 caracteres | Nombre visible, inicial de respaldo |
| `username` | Opcional; si existe, regex `^[a-z0-9_]{3,24}$`; se convierte a minúsculas al escribir | `@usuario`; provisional; sin comprobación de disponibilidad |
| `description` | Hasta 120 caracteres | Biografía; conserva saltos de línea en el editor nuevo |
| `photo` | PNG/JPEG/WebP de hasta 8 × 1024 × 1024 bytes en perfil | Recorte centrado 256 × 256; data URL WebP |
| `banner` | Mismos tipos/límite de entrada | Recorte centrado 1200 × 400; data URL WebP |
| `background` | ID del catálogo de fondos | Fondo/gradiente de respaldo |
| `decoration` | ID del catálogo local | Adorno visual, no propiedad adquirida |
| `discord` | Vacío o HTTPS, máximo 300 caracteres; hosts `discord.gg`, `discord.com`, `www.discord.com`; sin credenciales ni puerto; ruta distinta de `/` | Enlace externo validado |
| `status` | `online`, `idle`, `dnd`, `offline` | Presencia de vista previa, no estado de conexión Auth |
| `shareMusic` | Booleano | Permite vista previa de actividad si se cumplen condiciones |

Las imágenes nuevas se comprimen con calidades descendentes hasta una data URL de como máximo 700000 caracteres; si no caben, aparece error. Se guardan en `localStorage`, clave `hb-profile-v1`. No hay subida a Storage. La lectura preserva banners previos con prefijo de imagen válido. Guardar actualiza React solo después de que el almacenamiento tenga éxito.

El modelo social amplía esos datos con `id`, `badges:string[]` y `likes:number|null`. El adaptador local usa `id:'self'`, insignias vacías y likes nulos. El texto «sin verificar» es fijo en la tarjeta; no representa una verificación consultada al servidor.

### 3.2 Catálogos actuales

Fuente: `desktop/src/Modules/UI/socialModel.ts`.

- Fondos: `sakura`, `noche`, `bosque`, `ambar`.
- Decoraciones: `none` (ninguna), `dual` (aro dual), `halo` (aureola), `wings` (alas), `laurel`, `orbit` (pétalos).
- Insignias definidas: `creator`, `beta`, `pioneer`, `y1`, `y2`, `y3`.
- Presencia: En línea, Suspensión, No molestar, Desconectado.

Las decoraciones son SVG/CSS gratuitos de vista local. No hay inventario ni comprobación de compra conectada. La existencia de una insignia en un catálogo NO significa que el usuario la tenga. Los ejemplos de desarrollo pueden mostrar insignias ficticias identificadas como ejemplos.

### 3.3 Actividad

`ProfileActivity`, dentro de `ProfileCard.tsx`, muestra portada o icono, título, artista y ecualizador decorativo únicamente si hay música, `status==='online'`, `shareMusic===true` y reproducción activa. En suspensión, no molestar, desconectado o pausa no se muestra. Se etiqueta como vista previa local. No hay detección real de juegos ni publicación de presencia remota. No diseñar Discord Rich Presence o actividad de Fortnite como funciones ya implementadas.

## 4. Especificación de pantallas sociales y de cuenta

### S01 — Bienvenida y perfil inicial

**Objetivo actual:** pedir un nombre local para entrar. **Entrada:** arranque finalizado y nombre vacío. **Salida:** guardar nombre válido; el diálogo no ofrece omitir y bloquea Escape mientras sea obligatorio.

**Distribución:** modal centrado, mascota superpuesta en la parte superior, marca, título de bienvenida, texto introductorio y formulario. CSS actual permite ancho de hasta 760 px y altura máxima 94dvh con scroll. Campos en orden: Nombre, Nombre de usuario provisional, Descripción, botón Google deshabilitado, selector de idioma, foto opcional/vista previa, aviso de privacidad y Comenzar. Si se reutiliza con nombre existente, puede ofrecer Cancelar y restablecimiento, pero el montaje actual del contenedor lo usa para la primera entrada.

**Estados:** nombre vacío deshabilita Comenzar; lectura de imagen muestra «Preparando foto»; formato/tamaño/decodificación y cuota local pueden fallar; el éxito guarda y hace desaparecer el diálogo. No hay éxito OAuth desde esta pantalla.

**Defecto vigente:** botón Google fijo deshabilitado y aviso obsoleto de OAuth no configurado. Esta UI no consulta `useAuth`. El campo de usuario no es un segundo nombre ni exige números: es un identificador sin espacios/acentos.

**Archivos:** `desktop/src/Modules/UI/Profile.tsx`, `profile.css`, `companionAssets.ts`, `LanguagePicker.tsx`, `playerControls.tsx`.

**Diseño futuro solicitado, todavía no implementado:** dos acciones claras, Continuar sin cuenta y Continuar con Google; no exigir perfil para escuchar música. Requiere separar estado de bienvenida y nombre. Conservar carga de foto y preferencias; no simular que el botón HTML autentica.

### S02 — Avatar lateral y menú de perfil

**Actual:** pulsar `ProfileWidget` alterna un menú intermedio. Avatar o inicial, nombre y leyenda «Tu espacio musical». El menú se inserta con portal en `document.body`, ancho 232 px, posición fija junto al avatar y z-index 160. Contiene Ver perfil, Editar perfil, Amigos, Solicitudes, Mensajes, Personalización y Configuración de cuenta. Su encabezado distingue cuenta conectada de perfil local. Cierra al elegir, pulsar Escape o hacer clic fuera; enfoca el primer botón.

**Archivos:** `desktop/src/Modules/UI/Profile.tsx`, `ProfileMenu.tsx`, `playerControls.tsx`, `social.css`.

**Pendiente solicitado:** clic directo a Mi perfil. No eliminar las acciones actuales: reubicarlas en la página de perfil o navegación interna. No confundir el avatar lateral con el avatar editable dentro de la tarjeta.

### S03 — Mi perfil / perfil de otro usuario

**Objetivo:** presentar identidad y actividad. Encabezado con título y cierre; franja que explica local/demo/cuenta conectada; pestañas Mi perfil, Amigos, Solicitudes, Mensajes, Cuenta. Solo desarrollo permite activar «Mostrar ejemplos de desarrollo».

**Cuerpo:** escenario de gradiente, tarjeta centrada con banner, avatar circular superpuesto, decoración, indicador de presencia, nombre, `@usuario · sin verificar`, insignias si existen, biografía o invitación a completarla, Discord y likes públicos (`—` cuando no hay dato). Actividad musical debajo cuando procede.

**Dimensiones CSS actuales:** área social hasta 1320 px; escenario mínimo 470 px y padding 24 px; tarjeta hasta 460 px; banner de 120 px de alto; avatar 92 × 92; adornos 140 × 140; nombre 22 px; biografía 14 px. Son medidas del código, no una imposición para el rediseño.

**Acciones:** perfil propio → Editar mi perfil; visitante de demostración → acciones de relación y mensajes. Discord abre mediante comando Tauri `open_profile_discord`, no autenticación. Avatar de la tarjeta es inactivo en vista de lectura; se vuelve editable en el editor.

**Estados:** no hay carga remota de perfil; usuario solicitado inexistente → «Este perfil no está disponible» y Volver a amigos, sin sustituirlo por el propio. Discord inválido/ausente → botón inactivo. Fallo de apertura → aviso. No hay perfil público real todavía.

**Archivos:** `desktop/src/Modules/UI/SocialWorkspace.tsx`, `ProfileCard.tsx`, `socialModel.ts`, `social.css`; apertura externa en `desktop/src-tauri/src/local_files.rs`.

### S04 — Edición de perfil / Personalización de perfil

**Objetivo:** modificar un borrador y guardarlo localmente. Comparte tarjeta con S03 y añade lápices/control sobre banner, identidad, avatar, decoración, insignias y estado. Personalización abre inicialmente el campo banner.

**Distribución:** tarjeta y panel de campo a la derecha; panel de unos 286 px más padding, scroll propio. A anchuras de ventana ≤1100 px el panel pasa debajo de la tarjeta. Pie con Restablecer bienvenida, mensajes y Guardar perfil. El CSS usa posicionamiento absoluto para el pie; revisar solapamientos a 640 px de altura en cualquier propuesta.

**Campos/acciones:** identidad según tabla de §3; subir/quitar foto; elegir fondo o subir/quitar banner; seleccionar decoración; consultar insignias (sin autoasignarlas); elegir presencia y compartir música; editar enlace Discord. Elegir fondo borra el banner del borrador. Cerrar el panel de campo no equivale a guardar.

**Estados:** carga de imagen deshabilita controles relacionados y guardado; error de validación o almacenamiento se comunica en el pie; éxito «Perfil guardado solo en esta computadora». No hay guardado remoto ni autosave. Cambios sin guardar pueden perderse al salir; no se encontró confirmación general de cambios pendientes. Restablecer bienvenida pide confirmación, vacía el nombre y conserva la foto y otros datos según el guardado existente.

**Archivos:** `desktop/src/Modules/UI/ProfileEditor.tsx`, `ProfileCard.tsx`, `Profile.tsx`, `socialModel.ts`, `social.css`.

### S05 — Cuenta / inicio de sesión real

**Entrada actual:** menú del avatar → Configuración de cuenta, o pestaña Cuenta dentro de social. No es la bienvenida. Ajustes ofrece «Gestionar nombre y foto», que abre edición, no un acceso directo a autenticación.

**Cuerpo:** `AuthAccount`: título Acceso a tu cuenta; botón Continuar con Google o identidad de sesión (email, con ID de respaldo) y Cerrar sesión; estado/errores; aclaración de música y perfil local. Después: Tu identidad, advertencia de username provisional, selector de idioma y Preferencias musicales.

**Estados y controles:**

| Estado | UI actual |
|---|---|
| `ready=false` | Recuperando sesión |
| Sin sesión, configurado | Google habilitado salvo ocupado/esperando |
| Sin configuración o fuera de Tauri | Google deshabilitado; requiere Windows y configuración |
| `busy=true` | Evita repetir operaciones |
| `waiting=true` | Completar acceso en navegador; Cancelar acceso; música disponible |
| Sesión existente | Identidad de cuenta y Cerrar sesión |
| Error | Párrafo `role=alert` con mensaje genérico o controlado |

**Flujo técnico:** navegador externo → Google/Supabase → deep link `hikibibox://auth/callback` → validación de URL y código → intercambio PKCE → estado React de sesión. Retorno de arranque con `getCurrent`; retorno en ejecución con `onOpenUrl`. No incrustar Google en iframe/WebView ni diseñar campos de contraseña local.

**Persistencia:** SDK `persistSession` y `autoRefreshToken`; almacenamiento Tauri protegido por DPAPI; cierre local de sesión. La app no ofrece registro propio separado, selección de contraseña, recuperación de contraseña, cambio de email, eliminación de cuenta ni vinculación de proveedores. El alta que pueda efectuar Google/Supabase no conduce todavía a un onboarding remoto de perfil.

**Defectos/puntos pendientes:** mensajes obsoletos en bienvenida y servicio social; fallo inicial sin acción de reintento dedicada; estado de espera sin temporizador UI para liberar el botón al caducar; errors sanitizados pero poco diagnósticos. No se conoce la causa exacta del intento real fallido del usuario. No afirmar que una sesión correcta sincroniza amigos o perfil.

**Archivos:** `desktop/src/auth/AuthAccount.tsx`, `AuthProvider.tsx`, `authFlow.ts`, `desktop/src/main.tsx`, `desktop/src/Modules/UI/SocialWorkspace.tsx`, `SettingsDialog.tsx`, `social.css`, `desktop/src-tauri/src/auth.rs`, `lib.rs`, `desktop/src-tauri/tauri.conf.json`, `capabilities/default.json`, `desktop/vite.config.ts`, `desktop/.env.example`.

### S06 — Amigos y búsqueda de usuarios

**Cuerpo:** encabezado social/pestañas; formulario Nombre de usuario exacto (máximo 24), Buscar usuario; resultado individual; sección Amigos; sección Usuarios bloqueados.

**Fila actual:** icono de usuario, nombre y `@username` como botón de acceso al perfil, más botones de relación. No renderiza necesariamente la foto aunque el modelo admita `photo`. Búsqueda exacta normalizada a minúsculas en demo, no búsqueda parcial ni directorio remoto paginado.

**Estados:** en modo sin servicio la búsqueda está deshabilitada; lista vacía indica que no hay amistades conectadas. En demo se muestran resultados ficticios; búsqueda sin coincidencia muestra mensaje explícito de usuario de ejemplo inexistente. `busy` deshabilita acciones y errores se muestran en el estado de la sección.

**Matriz de acciones:**

| Relación | Acciones |
|---|---|
| `none` | Enviar solicitud; bloquear |
| `outgoing` | Cancelar solicitud; bloquear |
| `incoming` | Aceptar; rechazar; bloquear |
| `friends` | Eliminar amigo; Mensaje; bloquear |
| `blocked` | Desbloquear; Mensaje inactivo |

En esta versión las mutaciones solo funcionan con datos de demostración en memoria. No hay invitaciones enviadas a personas reales.

**Archivos:** `desktop/src/Modules/UI/SocialWorkspace.tsx`, `socialService.ts`, `useSocial.ts`, `socialModel.ts`, `social.css`.

### S07 — Solicitudes

Dos secciones: Recibidas y Enviadas, con las mismas filas de usuario y acciones de S06. Recibidas tiene un mensaje vacío explícito; Enviadas actualmente puede quedar solo con el encabezado, sin explicación adicional. Aceptar/rechazar/cancelar actualiza solo la demostración; aceptar puede añadir una notificación de ejemplo. Navegar al nombre abre el perfil correspondiente. No existen tiempo de expiración, paginación o fecha de solicitud en el modelo actual.

**Archivos:** los mismos que S06. Reutilizar fila de persona y botones; no inventar estado «enviado al servidor».

### S08 — Mensajes

**Distribución actual:** dos columnas; conversaciones a la izquierda (230 px; 180 px en regla ≤1100 px), contenido flexible a la derecha. Contenedor mínimo 440 px. Cada entrada usa icono, nombre y contador de mensajes no leídos; selección resaltada. Se generan conversaciones a partir de amigos, no de una bandeja remota de hilos.

**Detalle:** Ver perfil de la persona arriba; lista desplazable de mensajes (mínimo 220, máximo 380 px en CSS); texto recibido a la izquierda y enviado a la derecha; burbuja hasta 80% del ancho; autor/etiqueta de prueba, cuerpo y hora local HH:mm. Formulario con textarea (78 px inicial, redimensionable), límite 2000 caracteres y botón «Enviar en demostración».

**Reglas:** solo `friends` permite escribir; trim del mensaje, no vacío, máximo 2000. Al abrir conversación se marca leído en el estado demo. `read:boolean` alimenta contadores; NO hay doble check, confirmación de entrega remota, indicador escribiendo ni presencia en tiempo real. El cuerpo es texto, no HTML.

**Estados:** sin amigos → «Solo se puede conversar con amigos»; sin selección → invitación a elegir conversación; enviar vacío/ocupado → botón deshabilitado; fallo → aviso; éxito → mensaje añadido al array y textarea vacío. Bloquear filtra los mensajes de esa persona en la demo. No hay persistencia de mensajes al reiniciar.

**No implementado:** adjuntos, audio, llamadas, grupos, reacciones, editar/borrar mensajes individuales, respuestas citadas, búsqueda de mensajes, lista remota paginada y compartir canciones dentro del chat.

**Archivos:** `desktop/src/Modules/UI/SocialWorkspace.tsx`, `socialService.ts`, `socialModel.ts`, `useSocial.ts`, `social.css`.

### S09 — Notificaciones e historial de mejoras

**Entrada:** campana superior con contador. Panel anclado superior derecho; ancho 392 px, máximo viewport menos 20 px; altura máxima viewport menos 84 px. Encabezado/cierre, pestañas Todas/Sin leer con cantidades, ayuda de gestos, lista y pie.

**Tarjeta:** icono por tipo, título, punto no leído, cuerpo, acción, fecha opcional, marcar leído y eliminar. Deslizar a izquierda elimina; derecha marca leído. Pie: Marcar todas como leídas, Limpiar, Historial de mejoras. Hay aviso de acción y posibilidad de deshacer gestionada por el contenedor.

**Fuentes:** avisos locales de comunidad, mejoras y beta; disponibilidad de actualización mediante Tauri updater; noticias de release; avisos sociales exclusivamente demo. Lectura/eliminación de avisos reales/locales se persiste, estado de demo se mantiene aparte y se reinicia al cambiar de sesión demo.

**Estados:** filtros vacíos «Estás al día»; botones de limpiar/marcar deshabilitados cuando corresponde; errores al guardar o abrir Discord; actualización disponible, descarga con progreso y errores en el flujo updater. Disponibilidad de actualización no equivale a autenticación Supabase.

**Archivos:** `desktop/src/Modules/UI/ReleaseNotice.tsx`, `NotificationPanel.tsx`, `notificationCatalog.ts`, `notificationState.ts`, `notifications.css`, `SessionDialog.tsx`, `desktop/CHANGELOG.md`, `desktop/src-tauri/src/releases.rs`. Tipos actuales: `discord`, `update`, `build`, `release`, `notice`.

## 5. Pantallas musicales que el rediseño debe respetar

Las siguientes fichas documentan superficies activas alrededor de perfil/cuenta. Salvo las pruebas unitarias citadas, su funcionamiento completo con red/audio real no se verificó en esta auditoría.

### M01 — Contenedor, inicio y descubrimiento

- **Objetivo/distribución:** logo/avatar y navegación lateral; buscador superior (máximo 300 caracteres), cambio de disposición, campana, más opciones, estado de reproducción; área central con mascota, «Descubre tu próxima canción» y «Mi sesión»; mixes y recomendaciones.
- **Acciones:** navegar a biblioteca/descargas/artistas/favoritos/ajustes; iniciar sesión musical, reproducir tarjeta, acciones de canción, renovar recomendaciones. «Mi sesión» musical NO es sesión de cuenta.
- **Estados:** preparando música, sin conexión, fallo de recomendaciones, sin novedades; no hay garantía de canciones infinitas. `DiscoveryHome` conserva hasta 30 resultados y presenta grupos destacados/discovery de hasta 8 cada uno.
- **Conservar:** navegación independiente del audio, recursos de mixes, placeholders, filtros por gustos y exclusiones.
- **Archivos:** `desktop/src/Modules/UI/playerControls.tsx`, `QPanel.tsx`, `DiscoveryHome.tsx`, `Discovery.tsx`, `PersonalMixes.tsx`, `discoverNew.ts`, `musicTaste.ts`, `player.css`, `studio.css`, `sessions.css`, `desktopPolish.css`.

### M02 — Búsqueda musical y por letra

- **Objetivo:** resultados según proveedor y búsqueda por fragmento de letra, con coincidencias locales cuando hay letras guardadas. No es directorio social.
- **Elementos:** campo/formulario, selector de modo musical/letras, tarjetas/resultados, portada, título, artista, duración, reproducir y menú contextual.
- **Estados:** carga, error, sin resultados, pista pendiente de resolver. En búsqueda de letras hay comparación local desde 3 caracteres; no presentar coincidencias remotas como exactas garantizadas.
- **Navegación:** selección alimenta reproductor; acciones pueden abrir artista, cola o playlists.
- **Archivos:** `desktop/src/Modules/UI/CatalogPanel.tsx`, `catalog.ts`, `lyricsSearch.ts`, `officialArtwork.tsx`, `TrackActions.tsx`, `BrandLoading.tsx`, `player.css`.

### M03 — Biblioteca / favoritos / historial

- **Elementos:** título, importar enlace, añadir playlist, filtros Playlists/Canciones que me gustan/Historial, búsqueda, género, detección de géneros, orden y cuadrícula/lista. Favoritos reutiliza la lista de canciones.
- **Filas:** número o reproducción, portada/icono, título/artista, álbum cuando existe, duración, señal descargada, descarga y menú. Duración individual en minutos y segundos; no mostrar identificadores de proveedor como álbum.
- **Estados:** vacíos de colección/canciones; desconectado deshabilita canciones no descargadas; detección de géneros se puede detener. Crear playlist exige nombre no vacío, máximo 60.
- **Archivos:** `desktop/src/Modules/UI/LibraryPanel.tsx`, `collectionModel.ts`, `musicTaste.ts`, `TrackActions.tsx`, `DownloadButton.tsx`, `library.css`, `collections.css`.

### M04 — Detalle / edición de playlist

- **Detalle:** Volver, portada editable, nombre editable, descripción, cantidad con singular/plural y duración total; reproducir, descargar colección con contador, menú; búsqueda/orden; tabla de temas y recomendaciones.
- **Acciones:** reproducir/mezclar, añadir a cola, editar, descargar, quitar tema, mover arriba/abajo o arrastrar en orden manual sin filtros. Eliminar playlist pasa por confirmación del editor y conserva canciones de biblioteca.
- **Editor:** nombre requerido ≤60, descripción ≤500, portada con recorte, banner, quitar banner, guardar, eliminar/cancelar. Imágenes PNG/JPEG/WebP hasta 8e6 bytes; banner a 1200 × 400. No confundir este límite decimal con el del perfil.
- **Estados:** archivo inválido, error al leer/guardar, playlist sin temas, acción deshabilitada sin canciones disponibles.
- **Archivos:** `desktop/src/Modules/UI/LibraryPanel.tsx`, `PlaylistEditor.tsx`, `PlaylistCoverEditor.tsx`, `SessionDialog.tsx`, `collectionModel.ts`, `collections.css`.

### M05 — Importación de playlist

- **Objetivo:** leer lista pública o nombres, seleccionar coincidencias e incorporarlas a biblioteca; no equivale a descargar todos los archivos de audio.
- **Campos:** URL hasta 2048 caracteres; metadatos «Artista — Canción», una por línea, hasta 30000; nombre de playlist hasta 60 y no vacío al confirmar.
- **Revisión:** portada con fallback, título, artista, duración y estado `pending/matched/missing/error`; toggle por canción, seleccionar/deseleccionar todo, contador, Importar seleccionadas. Las sin coincidencia no se importan.
- **Estados del trabajo:** `idle`, `reading`, `importing`, `complete`, `cancelled`, `error`. Puede cerrar a segundo plano, ver detalles, cancelar, minimizar progreso y cerrar aviso al terminar. Toast muestra procesadas/total.
- **Fuentes anunciadas:** Spotify, YouTube Music, Apple Music y Deezer como listas públicas/metadatos; resolución de canciones según proveedor de audio configurado. No prometer acceso a listas privadas.
- **Archivos:** `desktop/src/Modules/UI/PlaylistImport.tsx`, `playlistImport.css`, `musicRequests.ts`, `catalog.ts`, `desktop/src-tauri/src/playlists.rs`.

### M06 — Descargas

- **Distribución:** biblioteca filtrada a canciones descargadas y playlists con canciones locales. Indicadores de descarga en filas y contador por colección.
- **Estado:** `queued`, `downloading`, `failed`, descargada; porcentaje solo cuando se conoce total; aviso de pausa al minimizar o cambiar de aplicación; trabajo serial y reanudación con conectividad.
- **Acciones:** descargar canción/colección, eliminar descarga existente mediante su acción. `useDownloads` ofrece cancelar pendientes; no asumir que todos sus métodos tienen un botón visible dedicado. No se encontró interfaz completa de selección múltiple para eliminar descargas por lote.
- **Persistencia:** archivos locales y comandos Rust; no Supabase Storage. No confundir eliminar playlist con borrar todos sus archivos descargados.
- **Archivos:** `desktop/src/Modules/UI/useDownloads.ts`, `DownloadButton.tsx`, `LibraryPanel.tsx`, `TrackActions.tsx`, `playerControls.tsx`, `desktop/src-tauri/src/downloads.rs`.

### M07 — Artistas y preferencias musicales

- **Artistas seguidos:** tarjetas/imagen o inicial; al elegir abre `ArtistPanel`. Perfil de artista: foto/hero, nombre, seguidores de Deezer si disponibles, aclaración de reproducciones totales no disponibles, reproducir, seguir/dejar de seguir, radio, cola y canciones.
- **Estados:** buscando, error de canciones; si falla foto quedan iniciales. Seguir modifica gustos locales, no una relación social con cuentas.
- **Personalización:** dos pasos, artistas y géneros, tarjetas seleccionables, búsqueda de artista hasta 160 caracteres, panel de selecciones, máximo 30 artistas, Volver/Continuar/Finalizar/Omitir. Géneros agrupan opciones; no es un directorio social ni un explorador remoto con paginación general demostrada.
- **Archivos:** `desktop/src/Modules/UI/ArtistPanel.tsx`, `MusicPersonalization.tsx`, `personalizationModel.ts`, `personalization.css`, `genreModel.ts`, `musicTaste.ts`, `desktop/src-tauri/src/artists.rs`.

### M08 — Reproductor y modo expandido con letras

- **Objetivo:** mantener música en todas las vistas. Portada, título, artista, favorito, menú, anterior/reproducir/pausar/siguiente, aleatorio, repetición, progreso y volumen; disposición según modo normal/Studio/expandido.
- **Expandido:** portada/control a un lado y letras al otro; mostrar/ocultar letras y salir; sin letras se centra el área de portada y hay indicador de disponibilidad cuando se solicitan. No prometer ausencia total de textos auxiliares: aún existen cadenas en JSX cuya visibilidad puede depender de CSS.
- **Letras:** línea activa, próxima línea y otras; clic en línea busca ese instante; traducción debajo cuando existe; texto no sincronizado separado. Karaoke utiliza únicamente tiempos reales suministrados y validados; no estima palabras ausentes. Sin anclas por palabra hay sincronía de línea. No se encontró integración automática Whisper/WhisperX activa.
- **Herramientas:** desfase de −30 a +30 s, paso 0.25; cargar LRC ≤200000 bytes, restablecer, Modo Karaoke, traducción y selectores de idioma. La traducción indica que envía texto a MyMemory; no describirla como 100% offline.
- **Estados:** sin pista, resolviendo/cargando audio, espera/buffering, error; letras loading/instrumental/error/missing o disponibles; reintento cuando procede. La actualización fina de letras considera visibilidad de página y reproducción.
- **Archivos:** `desktop/src/Modules/UI/playerControls.tsx`, `playback.ts`, `useHlsDeck.ts`, `audioProvider.ts`, `lyricsPanel.tsx`, `LyricsTools.tsx`, `lyricsPreferences.ts`, `automaticLyrics.ts`, `lyricsTranslation.ts`, `usePageVisible.ts`, `player.css`, `studio.css`, `accent.css`.

### M09 — Cola, temporizador, atajos y opciones

- **Cola:** modal, canción actual, lista con portada/título/artista/duración, arrastrar, subir/bajar, quitar y vaciar. Vacío explica añadir desde menú. Reordenar debe conservar duplicados.
- **Temporizador:** 15/30/45/60/90 minutos; personalizado de 1 a 35791; iniciar/cancelar y hora de parada. Detiene música, no apaga Windows.
- **Atajos:** Espacio, Ctrl+flechas, Ctrl+K, Ctrl+Q, Escape y `?`, con leyendas; no garantizar atajos globales cuando otra app tiene foco sin prueba específica.
- **Opciones:** entradas a cola, temporizador, atajos y ajustes. Cierre mediante botón y Escape.
- **Archivos:** `desktop/src/Modules/UI/playerControls.tsx`, `SessionDialog.tsx`, `sessions.css`, `SettingsExtras.tsx`.

### M10 — Ajustes

- **Distribución:** navegación interna y panel de contenido con gestión de foco/Escape. Secciones Apariencia, Reproducción, Bibliotecas, Audio, Idioma, Notificaciones, Atajos, Almacenamiento y Acerca de. Volver y Gestionar nombre y foto.
- **Apariencia:** acento, carátulas iTunes activables, claro/oscuro y temas, fondo animado, tipografías, UI 12–18 px y letras 18–34 px.
- **Reproducción:** crossfade 0–12 s y preparar siguiente canción.
- **Bibliotecas:** caché audio, leer etiquetas/carátula de archivo, personalización musical, presupuesto 32/64/128/256 MB, proveedor YouTube/SoundCloud y priorizar música. Ese presupuesto de caché NO es un límite de RAM total.
- **Audio:** visualización reactiva, normalización, volumen 0–1, salida predeterminada Windows; no hay ecualizador universal activo.
- **Resto:** idioma, preferencias de avisos, atajos, caché y créditos/acerca de. Estados de guardado/error y operaciones nativas no disponibles en navegador.
- **Archivos:** `desktop/src/Modules/UI/SettingsDialog.tsx`, `SettingsExtras.tsx`, `AboutPanel.tsx`, `AppearanceStudio.tsx`, `AccentPicker.tsx`, `artworkPreference.ts`, `playerPreferences.ts`, `desktopPolish.css`, `accent.css`.

### M11 — Galería, editor e importación de temas

- **Pestañas:** colección, editor e importación. Temas incluidos gratuitos y temas locales guardados; aplicar, personalizar/editar copia, exportar y eliminar de galería.
- **Editor:** nombre requerido ≤60, autor opcional ≤60, claro/oscuro, cinco colores `#RRGGBB` (fondo/panel/texto/secundario/acento), opacidad 20–100, desenfoque 0–40 px, radio 0–32 px y reflejar colores de portada. Vista previa y Guardar/aplicar.
- **Importación/exportación:** formato `HiKibiBox.theme`, versión 1, JSON hasta 64 KB; archivo o enlace HTTPS validado; exportar `.boxTheme` o JSON. Mensajes de carga, error y éxito; galería vacía explicativa. No es tienda de cosméticos.
- **Archivos:** `desktop/src/Modules/UI/ThemeGallery.tsx`, `boxTheme.ts`, `themeIO.ts`, `useBoxThemes.ts`, `themes.css`, `desktop/src-tauri/src/themes.rs`.

## 6. Datos, Supabase y comunicación entre capas

### 6.1 Lo que utiliza realmente Supabase

Único cliente encontrado en el código activo: `desktop/src/auth/AuthProvider.tsx`. Operaciones: `auth.signInWithOAuth`, `exchangeCodeForSession`, `getSession`, `onAuthStateChange`, `signOut`; renovación automática configurada. Configuración pública por `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, validada también por Vite. No incluir sus valores en maquetas.

No se encontraron llamadas activas a tablas mediante el cliente Supabase, a `.rpc()`, a buckets Storage o a canales Realtime para perfiles, amigos, mensajes, cosméticos o compras. Por tanto, no hay nombres de tablas/columnas/RPC consumidos por estas pantallas que puedan documentarse como contrato real. No convertir nombres TypeScript en nombres SQL asumidos.

El usuario informó que existen 22 tablas, RLS, RPC, triggers y cuatro buckets remotos. Esa afirmación no se verificó contra el servidor en esta auditoría. Buckets comunicados: `profile-avatars`, `profile-banners`, `cosmetic-images`, `payment-proofs`; **ninguno está conectado al flujo de UI inspeccionado**. `gift_cosmetic` es una RPC prevista para administración, sin llamada encontrada en este cliente. Sus parámetros exactos no están verificados: no inventarlos.

### 6.2 Matriz por apartado

| Apartado | Datos actuales | Fuente/persistencia | Tabla/RPC efectiva |
|---|---|---|---|
| Cuenta | `Session`, identidad y estados ready/configured/busy/waiting/error | Supabase Auth + DPAPI nativo | API Auth; no tabla pública consultada |
| Perfil | Campos de §3 | `hb-profile-v1`, localStorage | Ninguna |
| Amigos/solicitudes/bloqueos | Perfil social y mapa `relationships[userId]` | Servicio vacío o arrays de demo en memoria | Ninguna |
| Mensajes | `id,from,to,body,at,read` | Demo en memoria | Ninguna |
| Presencia | status/shareMusic y pista activa | Local; regla `visibleMusic` | Ninguna |
| Insignias/cosméticos | Catálogos y selección de decoración local | Arrays TS, campos locales | Ninguna; sin concesiones remotas |
| Avisos | id/name/body/date/type y leído/eliminado | Local, releases/updater; demo aparte | Ninguna Supabase |
| Biblioteca | id/catalogId/title/artist/album/cover/duration/genre | `hb-library-v1` | Ninguna |
| Playlists | id/name/trackIds/cover/description/banner | `hb-playlists-v1` | Ninguna |
| Gustos | artists/excluded/history | `hb-taste-v1` | Ninguna |
| Personalización musical | artists/genres/completed | `hb-personalization-v1` | Ninguna |
| Letras ajustadas | offset/lrc por canción | `hb-lyrics:<id>` | Ninguna |
| Preferencias del reproductor | crossfade/preload/provider/tamaños/etc. | `hb-player-preferences` | Ninguna |
| Idioma | selección/automático | `hb-language` | Ninguna |
| Descargas/caché/metadatos | archivos y datos nativos | Disco, comandos Rust | No bucket Supabase |

Avisos leídos/eliminados: `hb-notifications-v1`; demostraciones se filtran de esa persistencia. No incluir el contenido real del almacenamiento del usuario en el documento o mockups.

### 6.3 Contratos de servicios sociales

`SocialService` define `mode`, `snapshot`, `findExact`, `friendship`, `send`, `read`, `readNotice`, `signInGoogle`, `signOut`. `useSocial` usa la implementación sin servicio por defecto y puede cambiar a demo solo cuando `import.meta.env.DEV` es verdadero. El modo `authenticated` existe en el tipo, pero no se encontró adaptador que lo implemente.

Los métodos OAuth del servicio social son restos de una frontera prevista y arrojan errores; el acceso real usa `AuthProvider`, no esos métodos. No crear un tercer sistema de autenticación para el nuevo diseño.

Snapshot social: `profiles[]`, `relationships{}`, `messages[]`, `notices[]`. Las notificaciones sociales contienen `id,kind,title,body,route,userId?,read`; tipos de evento: solicitud, mensaje, amistad aceptada, insignia. Son estructuras de aplicación, no esquema SQL confirmado.

### 6.4 Backend nativo y proveedores externos

React llama `invoke()` en Windows; varias búsquedas usan rutas `/api/music/...` en desarrollo web. Rust registra comandos en `desktop/src-tauri/src/lib.rs`. Módulos relevantes: `catalog/mod.rs`, `music.rs`, `audio/mod.rs`, `artists.rs`, `artwork.rs`, `metadata/mod.rs`, `metadata/cover.rs`, `downloads.rs`, `stream_cache.rs`, `playlists.rs`, `translation.rs`, `themes.rs`, `releases.rs`, `local_files.rs`, `auth.rs`, `extractor_service.rs`, `music_jobs.rs`.

Servicios auxiliares web: `desktop/server/music-api.ts`, `lyrics-api.ts`. Fuentes musicales incluyen YouTube/SoundCloud y rutas de catálogo Audius; artistas usan información de Deezer; búsqueda de carátulas iTunes es opcional; traducción MyMemory; noticias/actualizaciones GitHub. Esto no es una aplicación completamente sin red. No inventar endpoints nuevos ni sustituir servicios desde una maqueta.

Eventos nativos de descarga: `download-progress` y `download-background`; el frontend diferencia trabajo pausado, pendiente, activo y completado. Auth guarda un mapa cifrado en `auth-session.dpapi` dentro del directorio de datos de la app, mediante comandos `auth_storage_get/set/remove`; no localStorage para tokens. No exponer este archivo ni sus contenidos.

## 7. Compartir contenido y economía: límites reales

Compartir canción en `TrackActions.tsx` copia un enlace YouTube cuando el ID empieza por `yt:`; otras fuentes tienen esa acción deshabilitada. Éxito/error se muestran en diálogo. No envía mensajes a amigos. Temas se exportan como archivo listo para compartir externamente; tampoco hay envío directo por chat integrado.

No se encontró una tienda de cosméticos activa, carrito, compra, comprobante, inventario remoto, equipamiento validado por servidor, panel administrativo ni sorteo/ruleta diario conectado en el código activo inspeccionado. Los deseos previos sobre esas funciones no son funcionalidades existentes.

La política comercial permite cosméticos mediante Discord con verificación manual y entrega administrativa autorizada por servidor. No introducir pagos con tarjeta, datos bancarios o credenciales financieras en el diseño. No incorporar claves privilegiadas en cliente. Beta tester, insignia cosmética y administrador son conceptos separados; una donación no otorga administración. La música debe continuar accesible gratuitamente.

## 8. Clasificación de funciones y evidencia

| Función | Clase | Alcance de evidencia / pendiente |
|---|---|---|
| Validación de configuración pública y callback OAuth | IV | Pruebas unitarias actuales; no usa claves reales en tests |
| Flujo PKCE, duplicados, caducidad, cancelación | IV | Tests de controlador y SDK con transporte de prueba |
| Sesión persistida/renovada/cerrada con SDK | IV en transporte de prueba | No certifica sesión real en Windows |
| Login Google completo navegador→app→sesión | INV | Implementación existente; intento real informado fallido |
| Deep link nativo y DPAPI | INV en esta auditoría | Comprobaciones anteriores favorables; no repetidas aquí |
| Bienvenida con Google funcional y omitir perfil | NI | Existe bienvenida antigua con nombre obligatorio |
| Formulario local foto/banner/nombre/bio | INV | Código conectado; no se repitieron pruebas visuales |
| Identificador de usuario: validación local | INV | Regex inspeccionada; no disponibilidad remota |
| Perfil asociado a usuario Auth y sincronizado | NI | `self` y almacenamiento local |
| Avatar que abre directamente Mi perfil | NI | Abre menú intermedio |
| Pantallas amigos/solicitudes/mensajes | P | UI existente, servicio real ausente |
| Operaciones de relación y mensajes demo | IV | Cuatro pruebas sociales actuales cubren reglas locales |
| Visibilidad de actividad según presencia | IV, lógica | Prueba `private presence...`; no presencia remota |
| Bloqueos, leído y búsqueda exacta reales | NI | Solo modelo/demo |
| Insignias otorgadas/inventario/compras | NI | Catálogo visual no equivale a concesión |
| Notificaciones locales y updater | INV | Código conectado; no prueba integral actual |
| Notificaciones sociales reales | NI | Solo ejemplos |
| LRC mejorado/karaoke con anclas reales | IV, lógica | Parser y preservación de tiempos en tests |
| Whisper/WhisperX automático | NI | No encontrado en flujo activo de letras |
| Cola/repetición/aleatorio y orden de playlists | IV, lógica | Pruebas actuales; reproducción audible no verificada aquí |
| Descargas/offline/importación en segundo plano | INV | Código conectado; sin ensayo de red/archivos actual |
| Biblioteca/edición de playlists | INV de UI | Utilidades de orden y duración sí verificadas |
| Mixes deterministas | IV, lógica | Tests; no garantiza resultados remotos ilimitados |
| Recomendaciones siempre disponibles | NI como garantía | Código tiene estados vacíos/error y depende de fuentes |
| Compartir enlace y exportar tema | INV de UI | Validación de formato de temas sí probada |
| Validación/serialización de temas | IV | Tests de tamaño, formato, URL y datos desconocidos |
| Panel admin, recap anual, ruleta/premios | NI en código activo inspeccionado | No diseñarlos como parte funcional terminada |
| Consumo máximo 300 MB o ausencia de picos CPU | No verificado | Requiere mediciones; no es consecuencia de un diseño CSS |

IV no significa que toda la pantalla tenga aprobación visual. Las pruebas de browser existentes incluyen `desktop/tests/browser/auth.spec.ts`, `profile.spec.ts`, `social.spec.ts`, `stabilization.spec.ts`, `production.spec.ts` y otras musicales. La prueba de perfil inicial todavía espera nombre obligatorio, y una prueba social espera Google deshabilitado en navegador. Esas expectativas deberán revisarse al cambiar el producto; no son prueba de login nativo.

## 9. Recomendaciones para el diseño externo — NO implementadas

Estas recomendaciones son propuestas de maquetación, no hechos sobre el CSS actual. Conservar los campos, restricciones, estados y acciones anteriores. No agregar funcionalidades por llenar espacio visual.

### 9.1 Tamaño, espaciado y adaptación

- Diseñar primero a 1200 × 840 y comprobar 960 × 640, 1366 × 768 y 1920 × 1080 en unidades CSS. Considerar escalado Windows 125/150%; no asumir píxeles físicos iguales a CSS.
- Usar contenido flexible `minmax(0,1fr)`, `min-width:0` y `min-height:0` en áreas desplazables. Evitar que `overflow:hidden` impida llegar al final en Studio.
- Escala de espaciado propuesta: 4, 8, 12, 16, 24, 32 px; padding principal 24–32, reducido a 16–20 cuando falta ancho. Mantener separación entre acciones primarias, navegación y destrucción.
- Texto base propuesto 14–16 px, encabezados de sección 20–24, títulos 28–32. Respetar tamaños configurables, textos largos, alfabetos no latinos y traducciones más extensas.
- Botones/campos propuestos de 36–44 px de alto. Iconos de 18–22 px con área clicable suficiente y nombre accesible. No comunicar error, estado o selección solo por color.
- Perfil: tarjeta de 420–480 px dentro de una composición de escritorio; editor lateral de 280–320 px solo con espacio suficiente. En ventana estrecha pasar editor debajo con scroll; evitar pie absoluto encima de campos.
- Cuenta/bienvenida: contenido centrado de aproximadamente 480–640 px; jerarquía visible para Google y continuar sin cuenta; no obligar a completar datos para navegar. Cuenta y editor pueden compartir encabezado y tarjetas sin duplicar formularios.
- Mensajes: lista lateral de 200–260 px, conversación flexible; scroll del historial y compositor accesible. A mínimo ancho, priorizar conversación con acceso Volver; ese comportamiento compacto sería una mejora, no una ruta ya implementada.
- Banners: mantener fuente 3:1 y recorte centrado; avatar circular con imagen cuadrada. Portadas musicales cuadradas con `object-fit:cover` y fallback; no deformar la mascota, que usa `contain`.

### 9.2 Temas, capas y movimiento

- Construir con variables existentes; entregar variantes clara y oscura y al menos un acento alternativo. No fijar naranja en toda regla si el usuario puede cambiarlo.
- Evitar imponer blur de 28 px a toda la ventana. Reservar transparencia para superficies pequeñas; no animar filtros/sombras enormes continuamente. Preferir transiciones discretas de opacidad/transformación.
- Respetar `prefers-reduced-motion`, estados oculto/minimizado y estilos que pausan animaciones cuando `html[data-background=true]`. No prometer reducción numérica de CPU sin medir.
- Usar diálogos/popovers con capas coherentes, foco visible y cierre predecible. El panel de notificaciones debe quedar por encima del contenido, sin depender solo de aumentar un z-index dentro de un contexto inferior.
- Mantener texto seleccionable en campos y contenido donde copiar sea útil; no bloquear entrada, selección de mensajes o accesibilidad con una regla global indiscriminada.

### 9.3 Estados que la IA de diseño debe entregar

Para cada ficha S/M, incluir variantes aplicables: normal, hover, foco, seleccionado, deshabilitado, cargando, vacío, error y éxito. Si el código no tiene un estado de carga (perfil puramente local), no inventar una consulta remota para justificar un skeleton.

Especialmente necesarios:

1. Bienvenida sin cuenta y acceso voluntario; propuesta marcada como cambio de producto.
2. Cuenta local, preparando sesión, navegador abierto, cancelado/caducado, fallo y sesión real conectada.
3. Perfil sin foto/banner/bio, con datos completos, edición de cada campo y errores de archivo/guardado.
4. Amigos/solicitudes/mensajes sin servicio, demo claramente rotulada y vacío; versión futura conectada solo como variante planificada.
5. Lectura de notificaciones, sin leer, vacío, borrado/deshacer y error.
6. Música disponible/no disponible offline, descarga desconocida en porcentaje, letras sin sincronización o inexistentes.

### 9.4 Contrato de entrega para la otra IA

Entregar HTML/CSS presentacional por pantalla y componentes, con datos de ejemplo claramente ficticios y sin conexiones de red. Separar catálogos de decoración/insignias/tipos de aviso de la lógica visual. Documentar nombres de eventos esperados, no simular autenticación ni permisos.

Mantener componentes React/servicios existentes como autoridad para acciones. Los callbacks que deberá conectar la integración incluyen `onNavigate`, `onClose`, `save`, acciones del reproductor, `signIn/signOut/cancel`, acciones de relaciones y notificaciones. No copiar tokens al DOM, no crear claves, no cambiar Supabase y no convertir una maqueta en nueva fuente de datos.

No borrar funcionalidades al simplificar el menú: trasladar sus accesos. Conservar música sin cuenta, opciones de idioma, temas, preferencias, créditos, mensajes de error y confirmaciones destructivas. No cambiar nombres de claves de almacenamiento sin migración.

## 10. Riesgos y datos aún necesarios

1. **OAuth real no confirmado:** hace falta reproducir un intento completo con el usuario y registrar únicamente etapas/errores seguros, nunca códigos o tokens. No asumir fallo de claves por mensajes obsoletos del perfil.
2. **Esquema remoto no disponible:** antes de diseñar formularios con campos de servidor, obtener definición de solo lectura de tablas/columnas/RPC/políticas. Los campos actuales son contratos locales; su compatibilidad con SQL remoto no está certificada.
3. **Perfil local independiente de cuenta:** cualquier conexión futura necesita decidir migración, conflicto de nombres, imágenes y separación por cuenta. No sobrescribir automáticamente el perfil local con metadatos Google.
4. **Storage no conectado:** no mostrar «subido a la nube» tras guardar una data URL local. Los buckets mencionados no bastan para implementar upload ni permisos.
5. **CSS acumulado:** tamaños/overflow/capas deben comprobarse en ambos modos y con zoom. La auditoría de fuentes no prueba ausencia de solapamientos.
6. **Validación local no es autorización:** demos y selección de insignias no conceden derechos. Solo servicios autenticados autorizados pueden entregar cosméticos remotos.
7. **Persistencia local:** las imágenes ocupan cuota de localStorage; existen mensajes de fallo. No eliminar esos estados del diseño.
8. **No equivalencia HTML/Tauri:** una página de mockup no dispone de `invoke`, DPAPI, deep links, descargas nativas o updater. Debe etiquetar esos puntos como integración pendiente.
9. **Pruebas visuales pendientes:** no certificar resolución, navegación por teclado, contraste o igualdad con referencias hasta probar las pantallas renderizadas. No se generó una nueva captura en esta auditoría.

## 11. Registro de validación de esta entrega

Ejecutado desde `desktop/` el 5 de diciembre de 2026:

```text
npm.cmd test             36 aprobadas, 0 fallidas
npx.cmd tsc --noEmit     salida 0, sin errores
```

Las pruebas cubren lógica de carátulas, auth, colecciones, géneros, reproducción/LRC, sesiones/gustos, social demo y temas. No se ejecutaron Playwright, build de producción, pruebas Rust ni Google interactivo en esta auditoría documental. Resultados de turnos anteriores no se presentan como nuevas ejecuciones.

No se cambió código de aplicación, configuración de servicios ni base de datos. Este documento es una fotografía del código inspeccionado, no una aprobación de publicación ni una promesa de funciones futuras.

## 12. Ampliación: mapa de navegación para diseñar sin el repositorio

Esta ampliación desarrolla las fichas S01–S08. No autoriza ni implementa sus recomendaciones. Los resultados de pruebas de §11 corresponden a la auditoría original y no se han vuelto a ejecutar por esta ampliación documental.

### 12.1 Tres conceptos que deben mantenerse separados

| Concepto | Qué significa hoy | Qué NO significa |
|---|---|---|
| Perfil local | Nombre, imágenes y preferencias de esta instalación | Cuenta registrada, perfil público o datos sincronizados |
| Cuenta conectada | Supabase Auth entregó una sesión a React | Amigos, mensajes, inventario o perfil remoto conectados |
| Estado de presencia | Preferencia local En línea/Suspensión/No molestar/Desconectado | Estado real de red, de Google o de una sesión remota |

Una cuenta puede estar conectada y conservar un perfil local con presencia «Desconectado». No sustituir una etiqueta por otra. Tampoco usar «Mi sesión» musical como enlace de inicio de sesión: actualmente inicia música personalizada.

### 12.2 Recorridos actuales, paso a paso

```text
Abrir aplicación
  └─ Finaliza pantalla de arranque
      ├─ Sin nombre local → Bienvenida obligatoria
      │                     └─ Guardar nombre → interfaz musical
      └─ Con nombre local → interfaz musical

Avatar lateral → Menú de perfil
  ├─ Ver perfil → Mi perfil → Editar mi perfil → Editor
  ├─ Editar perfil → Editor
  ├─ Personalización → mismo Editor, inicialmente en Banner
  ├─ Amigos → búsqueda exacta / amigo / bloqueado → perfil visitante
  ├─ Solicitudes → persona → perfil visitante
  ├─ Mensajes → elegir amigo → conversación → Ver perfil
  └─ Configuración de cuenta → Google / sesión / cierre

Ajustes → Gestionar nombre y foto → Editor
Cuenta → Preferencias musicales → selección de artistas y géneros
Pestañas sociales → Mi perfil / Amigos / Solicitudes / Mensajes / Cuenta
Cerrar sección social → contenido musical determinado por el estado anterior
```

No existe una URL distinta para cada pantalla. No hay historial de rutas de navegador implementado por un router. Un diseño no debe depender de que la flecha Atrás del navegador restaure formularios, scroll o conversaciones.

Pulsar Mi perfil en las pestañas llama a la ruta `profile` sin `userId` y vuelve al perfil propio. Pulsar un nombre de otra persona proporciona su identificador. Cerrar la sección social limpia su selección, pero no debe interrumpir el audio. Abrir Cuenta no requiere detener una canción.

### 12.3 Estructura común de las pantallas sociales

Orden de lectura y de composición actual:

1. Encabezado de sección: marca contextual, título y botón de cierre.
2. Franja de entorno: perfil local, cuenta conectada/perfil local o demostración explícita. Control de ejemplos exclusivamente en desarrollo.
3. Navegación por pestañas. Mensajes puede mostrar cantidad de no leídos.
4. Contenido específico: tarjeta, editor, listado, solicitudes, conversación o cuenta.
5. Aviso de operación mediante `role=status` cuando corresponde.

El editor y Personalización son rutas adicionales, pero no tienen pestaña propia en ese grupo de cinco. No inventar un sexto tab obligatorio; el diseñador puede proponer una reorganización etiquetada como futura.

**Objetivo futuro solicitado:** avatar → Mi perfil directamente; bienvenida con Google y modo local; entrada Cuenta desde Ajustes. Son cambios pendientes, no descripción de la navegación existente. La propuesta debe conservar accesos a todas las funciones del menú actual aunque deje de existir ese menú.

## 13. Ampliación: variantes de perfil y contrato del editor

### 13.1 Perfil propio frente a perfil visitante

| Elemento | Propio, lectura | Propio, edición | Visitante actual |
|---|---|---|---|
| Fuente de datos | `localSocialProfile` | Borrador de ese perfil | Coincidencia por ID en snapshot demo |
| Nombre / @usuario / bio | Visibles, no editables en línea | Controles en panel de identidad | Visibles, sin edición |
| Avatar | Imagen o inicial; botón inactivo | Abre carga/quitar foto | Inactivo |
| Banner | Imagen o gradiente | Lápiz abre fondo/banner | Solo lectura |
| Decoración | Renderizada si se eligió | Selector de catálogo | Solo lectura |
| Presencia | Indicador local | Selector y compartir música | Dato de ejemplo, sin sesión real |
| Insignias | Lista propia vacía | Consulta informativa, no concesión | Puede tener insignias de ejemplo |
| Likes | `—`, sin dato público | No editable | Dato de modelo; no acción real de like |
| Discord | Abrir si enlace válido | Editar enlace | Abrir si enlace válido |
| Actividad musical | Condicional según §3.3 | Misma regla sobre borrador | Se pasa `music:null`: no se muestra |
| Acción principal | Editar mi perfil | Guardar perfil | Solicitud o acciones de relación |

No existe ficha de perfil remoto descargada por URL ni un botón de seguir usuarios que sustituya amistad. El contador de likes es texto informativo, no un botón de votación. No colocar lápices, selector de insignias o controles de presencia en el perfil ajeno como si el visitante tuviera permiso de edición.

Si se pide un usuario que no está en el snapshot, se muestra estado no disponible y Volver a amigos. El perfil local no es respaldo para una identidad inexistente. La variante remota real deberá diseñarse más adelante, cuando existan contratos y permisos verificados.

### 13.2 Paneles del editor: inventario completo

| Panel (`ProfileField`) | Controles existentes | Resultado en el borrador |
|---|---|---|
| `identity` | Nombre, Nombre de usuario provisional, Descripción | Modifica `name`, `username`, `description` |
| `avatar` | Input de archivo y Quitar foto | Modifica `photo`; sin imagen se usa inicial |
| `banner` | Botones de fondos, input de imagen y Quitar imagen | Modifica `background`/`banner`; elegir fondo limpia la imagen |
| `decoration` | Botones del catálogo de seis decoraciones | Modifica `decoration`; Ninguna elimina adorno |
| `badges` | Título y explicación de concesión por servidor | No modifica datos |
| `status` | Cuatro botones de estado y checkbox Mostrar actividad musical | Modifica `status` y `shareMusic` |
| `discord` | Campo URL con ejemplo de formato | Modifica `discord` |

Todos tienen cierre del panel mediante X; esto vuelve a la previsualización sin descartar automáticamente el borrador. El botón Guardar perfil guarda los campos locales permitidos, no `id`, `badges` o `likes`. La tarjeta no sirve como autorización de cosméticos: sus opciones actuales son locales y gratuitas.

### 13.3 Validaciones explicadas para una interfaz comprensible

- **Nombre visible:** puede contener espacios y caracteres de nombres humanos. No se aplica la regex del username. Un valor solo de espacios no se acepta; se recorta a 32 caracteres al guardar.
- **Nombre de usuario:** opcional actualmente. Si se rellena, admite únicamente letras ASCII minúsculas, dígitos y guion bajo, entre 3 y 24 caracteres. Un identificador con solo letras puede ser válido; no se exige mezclar letras y números. No admitir espacios, acentos o arroba en el valor almacenado. La arroba se añade al mostrarlo.
- **Descripción:** hasta 120 caracteres; no existe editor enriquecido, markdown, enlaces con vista previa ni HTML. La bienvenida usa input de una línea; el editor nuevo usa textarea. Es una diferencia actual, no dos biografías distintas.
- **Discord:** no es un nombre de usuario Discord ni inicio de sesión Discord: es un enlace HTTPS de los hosts permitidos. Campo vacío es válido. No inventar OAuth de Discord.
- **Imágenes:** solo los tres formatos admitidos; JPEG corresponde habitualmente a extensión JPG/JPEG. La validación se basa en el tipo MIME y tamaño. La compresión puede fallar aunque el archivo de entrada cumpla el límite. El editor no proporciona recorte manual del avatar/banner: recorta al centro. El recortador de playlists es otro componente y no está conectado aquí.
- **Fondo y decoración:** valores por ID de catálogo. Los nombres legibles son etiquetas; no crear IDs nuevos en la maqueta y presentarlos como compatibles.

**Recomendación visual, no implementada:** separar claramente Nombre visible y `@Nombre de usuario (opcional)`; poner reglas de formato junto al segundo, y errores junto al campo además del aviso general. Mostrar «Guardado en este equipo» en lugar de «Perfil publicado». Añadir aviso de cambios sin guardar sería una mejora pendiente, no algo que el HTML deba fingir como ya conectado.

### 13.4 Guardar, navegar y restablecer

El estado de edición está en React. Subir imagen o elegir decoración actualiza la previsualización, pero no guarda hasta confirmar. No hay autosave, historial de versiones ni deshacer global del perfil. El guardado exitoso no navega automáticamente fuera del editor.

Cambiar de ruta puede desmontar o reiniciar el editor. En particular, editar y personalización usan claves distintas. No garantizar que un borrador sobreviva a esos cambios. Restablecer bienvenida tiene su propia confirmación y vacía el nombre guardado; no equivale a cerrar sesión Google, borrar cuenta ni eliminar biblioteca.

## 14. Ampliación: bienvenida, acceso y cuenta como flujo visual

### 14.1 Lo actual y la futura experiencia deseada

| Aspecto | Implementado hoy | Pendiente solicitado |
|---|---|---|
| Primera apertura | Pedir perfil local; nombre obligatorio | Elegir música sin cuenta o Google voluntario |
| Google en bienvenida | Botón sin acción, deshabilitado | Reutilizar el acceso real del proveedor Auth |
| Información de conexión | Mezcla de mensajes fijos y reales | Una explicación coherente por estado |
| Configuración inicial remota | No existe | Decidir después del login si necesita completar perfil |
| Usuario existente | Sesión puede restaurarse; perfil sigue local | Cargar perfil remoto cuando se implemente adaptador |
| Acceso posterior | Disponible en Cuenta social | Entrada directa y clara desde Configuración |

No existe una pantalla separada de registro que pida segundo nombre, fecha de nacimiento, teléfono o contraseña. No agregarlos por convenciones de otras apps. El usuario no debería tener que completar una ficha social para usar música; esa intención aún requiere corregir la bienvenida.

### 14.2 Secuencia de Google y puntos de presentación

1. La aplicación inicializa la configuración y el almacenamiento protegido. Mostrar estado de preparación, no afirmar que el usuario está autenticado.
2. Cuenta permite Continuar con Google si está preparada/configurada y no está ocupada ni esperando.
3. El código solicita una URL OAuth PKCE y abre el navegador del sistema. La vista explica que el usuario debe continuar allí y ofrece Cancelar acceso. La música puede seguir.
4. Google y Supabase realizan la autenticación fuera de la app. La IA de diseño no debe reproducir formularios de credenciales de Google dentro de HikibiBox.
5. El enlace vuelve a Tauri; se valida origen lógico/ruta/código y estado pendiente antes del intercambio. Puede fallar o caducar. No mostrar éxito solo porque se abrió el navegador.
6. Cuando el estado Auth contiene sesión, Cuenta muestra identidad y Cerrar sesión. El perfil local no se convierte automáticamente en perfil sincronizado.

El registro de Windows y las verificaciones técnicas previas no prueban que el usuario completó este recorrido. El intento fallido comunicado no tiene causa raíz confirmada. No atribuirlo a claves incorrectas, restricciones de Google o RLS sin evidencia.

### 14.3 Contenido de Configuración de cuenta

La pantalla actual agrupa acceso real, identidad provisional, idioma y preferencias musicales. No ofrece cambiar email, administrar dispositivos, revocar otras sesiones, eliminar cuenta o gestionar suscripciones. Cerrar sesión usa alcance local: no se debe describir como «cerrar todas las sesiones en todos los equipos».

**Recomendación de distribución:** bloque de acceso arriba, identidad local debajo y enlaces de preferencias separados. El email es información de cuenta, no un campo editable. Mantener mensaje claro de que fotos/bio siguen locales. No mostrar insignia de conexión pública al guardar el perfil.

### 14.4 Mensajes contradictorios que deben figurar en el diseño como problemas

- Bienvenida declara que Google OAuth no está configurado mediante texto fijo, aunque Auth pueda estar configurado.
- Servicio social no disponible contiene un error que mezcla falta de conexión social con falta de OAuth. Son problemas distintos.
- «Perfil local sin autenticación» y «Cuenta conectada · perfil local» son estados diferentes; el diseño debe conservar la distinción.
- Los errores de inicialización y canje son genéricos; no hay diagnóstico por etapas visible. Añadirlo requerirá implementación posterior.
- La espera no se libera por un temporizador visual al vencer el plazo. Diseñar una variante de acceso caducado es una propuesta, no un estado automático completo ya implementado.

## 15. Ampliación: amigos, solicitudes y conversaciones

### 15.1 Qué es un listado de personas en esta versión

La misma fila se reutiliza conceptualmente en resultados, amigos, bloqueados y solicitudes. Está construida dentro de `SocialWorkspace.tsx`, no exportada como componente separado. Presenta icono genérico, nombre y username; al lado, acciones según relación. No tiene última conexión, ciudad, número de amigos mutuos, fecha de amistad ni resumen de biografía.

No hay directorio público general cargado desde Supabase. Búsqueda consulta coincidencia exacta del servicio local/demo; no tiene autocompletado remoto, scroll infinito o búsqueda tolerante. Al escribir de nuevo se limpia la marca de búsqueda completada; al cambiar de ruta se limpian aviso y texto del compositor, pero no se reinician necesariamente todos los estados del formulario de búsqueda.

### 15.2 Transiciones existentes en el servicio de demostración

| Acción | Estado permitido | Estado resultante |
|---|---|---|
| Enviar solicitud | `none` | `outgoing` |
| Cancelar solicitud | `outgoing` | `none` |
| Aceptar solicitud | `incoming` | `friends` |
| Rechazar solicitud | `incoming` | `none` |
| Eliminar amigo | `friends` | `none` |
| Bloquear | `none`, `incoming`, `outgoing`, `friends` | `blocked` |
| Desbloquear | `blocked` | `none` |

Desbloquear no restaura automáticamente la amistad. No hay bandeja de solicitudes rechazadas. En demo se puede volver a solicitar desde `none`; esto no certifica la restricción SQL remota. No se encontraron confirmaciones modales específicas antes de eliminar amigo o bloquear en esta UI; añadirlas sería una mejora por decidir.

El mensaje de éxito de relación dice expresamente que el cambio ocurrió en ejemplos locales. Las transiciones inválidas se rechazan en el servicio. No reemplazar ese mensaje por «Solicitud enviada» sin la aclaración de demo mientras no exista backend conectado.

### 15.3 Solicitudes y vacíos diferenciados

- Recibidas: título, filas entrantes con Aceptar/Rechazar, o mensaje vacío explícito.
- Enviadas: título y filas salientes con Cancelar; si no hay filas, actualmente falta mensaje vacío específico.
- Ambos tipos permiten visitar el perfil y bloquear. Mensaje permanece deshabilitado hasta ser amigos.
- No hay selector masivo, aceptar todas, orden por fecha, notificación push ni contador remoto persistente.

**Recomendación:** entregar vacíos propios para cada sección y mensajes de acción pendientes/error; conservar ambas secciones sin mostrar personas inventadas como contactos reales. El contador de pendientes, si se propone, debe derivarse de datos disponibles y etiquetarse como nuevo elemento visual.

### 15.4 Conversaciones: información realmente disponible

Lista izquierda: nombre de amigo, icono de conversación, resaltado seleccionado y contador de recibidos sin leer. No hay última frase, hora del último mensaje o orden por actividad implementados en esa lista. La lista surge del conjunto de amigos, incluso si no existe historial.

Panel derecho: enlace Ver perfil, historial y compositor. Modelo de mensaje: `id`, remitente `from`, destinatario `to`, `body`, fecha ISO `at`, booleano `read`. No hay `deliveryStatus`, adjuntos, reacciones, reply ID ni estado editado. El render muestra hora local, no separadores de día ni zona horaria explícita.

El envío es por submit del formulario. No hay manejador especial de Enter para enviar en el textarea; no prometer ese atajo. Cambiar de ruta, usuario o modo limpia `text`; no existe borrador persistente por conversación. No hay despliegue automático de historial antiguo por páginas.

Al abrir un chat válido se invoca `social.read`. El fallo de esa llamada se descarta en el efecto actual: no hay aviso dedicado de error de lectura. `read` modifica contadores demo, no confirma recepción en otro dispositivo. El contador general de pestaña cuenta entradas `!read`, y el de cada conversación cuenta recibidas de esa persona `!read`.

**Recomendación de variantes para la maqueta:** sin amigos; amigos sin conversación elegida; conversación sin mensajes; recibidos y enviados; texto largo; texto vacío; envío ocupado; error de envío; relación bloqueada/no válida. No representar «entregado» o «visto por la otra persona» con checks como función real existente.

### 15.5 Compartir no es mensajería

Copiar enlace musical al portapapeles y exportar tema son funciones separadas. No existe selector de amigo para enviarlos ni tarjeta musical embebida en mensajes. La IA puede proponer esos diseños como futura ampliación, pero debe excluirlos de los controles funcionales requeridos para esta versión.

## 16. Guía técnica de integración para la IA externa

### 16.1 Reutilizar antes de duplicar

| Necesidad de diseño | Componente/contrato disponible | Precaución |
|---|---|---|
| Tarjeta propia y ajena | `ProfileCard` con `profile`, `music`, `onEdit?`, `onError` | `onEdit` ausente significa lectura; no mostrar controles activos |
| Editor completo | `ProfileEditor` con `profile`, `save`, `music`, `personalization` | Borrador local; no inventar endpoint de guardado |
| Cuenta Google | `AuthAccount` + `useAuth` | Un único estado Auth compartido, no sesiones falsas por pantalla |
| Contenedor social | `SocialWorkspace` con ruta/usuario/controlador | Conservar navegación y mensaje de entorno |
| Diálogo auxiliar | `SessionDialog` | Cierre/teclado; no cerrar todo el reproductor |
| Menú de acciones | `ContextMenu` | Mantener roles, foco, submenús y deshabilitados |
| Foto y banner | `photoData` | Resultado data URL local; no URL de upload remoto |
| Colores y fuentes | Variables CSS + preferencias existentes | No reemplazar acento/tema configurables por colores rígidos |
| Textos | `t()` y diccionarios cuando existan | Cobertura social incompleta; no prometer traducción total |

Las rutas completas de estos componentes están en §2–§4. El CSS de perfiles/cuenta/social se concentra en `desktop/src/Modules/UI/social.css` y `profile.css`; además recibe reglas globales del reproductor y de modo Studio. `AuthAccount` no introduce un sistema de diseño o kit nuevo. No requiere instalar una librería para dibujar una tarjeta, un tab o un campo.

### 16.2 Contrato presentacional sugerido para la entrega HTML/CSS

La IA externa puede documentar eventos semánticos como «abrir perfil», «editar identidad», «guardar borrador», «iniciar Google», «cancelar acceso» y «enviar mensaje demo». Esos nombres describen intención, no nuevas APIs del proyecto. Al integrar, deben mapearse a los callbacks existentes.

Si necesita contenido para la maqueta, usar etiquetas como «Nombre de ejemplo», «usuario_ejemplo» y «Mensaje de demostración», sin afirmar que son registros reales. No incluir claves, dirección privada de proyecto Supabase o información personal para que la vista parezca conectada. No consultar servicios externos desde el prototipo.

Solicitar entrega por componentes y variantes, no una sola imagen: contenedor social, pestañas, tarjeta de perfil, panel de edición, cuenta, fila de persona, bandejas de solicitudes, lista de conversaciones, burbuja, compositor y estados vacíos/errores. Su estructura debe permitir posterior conversión a JSX sin scripts que manipulen el estado de React por fuera.

### 16.3 Requisitos de interacción y adaptación

- En escritorio mantener jerarquía y espacio para música; una vista de perfil no debe cubrir innecesariamente los controles globales.
- Hacer claramente distintos navegación, acciones de formulario y acciones destructivas.
- Cada botón de solo icono necesita nombre accesible y foco visible. Inputs con etiqueta real, no únicamente placeholder.
- Errores deben ser legibles sin depender del rojo; estados activos sin depender solo del acento.
- El panel de edición y el compositor deben seguir accesibles a 960 × 640; dejar scroll vertical cuando falte altura.
- Nombres, biografías y mensajes largos deben envolver sin expandir la ventana. Respetar saltos de línea de texto permitido.
- Una imagen ausente conserva tamaño y muestra inicial/fallback. No ocultar toda la tarjeta por ausencia de banner.
- Los ejemplos demo deben mantener aviso visible, incluso si el nuevo diseño reduce la franja actual.
- No asignar significados remotos a una animación: un spinner no implica upload, y un check no implica validación del servidor.

## 17. Registro de problemas y límites para el rediseño

| Problema o carencia | Evidencia actual | Qué debe aclarar la propuesta |
|---|---|---|
| Entrada confusa a Google | Botón real solo en Cuenta; bienvenida deshabilitada | Punto de acceso voluntario y reutilizable |
| Onboarding bloquea música por nombre vacío | Condición `!profile.name` + diálogo obligatorio | Flujo local sin cuenta como cambio pendiente |
| Username parece segundo nombre | Dos campos consecutivos y reglas distintas | Etiquetas/ayuda que distingan nombre humano e identificador |
| Textos de OAuth obsoletos | Bienvenida y servicio social sin conexión | Separar configuración Auth de sincronización social |
| Causa de login real fallido desconocida | No hay recorrido real exitoso acreditado | Errores por etapa como mejora futura, no diagnóstico inventado |
| Avatar añade paso intermedio | Alterna `ProfileMenu` | Perfil directo sin perder acciones del menú |
| Perfil no está vinculado a cuenta | Datos locales e ID `self` | No afirmar publicación/sincronización |
| Nombre único no comprobado | Solo regex local | Mantener etiqueta provisional |
| Pérdida posible de cambios | Borrador en componente, sin confirmación general | Identificar propuesta de aviso al salir |
| Enviadas carece de vacío explícito | Sección renderiza título y filas | Añadir variante visual propuesta |
| Leído es estado demo, no recibo remoto | Booleano y operaciones en memoria | No diseñar checks de entrega como función actual |
| Compositor no conserva borrador por chat | Efecto limpia texto al navegar | No prometer recuperación del borrador |
| Social auténtico no implementado | `authenticated` solo en tipo; sin adaptador | Separar demo, no disponible y futuro conectado |
| Catálogos no son inventario | Decoraciones y badges definidos en TS | No mostrar compras/propiedad concedida |
| Estilos pueden solaparse | Capas CSS globales y reglas de tamaños | Validación visual pendiente en ambos layouts |

### Criterio final para aprobar una especificación externa

Debe poder reconocerse, sin leer código, qué datos existen, qué se guarda solo en el equipo y qué necesita una integración futura. Una propuesta es compatible si conserva las acciones reales y sus restricciones, no obliga a autenticarse para escuchar música y no muestra demos como interacciones sociales reales. No estará lista para integrarse solo por ser visualmente atractiva: habrá que revisar estados, navegación, accesibilidad y conservación de datos antes de implementar.

Esta ampliación solo modifica este Markdown. No aplica correcciones, no cambia Supabase ni actualiza resultados de ejecución de pruebas.
