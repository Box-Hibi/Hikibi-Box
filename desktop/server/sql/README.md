# Cancelar una solicitud enviada

Estado: instalaci?n comunicada por el propietario (Success). La comprobaci?n remota an?nima devuelve HTTP 401 / 42501, permission denied for function cancel_friend_request: la RPC existe y rechaza el acceso an?nimo. Pendiente verificar ejecuci?n autenticada y operaci?n entre dos cuentas reales. No volver a ejecutar CREATE FUNCTION sin revisar la instalaci?n existente.

## Instalación

En el SQL Editor del proyecto correcto, ejecutar el contenido completo de
`cancel_friend_request.sql` con el rol propietario habitual del editor.
No pegar claves en el SQL ni en el cliente. El script es transaccional y usa
CREATE FUNCTION: si ya existe una función con esa firma, falla sin reemplazarla.
En ese caso, revisar su definición antes de realizar otro cambio.

Después, esta consulta de solo lectura permite comprobar definición y permisos:

```sql
select pg_get_functiondef('public.cancel_friend_request(uuid)'::regprocedure),
       has_function_privilege('anon', 'public.cancel_friend_request(uuid)', 'EXECUTE') as anon_can_execute,
       has_function_privilege('authenticated', 'public.cancel_friend_request(uuid)', 'EXECUTE') as authenticated_can_execute;
```

Se espera `anon_can_execute = false` y `authenticated_can_execute = true`.
Esto verifica instalación y permisos, no sustituye una prueba funcional.

## Protección

- Usa `auth.uid()`; no acepta un ID de remitente proporcionado por el cliente.
- Solo borra la fila con el ID solicitado, remitente autenticado y estado `pending`.
- Rechaza acceso sin sesión, solicitudes recibidas, ajenas, inexistentes o resueltas.
- `SECURITY DEFINER` con `search_path` vacío y nombres de esquema explícitos.
- EXECUTE solo para authenticated (revocado a PUBLIC y anon).
- No modifica RLS, permisos sobre tablas, autenticación, claves ni amistades.
- El DELETE es atómico. Compite mediante el bloqueo de la fila con la función
  existente de aceptar/rechazar: no puede eliminar una solicitud ya aceptada.
- No introduce el estado `cancelled`, que no admite el CHECK actual de la tabla.
- No elimina notificaciones antiguas; esa integración sigue pendiente.

La aplicación envía `p_request_id`, espera confirmación y vuelve a consultar las
listas. Si falta la función o falla la operación, muestra el error sin fingir éxito.
Las pruebas automatizadas usan un transporte simulado; no prueban la ejecución SQL
ni los permisos reales. Siguen pendientes instalación y pruebas de servidor de:
propietario, receptor, tercero, sin sesión, solicitud resuelta y carrera con aceptación.
No se ha generado instalador.
