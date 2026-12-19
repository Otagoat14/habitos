# MEMORY.md — Habit-Tracker
Memoria del proyecto entre sesiones. Máximo ~50 líneas: resume o elimina lo que ya no
aporte.

## Estado actual
- PWA instalable publicada en https://otagoat14.github.io/habitos/ (repo Otagoat14/habitos, rama main).
- Datos en localStorage del celular (clave `habitos.v1`). Copia de seguridad JSON: botón
  con ícono de caja arriba a la derecha en Hoy (`#bkBtn`) que abre la ventana `#bk` con
  "Guardar copia" y "Cargar copia". Ya no está en Progreso (al usuario le parecía feo).
- Existe también una copia como artifact de claude.ai (guarda en la cuenta); no se
  mantiene sincronizada salvo que el usuario lo pida.
- Pantalla Hoy: número grande (Hoy/Ayer/día + hábitos hechos), fila de 3 estadísticas
  (cumplimiento 30 días, racha de días completos, mejor), semana en cuadritos y
  tarjetas de hábito simples (botón, nombre, ⋯).
- Pantalla Progreso: título "Tu progreso" + subtítulo con el filtro activo; a la derecha
  botón de embudo (`#fBtn`) que despliega el menú `#fMenu` (Todos / cada hábito; se
  pinta lima si hay un hábito elegido). Debajo "DÍAS COMPLETADOS" grande a la izquierda
  y el número más grande a la derecha (en las 17 semanas del mapa). Luego UN solo mapa
  de calor: Todos = tono de lima según % del día; hábito = su color. Sin racha ni mejor
  racha en Progreso (el usuario las quitó). Filtro en variable `progF`.
- El menú del embudo tiene dos grupos: Hábito y Período (`PERIODS`: 1 mes=5 sem,
  3 meses=13 POR DEFECTO, 4 meses=17, 6 meses=26, 1 año=52; variable `progW`). Ambos
  se recuerdan en localStorage `habitos.vista`.
- El mapa es UN calendario continuo para todos los períodos: cada FILA es una semana
  (la actual arriba), columnas L–D, número del día en cada cuadro, mes a la izquierda
  en la fila donde cambia (según el jueves). Más período = más filas hacia abajo, mismo
  tamaño de cuadro. El usuario rechazó: cuadros que se achican, bloques separados con
  etiquetas entre ellos, y mapas de semanas en columnas (no se entendían los meses).
- Debajo del mapa: gráfico de línea "Cumplimiento por semana" (función `trend`), estilo
  de `inspiracion/Screenshot...png`: promedio grande, insignia ↑/↓ pts vs semana pasada,
  eje Y 0–100 % a la derecha, meses abajo. Respeta filtro y período. Lo pendiente de
  hoy no cuenta como fallo; semanas sin hábitos quedan sin línea.
- Sonidos (Web Audio, sin archivos): tic al marcar, melodía al completar el día, tono
  suave al desmarcar. Botón de bocina en Hoy (`#sndBtn`), se recuerda en `habitos.sonido`.
- Notificaciones: campana en Hoy (`#ntBtn`, oculta mientras `AVISOS`/`VAPID` estén vacíos
  en index.html) → ventana `#nt` con 3 avisos: diario 20:00 (si falta algo), racha en
  peligro 22:00 (racha ≥3 y falta algo), resumen domingo 21:00. Servidor en `avisos/`
  (Cloudflare Worker + KV, cron cada 15 min, Web Push propio verificado con RFC 8291).
  La app solo le manda números (faltan, total, racha, % semana), nunca nombres.
  PENDIENTE: el usuario debe crear cuenta Cloudflare y hacer `npx wrangler login`; luego
  crear KV, VAPID (privada como secreto), deploy y llenar AVISOS/VAPID.

## Diseño (decidido por el usuario)
- Fondo negro #000, acento verde lima #C6FF34, letras blancas.
- Estilo de referencia: `inspiracion/` (números grandes Bebas Neue, etiquetas en
  JetBrains Mono en mayúsculas, cuadritos tipo historial).
- Progreso de un día se muestra con la tonalidad del lima (más intenso = más cumplido),
  no con barritas. Ninguno cumplido = vacío. Función `lvl(a,b)` compartida por la semana
  de Hoy y el mapa general: ≤34% tenue, ≤50% medio, >50% fuerte, 100% lima sólido.
- Tarjetas de hábito sin info extra (ni racha ni historial); sin leyenda en Hoy.
- Se probó una racha con fueguito lima junto al número grande de Hoy y al usuario NO le
  gustó: se quitó (revert). No volver a proponer la flama.
- El botón para marcar un hábito es un CÍRCULO (no cuadro): al usuario le gusta así.
  Al rediseñar, no cambiar formas de elementos que no pidió cambiar.
- Probó letras lima sobre negro (invertido) y prefirió letras blancas.
- Ícono: fondo lima con check negro.

## Aprendizajes y errores a evitar
- Chrome en Android actualiza el ícono instalado ~1 vez al día y puede pedir confirmación;
  si es acceso directo (no "Instalar app") nunca se actualiza: reinstalar.
- Al probar en local, el service worker puede servir una versión vieja: desregistrarlo
  y borrar cachés antes de revisar.

## Próximos pasos
- Posible: "congelar racha" como en la referencia (el usuario no lo ha pedido).
