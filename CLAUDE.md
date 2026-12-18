# Proyecto: GYM Go (antes «App GYM»)

App personal de Sergio para llevar el registro del gimnasio: ejercicios, rutinas, series, cargas y progreso.

## Marca (2026-12-18)
- Nombre: **GYM Go**. El repositorio se renombró a `gym-go` (la URL cambió de `/app-gym/` a `/gym-go/`).
  La carpeta y la clave de datos (`appgym.v1`) conservan el nombre antiguo a propósito: cambiar la clave borraría los datos.
  Los datos sobreviven al cambio de URL porque `localStorage` depende del dominio (`sergal900.github.io`), no de la ruta.
- Modo oscuro con **blanco y naranja**: fondo `#0d0d0d`, texto `#ffffff`, naranja `#ff7a1a` (variables en `styles.css`).
  Sobre el naranja, el texto va casi negro (`--acc-ink`), porque el blanco no tiene contraste suficiente.
- Logo: círculo naranja, mancuerna blanca y líneas de velocidad («Go»). Se genera con `node tools/make-icons.js .`

## Idioma
- Responder y escribir siempre en castellano (también los textos de la app).

## Skill que usar
- `diseno-app-movil` (en `~/.claude/skills/`): diseño, pruebas a tamaño de móvil y publicación de la app. Usarla siempre al cambiar la app.

## Decisiones tomadas (2026-12-18)
- **PWA** (app web instalable en el móvil), **solo para Sergio**, unidades en **kg**.
- Sin servidor ni cuentas: los datos se guardan en el `localStorage` del móvil (clave `appgym.v1`).
  Copia de seguridad con exportar/importar JSON en Ajustes.
- HTML + CSS + JavaScript sin frameworks ni compilación: se edita y se sube tal cual.

## Publicación
- App en línea: https://sergal900.github.io/gym-go/ (GitHub Pages, rama `main`, carpeta raíz).
- Repositorio público: https://github.com/sergal900/gym-go (solo código; los datos de entrenos no se suben nunca).
- GitHub CLI portable en `%LOCALAPPDATA%\gh-cli\bin\gh.exe` (no está en el PATH), sesión de la cuenta `sergal900`.
- Para publicar un cambio: subir `CACHE` en `sw.js`, `git commit` y `git push`; GitHub Pages tarda ~1 min.

## Archivos
```
App GYM/
├── index.html      ← estructura y barra inferior
├── styles.css      ← estilos (tema oscuro, pensado para móvil)
├── app.js          ← toda la lógica (datos, vistas, acciones, temporizador, gráfica)
├── sw.js           ← service worker (funciona sin conexión)
├── manifest.json   ← datos para instalar la app
├── icon-192.png / icon-512.png
└── tools/
    ├── make-icons.js  ← regenera los iconos (node tools/make-icons.js)
    └── serve.js       ← servidor local de pruebas (node tools/serve.js → http://localhost:8080)
```

## Funciones de la v1
- Entrenar: libre o desde una rutina; series con kg/reps, «Última vez» y valores previos como sugerencia;
  ✓ marca la serie y arranca el descanso (vibración + pitido); pantalla siempre encendida; resumen y récords al terminar.
- Historial: lista y detalle de entrenamientos, borrar, guardar como rutina.
- Rutinas: crear, ordenar, series × reps objetivo.
- Ejercicios: lista por grupo muscular, crear/editar, detalle con récords (peso máx., 1RM estimado por Epley,
  mejor volumen) y gráfica de progreso.
- Ajustes: segundos de descanso, copia de seguridad, borrar datos.

## Reglas al modificar
- **Cada vez que se cambie un archivo de la app, subir el número de `CACHE` en `sw.js`** (p. ej. `appgym-v2`);
  si no, el móvil seguirá mostrando la versión vieja.
- No romper el formato de datos guardados: si cambia, añadir la conversión en `normalize()` de `app.js`.
- Probar antes de entregar: sin errores en consola y revisando capturas a tamaño de móvil.
