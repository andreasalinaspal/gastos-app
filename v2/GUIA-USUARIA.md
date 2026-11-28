# Qori: que tus gastos entren solos

Guía para quien usa Qori por primera vez. No necesitas saber programar, pero sí unos
20 minutos y una computadora (para Gmail). Todo esto es **opcional**: Qori funciona
igual anotando a mano.

## Cómo funciona

Tu banco te manda un correo cada vez que gastas. Un pequeño programa **tuyo**, que
corre dentro de tu cuenta de Google, lee solo esos correos y se los manda a Qori. Qori
los deja en la **bandeja de pendientes** de tu Inicio. **Tú confirmas cada uno** y
recién ahí es un gasto.

- Nadie más ve tu correo. El programa corre en tu cuenta, lo apagas cuando quieras.
- Solo lee los correos que tu filtro marque con la etiqueta `Qori`. Los demás ni los mira.
- Si Qori no entiende un correo, **no lo registra**. Prefiere que falte un gasto a inventar uno.

## Bancos que Qori sabe leer

Interbank, BBVA, BCP, Yape (solo pagos de servicios) y Banco Ripley. Si tu banco es
otro, sus correos se ignoran y esos gastos se anotan a mano.

---

## Paso 1: Crea tu cuenta y tu token

1. Abre Qori y toca **Registrarme**.
2. Ve a **Config → Registro automático**.
3. Escribe un nombre (por ejemplo "Gmail") y toca **Crear**.
4. **Copia el token ahora y guárdalo.** No se vuelve a mostrar. Si lo pierdes, creas otro
   y revocas el viejo.

El token es como una contraseña: solo sirve para que tus avisos lleguen a tu cuenta.
No lo compartas.

## Paso 2: El filtro de Gmail

En Gmail (desde la computadora), pega esto en el buscador de arriba. Deja solo los
bancos que uses:

```
from:(netinterbank.com.pe OR bbva.com.pe OR notificacionesbcp.com.pe OR viabcp.com OR yape.pe OR bancoripley.com.pe)
```

Toca **Buscar** → el ícono de opciones del buscador → **Crear filtro**.
Marca **Aplicar la etiqueta** → **Nueva etiqueta** → escribe `Qori` → **Crear**.

> ⚠️ **No marques** "Aplicar también a las conversaciones que cumplan…". Si lo haces,
> entran de golpe todos tus consumos viejos (a una usuaria le entraron más de 3,000).
> Solo queremos los correos de ahora en adelante.

## Paso 3: El programa de Gmail

1. Entra a [script.google.com](https://script.google.com) → **Nuevo proyecto**.
2. Ponle de nombre **Qori**.
3. Borra todo lo que venga escrito y pega el contenido del archivo `gmail-qori.gs`
   (te lo pasa quien te invitó a Qori).
4. Busca la función `guardarToken()` y reemplaza `PEGA_AQUI_TU_TOKEN` por tu token.
5. Arriba, en el selector de funciones, elige **guardarToken** → **Ejecutar**.
6. Google te pedirá permisos: **Revisar permisos** → tu cuenta → "Google no verificó
   esta aplicación" → **Configuración avanzada** → **Ir a Qori (no seguro)** → **Permitir**.
   Ese aviso es normal: le das permiso a tu propio programa.
7. **Borra el token del código** y guarda. Ya quedó guardado aparte.

## Paso 4: Prueba antes de soltarlo

Elige la función **probar** → **Ejecutar**. Abajo ves qué respondió Qori:

| Respuesta | Qué significa |
|---|---|
| `201 … "registrado":true` | Entró a tu bandeja. Ábrela en Qori y confírmalo. |
| `200 … "registrado":false` con un motivo | Qori lo entendió y lo dejó fuera a propósito (pago de tarjeta, ingreso). Está bien. |
| `200 … "asunto no reconocido"` | No supo qué era. Avisa a quien te invitó. |
| `401` | El token no coincide. Repite el paso 3. |

Si salió `201`, elige **activarTemporizador** → **Ejecutar**. Desde ahí revisa tus
correos cada 5 minutos solo.

---

## Apple Pay (opcional, solo iPhone)

Avisa la compra al instante, sin esperar el correo del banco. Si el banco también
manda correo, Qori se queda con el primero y descarta el repetido.

1. App **Atajos** → pestaña **Automatización** → **+** → **Crear automatización personal**.
2. Elige el disparador **Wallet** ("cuando se use sin contacto"). En algunos países se llama **Transacción**.
3. Acción **Obtener contenido de URL**, con la dirección de Qori terminada en `/api/ingest`.
4. Método **POST**. Encabezados: `Authorization` = `Bearer ` + tu token (con un espacio), y
   `Content-Type` = `application/json`.
5. Cuerpo **JSON** con `amount` (variable mágica **Monto**), `merchant` (**Comerciante**) y
   `cardHint` (**Tarjeta**).
6. Agrega al final **Mostrar notificación** con el *Contenido de la URL*: así cada compra te dice qué respondió Qori.
7. Desactiva **Preguntar antes de ejecutar**.

Para probar sin gastar, toca ▶ en el atajo: si responde `{"error":"Falta el monto"}`,
el token y la conexión están bien.

---

## Lo que conviene saber

- **Los yapeos normales no mandan correo.** Se anotan a mano siempre.
- **El estado de cuenta de Ripley** viene en un PDF cifrado que Qori no puede leer: los pagos mínimos de esa tarjeta van a mano.
- **Si el banco cambia su correo**, Qori deja de reconocerlo y verás "asunto no reconocido". El arreglo se hace en Qori, no tocas nada tuyo.
- **Para cortar el acceso:** en Qori, Config → Registro automático → **Revocar**. Para apagar el programa: script.google.com → tu proyecto → **Activadores** → borra el temporizador.
- **Si cambias de celular o pierdes el token:** crea uno nuevo, cámbialo en el programa y en el atajo, y revoca el anterior.
