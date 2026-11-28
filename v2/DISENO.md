# Línea gráfica de Qori

Aprobada por Andrea pieza por pieza (nov 2026). Todo lo nuevo se hace igual. Los colores
viven en `src/theme.js` (`C.*`); no se escriben hex sueltos si ya existe el token.

## Paleta

| Uso | Color | Token |
|---|---|---|
| Fondo de todas las pantallas (también `body` y `theme-color`) | `#B9A8F5` lavanda | `C.lavender` |
| Tipografía, barra de menú, tarjetas oscuras | `#2B0A0F` marrón | `C.chocolate` / `C.black` |
| Acción principal, pestaña activa, "+" | `#D4DE2E` lima | `C.lime` |
| Campos, pastilla de mes, tarjetas claras | `#FBF3E8` crema | `C.beige` |
| Acento | `#9DBBE3` celeste | — |
| Texto secundario | `#5E4A50` | `C.muted` |
| Tarjetas de contenido sobre lavanda | `rgba(255,255,255,0.32)` | — |

## Reglas

- **Sin degradados.** Colores planos. (Única excepción: el track del slider de Gastos Fijos.)
- **La tipografía es marrón, nunca gris.** El secundario es `C.muted`, que contrasta sobre lavanda.
- **Botón principal:** fondo lima, letra marrón. Sobre lima nunca letra blanca.
- **Íconos:** rellenos solo en la barra de abajo y la campana. El resto, lineales. El ojo de la contraseña es lineal abierto y cerrado.
- **Tags de medio de pago** (`PmChip dark`): lima al 60 %, letra marrón.
- **Botón de borrar:** fondo marrón al 10 %, ícono blanco.
- **Detalle de una lista** (categoría, tarjeta, búsqueda): se abre en OTRA pantalla, a pantalla completa. No se despliega ahí mismo.
- **`position: fixed` siempre con `createPortal`:** la pantalla vive dentro de un contenedor con `transform`.
- **Un monto largo se achica hasta caber** (`tamanoQueCabe` en `src/lib/format.js`) y las columnas de una cuadrícula usan `minmax(0, 1fr)`. Nada se sale del cuadro.
- **Fuentes:** Syne para títulos y números (en cursiva y negrita los títulos de pantalla), ClashGrotesk para el resto.
- **Dólares:** nunca se suman a los soles; van en su propia línea.

## Componentes (reutilizar, no crear parecidos)

- `Segmentado` — pastilla translúcida con la opción activa en marrón + lima. Hoy/Este mes, Resumen/Análisis/Presupuesto, Iniciar sesión/Registrarme.
- `MesSelector` — pastilla crema con flechas ‹ › y una hoja con los meses y el Histórico. Distinta a propósito de `Segmentado`.
- Carrusel de tarjetas del Inicio (`ESTILOS_TARJETA` en `Home.js`) — tarjeta con forma de tarjeta, color plano por tarjeta, últimos 4 dígitos, "Vence", "Detalles ›".
- `Analisis` — barras ingresos vs gastos con burbuja al tocar, dona de categorías, aviso, lista con detalle en otra pantalla.
- `Busqueda` — búsqueda en todo el historial.
- Avisos del Inicio — lima (renovación anual), naranja/roja (mínimo por vencer).

## Nombres

La pestaña se llama **Balance** (antes "Mi Mes"), con **Resumen | Análisis | Presupuesto**.
Frase del login: "Controla tus gastos, crece tu futuro."

## Cómo se trabaja un diseño nuevo

1. Maqueta HTML interactiva (`*-preview.html` en la raíz del repo, sin commitear).
2. Andrea la ajusta.
3. Con su "pásalo a prod" se implementa, se prueba en el demo y se sube.
