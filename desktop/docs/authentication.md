# Google OAuth en Windows

Esta integración autentica cuentas. No sincroniza perfiles, amigos, mensajes,
inventario ni permisos administrativos. El reproductor local no exige sesión.

## Configuración pública

Crear `.env.local` en `desktop` (ignorado por Git):

```dotenv
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<clave-publica-anon>
```

Se requiere la clave JWT pública **anon** del proyecto. No usar `service_role`,
`sb_secret_*`, el secreto de Google ni una contraseña. Vite valida estas variables
antes de compilar para rechazar claves privilegiadas; la clave pública se incluye
en el cliente por diseño. Actualmente solo se admiten dominios `*.supabase.co`.
Reiniciar Vite después de cambiar variables. No hay credenciales reales en el ejemplo.

## Configuración externa pendiente

En Supabase Authentication → URL Configuration → Redirect URLs, añadir exactamente:

```text
hikibibox://auth/callback
```

No sustituir el Site URL de otros clientes del proyecto ni añadir comodines generales.
En Google Cloud, el OAuth Client de tipo Web que utiliza Supabase debe conservar
como Authorized redirect URI:

```text
https://<project-ref>.supabase.co/auth/v1/callback
```

El esquema `hikibibox://` es el retorno de Supabase a Windows; no es el callback
de Google Cloud. Revisar que Google esté habilitado en Supabase y que la pantalla
de consentimiento permita la cuenta de prueba (si está en Testing, añadirla como
test user). El client secret de Google permanece únicamente en Supabase.
No se han cambiado ajustes remotos, tablas, RPC ni políticas.

## Funcionamiento y límites

- `signInWithOAuth` genera PKCE S256 y no redirige el WebView.
- Rust valida el destino HTTPS de autorización de Supabase y abre el navegador del sistema.
- El plugin deep-link recibe el retorno al arrancar y durante la ejecución. El plugin
  single-instance evita abrir otro reproductor y trae la ventana existente al frente.
- El callback acepta únicamente `hikibibox://auth/callback`, un código y ningún
  fragmento con tokens. Debe existir un acceso pendiente de menos de diez minutos.
  El SDK canjea el código usando el verifier guardado. Los duplicados se descartan.
- Los tokens y verificadores se guardan en `auth-session.dpapi` dentro de app_data_dir,
  cifrados con DPAPI para el usuario de Windows actual. Escrituras en trabajador Rust,
  serializadas y reemplazadas atómicamente. No se guardan en localStorage.
- El SDK restaura y renueva sesiones. En un WebView oculto aplica su política de
  visibilidad y recupera/renueva al volver al primer plano; no hay sondeo propio continuo.
- Cerrar sesión usa scope `local` (esta sesión, no todos los dispositivos), cancela
  accesos pendientes y deja intactos música, favoritos y perfil local. Un error de red
  se informa sin fingir que se revocó la sesión.
- La protección en disco no protege contra código malicioso ejecutándose como el
  mismo usuario ni contra una vulnerabilidad en el propio WebView. Las autorizaciones
  de datos deben seguir comprobándose en Supabase; una sesión local no concede roles.
- El esquema personalizado puede ser reclamado por otra aplicación; PKCE impide
  canjear un código interceptado sin su verifier. Verificar la asociación en Windows.
- Desarrollo: al arrancar Tauri en debug se registra el esquema para ese ejecutable.
  Instalación: lo registra el instalador mediante la configuración del plugin.
  Una ejecución portable release sin registro previo no garantiza el retorno.
- En la vista web de Vite el botón permanece deshabilitado: no hay autenticación web
  alternativa, sesiones de demostración ni fallback de tokens sin cifrar.

## Validación

Desde `desktop`:

```powershell
npm.cmd run test:auth
npm.cmd test
npx.cmd tsc --noEmit
npx.cmd playwright test auth.spec.ts social.spec.ts
cargo test --manifest-path src-tauri/Cargo.toml
npm.cmd run build
npm.cmd run tauri -- dev
```

Rust debe estar disponible en PATH. `build` aquí compila solo el frontend, no genera
un instalador. Las pruebas automáticas usan un transporte de prueba, nunca cuentas
ficticias en producción ni escrituras en el proyecto Supabase real.

Comprobación manual pendiente con Google real:

1. Configurar las dos variables y las URLs anteriores; iniciar Tauri en Windows.
2. Menú de perfil → Configuración de cuenta → Continuar con Google.
3. Confirmar apertura del navegador externo, consentimiento y retorno a la misma ventana.
4. Confirmar identidad real en Cuenta; reproducir música durante todo el flujo.
5. Cerrar la app después de abrir Google y completar el acceso: debe arrancar y recuperar
   el verifier para canjear el código (probar arranque en frío).
6. Reiniciar con sesión guardada; comprobar restauración y renovación al expirar.
7. Probar rechazo en Google, Cancelar acceso, enlace duplicado, sin red y cierre de sesión.
8. Reiniciar tras cerrar sesión: no debe aparecer una cuenta conectada.

No considerar Google OAuth verificado hasta completar estos pasos con el proyecto real.

## Resultado de esta implementación (5 de diciembre de 2026)

- TypeScript estricto: aprobado.
- Unitarias JavaScript/TypeScript: 35/35, incluidas 10 de autenticación.
- Rust: 22/22 con acceso normal al perfil Windows. La repetición dentro del sandbox
  dio 21/22 porque DPAPI no pudo acceder a la protección del usuario; fuera del
  sandbox se repitió y pasó. No se omitió la prueba.
- Playwright seleccionado (`auth.spec.ts` y `social.spec.ts`): las cuatro pruebas
  pasaron, dos inicialmente y dos tras corregir los tests para esperar a que el
  audio empezara realmente a avanzar. No se modificó el reproductor para ello.
- Compilación frontend: aprobada; Vite avisa de chunks mayores de 500 kB.
- Rust mantiene advertencias previas por `chrono` y `rusqlite` sin uso.
- No se ejecutó toda la suite Playwright ni se generó un instalador.
- Google real, retorno nativo en frío/caliente y renovación real: pendientes.
  Solo existe `.env.example` sin valores; falta configurar el proyecto.

Referencias:
- https://v2.tauri.app/plugin/deep-linking/
- https://v2.tauri.app/plugin/single-instance/
- https://supabase.com/docs/guides/auth/sessions/pkce-flow
- https://supabase.com/docs/guides/auth/social-sign-in/auth-google
