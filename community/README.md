# Galería de HiKibi Box PC

Abre Ajustes → Apariencia → Explorar en GitHub. Selecciona una interfaz para instalarla y aplicarla. Puedes volver a la opción Original en cualquier momento.

## Publicar un diseño

1. Ajusta la distribución de escritorio, la separación y las portadas. Crea tu diseño, guárdalo y pulsa Exportar diseño.
2. Abre [themes.json](./themes.json) y añade el objeto exportado al final de la lista, con un nombre único. Propón el cambio mediante una solicitud de incorporación hacia la rama pc17-studio.
3. Una vez revisado e incorporado, el diseño aparecerá al actualizar la galería. También se puede compartir el JSON directamente en Discord e importarlo desde Apariencia.

Se aceptan datos JSON, sin scripts, CSS externo ni archivos ejecutables. Elige una de las distribuciones base, radio, wall o list en el campo room. El catálogo admite 60 diseños y 128 KB.

## Integración opcional con Discord

Para recibir avisos de actualizaciones del catálogo, el propietario puede configurar el secreto de Actions HIKIBI_GALLERY_WEBHOOK con el webhook del canal elegido. Nunca añadas la URL al código, a un diseño ni a una solicitud de incorporación. El flujo solo anuncia cambios aceptados en la rama de la galería.

En el reproductor, Rich Presence se configura por separado en Ajustes → Conexiones mediante el ID público de la aplicación de Discord. Se necesita el cliente de escritorio abierto. Al pausar, la actividad se retira.
