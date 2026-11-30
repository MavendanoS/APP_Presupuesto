# Presupuesto en Google Play: ficha y formularios

Guía para completar Play Console. Paquete: `cl.mavendano.presupuesto`.

## Direcciones que pide Play Console

| Campo | Valor |
|---|---|
| Política de privacidad | https://app-presupuesto.pages.dev/privacidad/ |
| Eliminar cuenta (Seguridad de los datos) | https://app-presupuesto.pages.dev/eliminar-cuenta/ |
| Sitio web | https://app-presupuesto.pages.dev |
| Correo de contacto (público en la ficha) | lordsextra100@gmail.com |

## Ficha de la tienda

**Nombre:** Presupuesto

**Descripción corta** (máx. 80 caracteres):

> Marca tus cuentas pagadas y mira cuánto te queda a fin de mes.

**Descripción completa:**

> Presupuesto te ayuda a llevar las cuentas fijas de cada mes sin planillas.
>
> Registra tus cuentas una sola vez (luz, agua, internet, arriendo, lo que tengas) y cada mes ve de un vistazo cuánto te falta pagar. Márcalas como pagadas con un toque; la app te sugiere el monto según lo que pagaste los meses anteriores.
>
> • Te falta pagar: el total pendiente del mes, siempre a la vista.
> • Ingresos: anota sueldo, bonos y otros ingresos del mes.
> • Te quedará: cuánto te queda si pagas lo pendiente.
> • Historial: gráfico de los últimos meses, filtrado por una o varias cuentas.
> • Buscador para encontrar cualquier cuenta al tiro.
> • Oculta los montos con un toque cuando estés en público.
> • Dólar y UF del día.
> • Funciona en el celular y en el computador con la misma cuenta.
>
> Tus datos son privados: solo tú los ves. Sin publicidad. Puedes eliminar tu cuenta y todos tus datos cuando quieras desde Ajustes.

**Categoría:** Finanzas · **Etiquetas sugeridas:** presupuesto, finanzas personales, gastos.

**Gráficos** (en esta carpeta):
- Ícono de la app: `icono-play-512.png` (512×512; Play le redondea las esquinas solo).
- Gráfico de funciones: `grafico-funciones-1024x500.png`.
- Capturas de teléfono: mínimo 2, tómalas desde tu celular con la app instalada y con datos de ejemplo (no tus montos reales). Sugeridas: Mes, la hoja de pago abierta, Historial con el tooltip de una barra, Ajustes.

## Configura tu app (formularios del panel)

### Acceso a la app
Elige "Toda la funcionalidad o parte está restringida" y agrega instrucciones:
- Usuario y contraseña de una **cuenta de prueba creada solo para Google** (correo inventado, con algunas cuentas, pagos e ingresos de ejemplo). Nunca tu cuenta real.
- Instrucción: "Inicia sesión con estas credenciales. No se requiere nada más."

### Anuncios
No, la app no contiene anuncios.

### Clasificación de contenido
- Categoría: **Utilidad, productividad, comunicación u otra**.
- Violencia, contenido sexual, lenguaje, drogas, apuestas: **No** a todo.
- ¿Los usuarios pueden interactuar o comunicarse entre sí? **No**.
- ¿Comparte la ubicación? **No**. ¿Compras digitales? **No**.

### Público objetivo
Mayores de 18 años. No está dirigida a niños.

### Seguridad de los datos
- ¿Recopila o comparte datos? **Sí, recopila.**
- ¿Los datos se cifran en tránsito? **Sí.**
- ¿Los usuarios pueden pedir que se borren? **Sí** → URL de eliminar cuenta (arriba).
- ¿Comparte datos con terceros? **No.** Cloudflare y Resend son proveedores que procesan datos en tu nombre; Google no lo considera "compartir".

| Tipo de dato | ¿Se recopila? | Obligatorio | Propósito |
|---|---|---|---|
| Información personal → Nombre | Sí | Sí | Funcionalidad de la app, administración de la cuenta |
| Información personal → Dirección de correo | Sí | Sí | Funcionalidad de la app, administración de la cuenta |
| Información financiera → Otra información financiera (cuentas, pagos e ingresos que registra el usuario) | Sí | Sí | Funcionalidad de la app |

Todo lo demás (ubicación, contactos, fotos, actividad en la app, identificadores del dispositivo, etc.): **No**. Ningún dato se procesa solo de forma efímera; todos se guardan.

### Funciones financieras
La app solo sirve para llevar un presupuesto personal: no presta dinero, no hace pagos, transferencias ni inversiones, y no se conecta a bancos. Si aparece una opción de administración de finanzas personales o presupuestos, elígela; si no, "Ninguna de las anteriores".

### Otras declaraciones
App gubernamental: No · Noticias: No · Salud: No.

## Prueba cerrada (obligatoria para cuentas personales nuevas)
1. Pruebas → Prueba cerrada → crear pista.
2. Sube `app-release-bundle.aab` del ZIP de PWABuilder (versión 1).
3. Agrega al menos **12 testers** (lista de correos de Gmail o un Grupo de Google). Deben aceptar la invitación desde el enlace que entrega Play Console e instalar la app.
4. Mantén la prueba **14 días seguidos** con esos 12 testers.
5. Después aparece "Solicitar acceso a producción".

## Después de subir el .aab
En Configuración → **Integridad de la app**, copia la huella **SHA-256 del certificado de la clave de firma de apps** y agrégala a `frontend/public/.well-known/assetlinks.json` (junto a la que ya está). Sin eso, la app descargada desde Play muestra la barra del navegador arriba.
