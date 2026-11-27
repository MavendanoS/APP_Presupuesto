# Rediseño de la UI: crítica y propuesta

Fecha: 2026-11-27 · Versión analizada: v4.0.0 (rama `dev`)

Maqueta interactiva (privada, del dueño del repo): https://claude.ai/artifact/BpTn2t332ZUWBpEwsbTTtp
Código fuente de la maqueta: [`mockup/`](mockup/) (archivos `.dc.html` del lienzo).

Guías usadas: *design critique*, *frontend design* y la filosofía de ingeniería de diseño de Emil Kowalski.

---

## 1. Crítica de la UI actual

### Impresión general
La app funciona y los datos están bien, pero **la tarea principal ("¿qué me falta pagar?") queda enterrada**.
En celular hay que pasar 4 tarjetas de resumen y un gráfico grande antes de llegar a la lista de cuentas;
en computador la lista queda fuera de la pantalla, debajo del gráfico.

### Usabilidad

| Hallazgo | Severidad | Recomendación |
|---|---|---|
| El menú está detrás de ☰ en celular: cambiar de sección cuesta 2 toques y tapa la pantalla | 🔴 Crítico | Barra de pestañas fija abajo, al alcance del pulgar |
| La lista de cuentas (lo que más se usa) está bajo 4 tarjetas y un gráfico | 🔴 Crítico | Arriba: cuánto falta pagar y la lista; el gráfico pasa a un resumen compacto |
| Dos entradas de menú para historial (Historial / Historial de ingresos) | 🟡 Moderado | Una sola pantalla Historial con selector Pagos / Ingresos |
| "Servicios" con ícono de engranaje: no se entiende que ahí se editan las cuentas fijas; el perfil vive en otro menú | 🟡 Moderado | Sección "Ajustes" con "Mis cuentas fijas" y "Tu cuenta" juntos |
| Marcar un pago abre un campo pequeño en la misma fila con botones de 36 px | 🟡 Moderado | Hoja inferior con monto sugerido ya escrito y un botón grande "Marcar como pagada" |
| El filtro Todos / Pagados / Pendientes pierde sus etiquetas en celular (solo quedan los números) | 🟡 Moderado | Reemplazarlo por dos grupos fijos: "Por pagar" arriba y "Pagadas" abajo |
| Historial pide dos selectores de fecha para elegir rango | 🟢 Menor | Chips: 6 meses · 12 meses · Este año |
| En Historial no se ve el detalle de cada cuenta mes a mes | 🟡 Moderado | Filtro de una o varias cuentas; cada mes muestra monto y fecha de pago de lo filtrado, o "Pendiente" |
| Las cuentas no tienen un orden predecible y no se pueden buscar | 🟢 Menor | Orden alfabético (A-Z) y buscador en la vista de computador |

### Jerarquía visual
- **Lo primero que se ve:** el selector de mes y cuatro montos del mismo tamaño. Ninguno responde la pregunta principal.
- **Recorrido:** resumen → gráfico → progreso → filtro → lista. La acción frecuente (pagar) está al final.
- **Énfasis:** el gráfico de cascada ocupa más espacio que la lista, aunque se consulta mucho menos.

### Consistencia

| Elemento | Problema | Recomendación |
|---|---|---|
| Tarjetas | Cada bloque es una tarjeta con la misma sombra y algunas con borde izquierdo de color | Listas agrupadas en una superficie con separadores finos |
| Botones | Mezcla de botones con borde, sólidos y solo ícono con tamaños distintos (36–44 px) | Un primario sólido, un secundario con borde, siempre ≥ 44 px |
| Colores | Rojo para "Total pagado" (parece error) y verde/azul/naranja sin significado fijo | Verde = pagado, ámbar = pendiente; color propio solo por cuenta |
| Mayúsculas | "Noviembre De 2026" (la "De" en mayúscula) | "Noviembre 2026" |

### Accesibilidad
- **Contraste:** textos grises claros en tarjetas (≈ 3:1) no cumplen 4.5:1 → usar `#4B5A52` sobre blanco.
- **Toques:** botones de editar/borrar de 36 px → mínimo 44 px.
- **Texto:** cuerpo de 14–15 px está bien; los montos deberían usar cifras tabulares para alinearse.

### Lo que ya funciona bien
- Ocultar montos con un toque (privacidad en lugares públicos).
- Monto sugerido por cuenta a partir del promedio: es la base de "pagar con un toque".
- Colores por cuenta: se mantienen y se aprovechan mejor.

---

## 2. Propuesta

### Arquitectura de navegación

| Hoy (6 lugares) | Propuesta (4 pestañas) |
|---|---|
| Mis Pagos | **Mes**: cuánto falta, por pagar, pagadas |
| Ingresos | **Ingresos**: lista del mes + botón "Agregar ingreso" |
| Historial · Historial de ingresos | **Historial**: Pagos / Ingresos, rangos rápidos |
| Servicios · Perfil (menú de usuario) | **Ajustes**: Mis cuentas fijas + Tu cuenta |

- **Celular:** barra de pestañas abajo (76 px, íconos + texto).
- **Computador:** barra lateral fija a la izquierda; en "Mes", lista a la izquierda y resumen a la derecha.

### Sistema visual

| Token | Valor | Uso |
|---|---|---|
| Fondo | `#F2F4F1` | Gris verdoso claro, menos frío que el gris de Bootstrap |
| Tinta | `#16231C` | Texto y botón primario |
| Texto secundario | `#4B5A52` | Cumple 4.5:1 sobre blanco y sobre el fondo |
| Pagado | `#1E7A4B` | Checks, montos de ingreso, "te quedará" |
| Pendiente | `#A3510B` | Barra "por pagar" |
| Cuentas | naranja, ámbar, azul, magenta, morado, verde azulado, oliva | Inspirados en los billetes chilenos; cada cuenta conserva su color |

- **Tipografía:** Onest (una familia), cifras tabulares en todos los montos.
- **Elemento propio:** la **tira de cuentas del mes**: un segmento por cuenta con su color, lleno si está pagada y en contorno si falta. Se lee el avance sin leer números.

### Movimiento (criterio Emil Kowalski)
- Las pestañas **no se animan**: se usan decenas de veces al día.
- Hoja de pago: entra desde abajo en 300 ms con `cubic-bezier(0.32, 0.72, 0, 1)` (curva tipo iOS) y sale igual.
- Botones: `scale(0.97)` al presionar, 160 ms.
- Con "reducir movimiento" activado, solo se mantienen los fundidos.

| Antes | Después | Por qué |
|---|---|---|
| Menú ☰ con despliegue | Barra de pestañas sin animación | Navegación muy frecuente: animarla la hace sentir lenta |
| Edición en la fila con botones de 36 px | Hoja inferior 300 ms `ease-drawer` con monto sugerido | Toque más grande y foco en una sola acción |
| Sin respuesta al presionar | `transform: scale(0.97)` en `:active` | La interfaz confirma que escuchó el toque |
| Hover en todos los elementos | Hover solo con `@media (hover: hover) and (pointer: fine)` | En celular el hover se activa al tocar y confunde |

---

## 3. Plan de implementación (si se aprueba)

1. Tokens de color/tipografía y fuente Onest en `styles.scss`.
2. Componente `tab-bar` (celular) y `side-nav` (computador) reemplazando el `navbar`.
3. Pantalla **Mes**: tira de cuentas, grupos Por pagar / Pagadas, hoja de pago.
4. **Historial** unificado con selector Pagos / Ingresos, chips de rango y filtro de una o varias cuentas con detalle por mes (reemplaza `/history` y `/history/incomes`).
5. Listas de cuentas en orden alfabético y buscador en la vista de computador.
6. **Ajustes**: mueve "Servicios" y "Perfil"; rutas antiguas redirigen a las nuevas.
7. Textos es/en para todo lo nuevo; pruebas en 375 px y 1366 px.

Solo cambia el frontend: el backend y la base de datos no se tocan.
