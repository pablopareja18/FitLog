# Reglas del entrenador (FitLog)

Archivo de referencia para la revisión semanal automática. La app lee `programa.json` (raíz del repo) y sube cada entreno de fuerza a `entrenos/AAAA-MM-DD_<id>.json` la báscula deja el peso en `pesos/AAAA-MM-DD_71,4.json` (fecha y kg en el nombre del archivo), y cada salida de montaña a `actividades/AAAA-MM-DD_<id>.json` (tipo trail o ruta, km, desnivel +/−, duración, RPE 1-10 y notas; sin GPS).

## Semana tipo (desde el 4 ene 2027)
3 días, todas las semanas igual. Se acaban los microciclos A/B de 4 días y el segundo día de pecho: no volver a programar 4 días ni sesiones `martes-2` / `viernes-2`.

| Lunes (`dia: 0`) | Jueves (`dia: 3`) | Viernes (`dia: 4`) |
|---|---|---|
| Pecho, hombro y tríceps `martes` | Pierna `jueves` | Espalda y bíceps `viernes` |

- Los `id` de sesión se conservan por tipo, no por día: `martes` = pecho, `jueves` = pierna, `viernes` = espalda.
- `dia`: 0 = lunes … 6 = domingo.
- Espalda y bíceps: sin press inclinado ni laterales, que ya van en pecho.
- Sesiones de unos 60-75 min; si una pasa de 80 min, recortar antes que sumar.
- Si una semana se cambian los días (lo indica la nota o el calendario de abajo), la siguiente vuelve a este reparto salvo que se diga otra cosa.

## Calendario de semanas especiales
- Semana del 21 dic 2026: lunes espalda (hecho), martes pierna, miércoles pecho, sábado torso opcional (2 series por ejercicio).
- Semana del 28 dic 2026 (vuelve de viaje el 29): miércoles 30 espalda (`viernes`, `dia: 2`), jueves 31 pecho (`martes`, `dia: 3`), viernes 1 descanso, sábado 2 pierna (`jueves`, `dia: 5`) **moderada**: RIR 3 en todo y 2 series en los ejercicios de cuádriceps, porque el domingo 3 hace ruta andando.
- Desde el lunes 4 ene 2027: reparto normal de arriba.

## Energía
- Cada entreno y salida llega con `kcal` y `kcalEstimadas` (true si es estimación de la app; false si viene del reloj). Úsalo solo como contexto; no cambia la programación de fuerza.

## Montaña (prioridad del año)
- No corre por asfalto ni prepara carreras. Hace montaña: los martes trail de unos 11 km y 300 m+, y el sábado o el domingo una ruta larga. Objetivo: un tresmil en julio de 2027.
- La pierna del jueves no puede dejarle destrozado para la ruta del fin de semana: **nunca al fallo** (RIR 2 mínimo en básicos, RIR 2-3 en todo) y volumen moderado: máximo unas 12-14 series de pierna por sesión. Si una semana la pierna sale con mucha agujeta o él lo anota, bajar series antes que peso.
- Gemelo y sóleo para las bajadas: un ejercicio por sesión de pierna, 3 series de 10-12 con bajada lenta de 3-4 s. Alternar cada semana elevación de talones de pie (`talones-pie`, gemelo) y sentado (`talones-sentado`, sóleo). Si el peso es 0 en el programa, él elige uno a RIR 2-3: tomar como referencia el que registre.
- La doble progresión en pierna se aplica igual, pero sin bajar el RIR: se sube peso cuando completa las reps con el RIR pedido.
- Lee `actividades/` de la semana: si una salida fue muy dura (RPE 8+, mucho desnivel) o hay notas de piernas cargadas, no subas peso en pierna esa semana. Si la pierna cae en las 24 h previas a una ruta larga, déjala más ligera.
- En `programa.json` pon siempre la montaña de la semana en `actividades` para que la app la muestre en el calendario: martes trail y la ruta larga el día del fin de semana que no tenga gimnasio.

## Descansos
- Espalda: remo tumbado (`c_mxwx2mun2czlet`, personalizado) en lugar del remo en máquina desde el 21 dic. Remo en T (`remo-t`) en lugar del remo abierto. Si el remo en T está ocupado, lo sustituye por remo con pecho apoyado (`remo-pecho-apoyado`): trátalos como el mismo hueco al progresar.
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
  "nota": "Mensaje corto para la semana (máximo 2 frases, sin historial de días pasados)",
  "actividades": [ { "dia": 1, "tipo": "trail", "nombre": "Trail ~11 km, 300 m+", "nota": "opcional" } ],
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
