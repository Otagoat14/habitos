# CLAUDE.md — Habit-Tracker

## Al empezar una sesión
- Lee `MEMORY.md`: es la memoria del proyecto (estado, decisiones, próximos pasos).
  Úsalo en lugar de releer conversaciones anteriores.
- Al terminar un cambio, actualiza `MEMORY.md` (máx. ~50 líneas; resume o borra lo viejo).

## Commits
- Un commit por cada funcionalidad o cambio, no varios cambios juntos en uno.
- Mensajes de commit en español, cortos y descriptivos.
- Subir (`git push`) a `main` solo cuando el usuario lo pida: `main` es lo que se
  publica en GitHub Pages y llega a su celular.

## Proyecto
- App de hábitos en un solo archivo: `index.html` (HTML + CSS + JS, sin dependencias).
- `manifest.json`, `sw.js` e `icons/` la hacen instalable (PWA).
- Si cambias íconos o `manifest.json`, sube `VERSION` en `sw.js`.
- Interfaz en español, pensada para celular.
- La carpeta `inspiracion/` tiene imágenes de referencia del usuario: no se sube al repo.
