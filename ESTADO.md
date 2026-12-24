# ESTADO.md — MotorKombat

- **Repositorio:** https://github.com/FerKnight/MotorKombat
- **Ruta local:** `C:\Users\HOME\Desktop\FER\MotorKombat`
- **Stack:** HTML5 + JavaScript modular + Three.js (estética PS2 low-poly oscura, sin sombras dinámicas pesadas, listo para web y futuro empaquetado a `.exe`, Android e iOS).
- **Workflow:** Gemini (cerebro principal / integrador) · ChatGPT Free (arquitecto y QA) · Claude Free (programador).

## Hitos
- **Hito 0 (Contrato base):** Aprobado (`src/config/game-config.json`, v0.1.0, óvalo 60×35, 3 vueltas, 2 karts, controles duales, pickups rayo verde/estrella dorada).
- **Hito 1 (Base y kart):** Lógica probada en Node; pendiente de confirmar validación visual completa si no quedó cerrada.
- **Hito 2 (Límites, checkpoints, trampas y respawn):** Implementado y funcional en juego (8/8 pruebas en Node). Archivos nuevos: `src/track_geometry.js`, `src/race.js`, `test/hito2.test.mjs`, `package.json`. Modificados: `src/track.js`, `src/kart_controller.js`, `src/main.js`.
- **Hito 3 (IA `ai_01` y clasificación):** En curso / handoff listo para Claude (`src/ai.js`, `src/race.js`, `src/main.js`, pruebas Hito 3).

## Pendientes / Deuda técnica
- Cerrar validación de histéresis (0.25), barrera visual del muro y radio provisional de trampas (2.5 + radio del kart).
- Controles táctiles móviles, pickups/especiales y empaquetado (`.exe`/Android/iOS) quedan para fases posteriores.

## Último handoff / nota
- Siguiente acción: ejecutar el Handoff del Hito 3 en Claude Free y traer su `REPORTE PARA CHATGPT` + resultado de pruebas.