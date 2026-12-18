# Galería de HiKibi Box PC

Abre Ajustes → Temas → Explorar en GitHub. Selecciona una interfaz para instalarla y aplicarla. Puedes volver a la opción Original en cualquier momento.

## Publicar un diseño

1. Ajusta la distribución de escritorio, la separación y las portadas. Crea tu diseño, guárdalo y pulsa Exportar diseño.
2. Abre [themes.json](./themes.json) y añade el objeto exportado al final de la lista, con un nombre único. Propón el cambio mediante una solicitud de incorporación hacia la rama pc18.
3. Una vez revisado e incorporado, el diseño aparecerá al actualizar la galería. También se puede compartir el JSON directamente en Discord e importarlo desde Temas.

Se aceptan datos JSON, sin scripts, CSS externo ni archivos ejecutables. Elige una de las distribuciones base (Clásica) o radio (Cabina) en el campo room. El catálogo admite 60 diseños y 128 KB.

## Integración opcional con Discord

Para recibir avisos de actualizaciones del catálogo, el propietario puede configurar el secreto de Actions HIKIBI_GALLERY_WEBHOOK con el webhook del canal elegido. Nunca añadas la URL al código, a un diseño ni a una solicitud de incorporación. El flujo solo anuncia cambios aceptados en la rama de la galería.

[Entrar a la comunidad](https://discord.gg/4eFGkYukW4)

Para habilitar el inicio de sesión en una compilación, el responsable de HiKibi Box debe registrar un cliente público en el [portal de Discord](https://discord.com/developers/applications), añadir la redirección OAuth2 `http://127.0.0.1:43827/discord` y guardar su Application ID como variable de Actions `HIKIBI_DISCORD_CLIENT_ID`. Vuelve a compilar. Nunca incluyas secretos en el ejecutable. El usuario podrá iniciar sesión desde Conexiones y activar la presencia con Discord de escritorio abierto.
