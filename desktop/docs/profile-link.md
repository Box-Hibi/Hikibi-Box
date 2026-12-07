# Vinculación del perfil con Supabase

Implementación basada en el esquema exportado por el propietario el 6 de diciembre de 2026.
No cambia SQL, políticas, permisos, OAuth, claves, reproducción ni dependencias.

## Alcance

La sesión existente identifica la fila mediante `profiles.id = session.user.id`.
Se usa el mismo cliente Supabase autenticado y las políticas RLS del servidor.
El cliente solo hace SELECT y UPDATE de `profiles`: no tiene permiso INSERT.
Si falta la fila creada por el servidor, muestra el problema y conserva el perfil local.

| Campo local | Columna remota |
|---|---|
| name | display_name |
| username | username |
| description | bio |
| photo | avatar_url |
| banner | banner_url |
| discord | discord_url |

Las imágenes nuevas se suben a `profile-avatars` y `profile-banners` bajo
`<id-autenticado>/<hash-contenido>.<formato>`. El perfil guarda solo la URL pública.
Se respetan los formatos JPEG/PNG/WebP y los límites de 5/10 MB del esquema.
No se borran objetos antiguos: así no se rompen imágenes referidas por copias anteriores.
Puede quedar un objeto sin referencia si la subida termina y el UPDATE falla.

Fondo, marco local, estado, compartir actividad, idioma y configuración musical
siguen en el dispositivo. No se publican en `user_settings`, `user_presence` ni
`user_equipment`: esos flujos no están integrados en esta intervención.
No se convierten marcos locales en cosméticos concedidos ni se asignan insignias.

## Primer enlace y conservación

En Perfil → Cuenta aparece **Perfil de tu cuenta**:

- **Vincular usando mi perfil local**: copia los campos locales a la fila de la cuenta.
  La pantalla advierte que reemplaza sus campos y muestra el nombre remoto.
- **Recuperar perfil de la cuenta**: carga la fila remota y conserva preferencias locales.
- **Comprobar conexión**: reintenta la lectura sin descartar cambios pendientes.

El perfil de invitado `hb-profile-v1` no se sobrescribe al conectar una cuenta.
Cada usuario tiene `hb-linked-profile-v1:<id>` con perfil, estado pendiente y versión
remota; `:backup` conserva el perfil inicial y `:before-recovery` el borrador previo
a una recuperación explícita. Ninguna de estas entradas contiene tokens de sesión.
Al cerrar sesión vuelve el perfil de invitado. Las cuentas no comparten su caché.

Una vez vinculado, Guardar perfil conserva primero el borrador local y después
intenta sincronizarlo. Un error de red, cuota, nombre ocupado o RLS no lo elimina.
La pantalla Cuenta informa del resultado y permite reintentar. Al reiniciar se
recupera la versión del servidor solo si no hay cambios locales pendientes.
Los conflictos con cambios remotos no se sobrescriben silenciosamente; la
recuperación explícita guarda una copia del borrador.

No hay sondeo periódico ni suscripción social. La lectura ocurre al iniciar la
sesión/restaurarla y al solicitar recuperación; las escrituras, al vincular o guardar.

## Archivos de esta intervención

Nuevos:
- `src/profile/profileLink.ts`: conservación, estado y migración por usuario.
- `src/profile/supabaseProfile.ts`: filas y Storage con la sesión existente.
- `src/profile/useProfileLink.ts`: ciclo de vida React y separación por cuenta.
- `src/profile/ProfileLinkPanel.tsx`: controles y resultado real de sincronización.
- `tests/profile-link.test.ts`, `tests/profile-adapter.test.ts`.
- `docs/profile-link.md`.

Modificados:
- `src/auth/AuthProvider.tsx`: acceso al cliente existente, sin alterar OAuth.
- `src/auth/AuthAccount.tsx`: descripción actualizada del alcance.
- `src/Modules/UI/Profile.tsx`: almacenamiento vinculado y soporte de URL HTTPS.
- `src/Modules/UI/ProfileEditor.tsx`: guardado y mensajes de estado.
- `src/Modules/UI/SocialWorkspace.tsx`: ID autenticado, estado y panel de vínculo.
- `src/Modules/UI/playerControls.tsx`: pasa el estado del perfil a su vista;
  no se cambia lógica de audio.
- `package.json`: añade las dos suites al comando de pruebas, sin dependencias nuevas.

## Validación y límites

Pruebas unitarias: conservación y recuperación, errores, aislamiento de cuentas,
respuestas tardías, cuota local, campos permitidos, filtros del ID y versión,
subidas, conflictos y fila ausente. El transporte de Supabase se simula en pruebas;
no valida el comportamiento de triggers ni los permisos desplegados realmente.

Para la prueba real en Windows:
1. Iniciar sesión y abrir Perfil → Cuenta.
2. Revisar el nombre remoto y elegir vincular el perfil local.
3. Comprobar estado sincronizado, foto, banner y descripción.
4. Reiniciar y comprobar la recuperación.
5. Editar el perfil y verificar el guardado.
6. Cerrar sesión y comprobar que sigue disponible el perfil de invitado.

Pendientes: validación real de extremo a extremo, funciones sociales, sincronización
de preferencias adicionales e inventario. No se ha generado instalador ni publicado.
