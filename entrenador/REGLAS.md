# Reglas del entrenador (FitLog)

Archivo de referencia para la revisión semanal automática. La app lee `programa.json` (raíz del repo) y sube cada entreno a `entrenos/AAAA-MM-DD_<id>.json`.

## Semana tipo (desde el 14 dic 2026)
4 días: lunes, martes, jueves y viernes. La pierna va siempre el martes; lunes, jueves y viernes alternan pecho y espalda, así que cada semana se invierte el orden:

| Semana | Lunes (`dia: 0`) | Martes (`dia: 1`) | Jueves (`dia: 3`) | Viernes (`dia: 4`) |
|---|---|---|---|---|
| A (14 dic, 28 dic, 11 ene…) | Pecho `martes` | Pierna `jueves` | Espalda `viernes` | Pecho `martes-2` |
| B (21 dic, 4 ene, 18 ene…) | Espalda `viernes` | Pierna `jueves` | Pecho `martes` | Espalda `viernes-2` |

- Las semanas alternan A/B empezando por A el lunes 14 dic 2026 (semanas pares desde esa fecha = A).
- Los `id` de sesión se conservan por tipo, no por día: `martes` = pecho, `jueves` = pierna, `viernes` = espalda. La segunda sesión del mismo tipo en la semana usa `martes-2` o `viernes-2` (la app no admite dos sesiones con el mismo `id`).
- Las dos sesiones del mismo tipo en una semana llevan los mismos ejercicios, pesos y notas.
- Espalda y bíceps: sin press inclinado ni laterales, que ya van en pecho.
- Si una semana se cambian los días (lo indica la nota), la siguiente vuelve al patrón A/B que le toque por fecha salvo que se diga otra cosa.
- `dia`: 0 = lunes … 6 = domingo.
- Running parado desde el 15 dic 2026: sin carreras previstas (Santa Pola cancelada). Si vuelve a haber carrera, en su semana la sesión de pierna ligera es la del martes.
- Los `id` `martes`, `jueves` y `viernes` se mantienen; `martes-2` y `viernes-2` solo se añaden como segunda sesión de su tipo.
- Al progresar con dos sesiones del mismo tipo en la semana: sube solo si cumple el tope del rango con el RIR pedido en la última sesión de ese tipo y no falló el mínimo en la otra. Las semanas con una sola sesión de un tipo cuentan igual que antes.
- Sesiones de unos 60-75 min. Con pecho o espalda dos veces por semana, no añadir series: si una sesión pasa de 80 min, recortar antes que sumar.

## Descansos
- Espalda: remo en T (`remo-t`) en lugar del remo abierto. Si el remo en T está ocupado, lo sustituye por remo con pecho apoyado (`remo-pecho-apoyado`): trátalos como el mismo hueco al progresar.
- Curls: 120 s de descanso.
- Pecho: press 180 s, contractor y tríceps 120 s, laterales 90 s. Si entre series se pierden más de 2 reps, alargar el descanso antes de bajar peso.

## Cómo progresar
- Doble progresión. Cuando en un ejercicio se completa el tope del rango en todas las series con el RIR pedido, la semana siguiente se sube el peso:
  - Máquinas y poleas: el siguiente escalón disponible (normalmente +2,5 a +5 kg).
  - Barra (sentadilla, rumano): +2,5 kg.
  - Mancuernas: +1 a +2,5 kg (12,5 → 14 o 15).
- Si no se llega al mínimo del rango en 2 semanas seguidas, bajar un 5-10 %.
- Si entre series se pierden más de 2 repeticiones, el problema es la primera serie demasiado al fallo o poco descanso: mantener el peso y recordarlo en la nota del ejercicio.
- RIR objetivo: series principales RIR 1, el resto RIR 1-2. Nada al fallo (RIR 0) salvo la última serie de aislamientos.
- Descarga cada 5-6 semanas de carga, o antes si el rendimiento cae 2 semanas seguidas: mismos ejercicios, 2 series en lugar de 3 y un 85-90 % del peso.
- Sesiones de unos 60-75 minutos. No añadir volumen si la sesión ya pasa de 80 minutos.

## Formato de `programa.json`
```json
{
  "actualizado": "AAAA-MM-DDTHH:MM",
  "semana": "Semana del 30 nov",
  "inicio": "AAAA-MM-DD (lunes de la semana)",
  "nota": "Mensaje corto para la semana",
  "sesiones": [
    { "id": "martes", "dia": 0, "nombre": "Pecho, hombro y tríceps",
      "ejercicios": [
        { "id": "press-pecho-maquina", "descanso": 180, "nota": "opcional",
          "series": [ { "kg": 90, "reps": [8, 10], "rir": "1" } ] }
      ] }
  ]
}
```
- `actualizado` debe cambiar siempre: la app solo carga el programa si ese valor es distinto.
- Los `id` de ejercicio tienen que existir en `fuente/src/exercises.js` o ser personalizados del usuario (por ejemplo `c_mwpcc4zcgr1aki` = Remo abierto).
- Copiar el mismo archivo a `fuente/programa.json`.
