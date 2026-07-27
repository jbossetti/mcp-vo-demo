# VO Viajes · MCP App

Demo portable de **MCP Apps** para mostrar en Claude: buscador de paquetes de viaje con carrusel de tarjetas, checkout tipo voucher y pago simulado.

Branding: `#0094c6` (azul), `#ff6b35` (naranja) sobre fondo blanco.

## Qué demuestra

- Un tool visible para el modelo: `buscar-paquetes` (busca por destino).
- Un catálogo demo con 3 destinos — **Bariloche, Cancún y París** — y 5 paquetes por destino.
- Un recurso `ui://vo-viajes/paquetes.html` renderizado por el host como carrusel de tarjetas.
- Flujo completo en la UI: **Reservar → resumen con total → Pagar → "¡Pago realizado!"**.
- HTML, CSS y JavaScript empaquetados en un único archivo.
- Una llamada UI → host → servidor mediante `app.callServerTool()`.
- Un tool privado para la UI: `pagar-paquete-demo` (oculto al modelo con `visibility: ["app"]`).
- Validación autoritativa de paquete, viajeros y total en el servidor.
- Catálogo compartido entre servidor y UI (`src/catalog.ts`) para que nunca se desincronicen.

> El pago es una simulación. No solicita tarjeta ni procesa dinero.

## Ejecutar localmente

Requisitos: Node.js 20 o superior.

```bash
npm install
npm run build
npm start
```

Endpoint MCP:

```text
http://localhost:3001/mcp
```

Health check:

```text
http://localhost:3001/
```

Vista previa de la UI sin un host MCP (usa el catálogo local y simula el pago):

```text
http://localhost:3001/preview
```

## Probar con el basic-host oficial

En otra carpeta:

```bash
git clone https://github.com/modelcontextprotocol/ext-apps.git
cd ext-apps
npm install
SERVERS='["http://localhost:3001/mcp"]' npm start
```

Abrí `http://localhost:8080`, elegí `buscar-paquetes`, pasale `{ "destino": "Bariloche" }` y ejecutá el tool.

## Deploy con Docker

```bash
docker build -t vo-viajes-mcp-app .
docker run --rm -p 3001:3001 vo-viajes-mcp-app
```

Podés desplegar el Dockerfile en Railway, Render, Fly.io, Cloud Run o ECS. El servicio debe quedar públicamente accesible por HTTPS.

Ejemplo final:

```text
https://tu-dominio.example/mcp
```

## Deploy en Render

El repo incluye `render.yaml` (Blueprint) y `Dockerfile`, así que el deploy es directo:

1. Pusheá el repo a GitHub.
2. En [dashboard.render.com](https://dashboard.render.com): **New + → Blueprint**.
3. Conectá el repo `mcp-vo-demo` y elegí la rama a deployar.
4. Render lee `render.yaml`, crea el servicio `vo-viajes-mcp-app` (Docker, plan free) y buildea la imagen.
5. Al terminar, el servicio queda en `https://vo-viajes-mcp-app.onrender.com` (o con sufijo si el nombre está tomado).

Verificación rápida:

```text
https://<tu-servicio>.onrender.com/          ← health check JSON
https://<tu-servicio>.onrender.com/preview   ← UI standalone
https://<tu-servicio>.onrender.com/mcp       ← endpoint para Claude
```

> **Plan free:** el servicio se suspende tras ~15 minutos sin tráfico y el primer request tarda ~50 segundos en despertarlo. Antes de una demo en vivo, abrí el health check para "despertar" el servicio; si no, la primera llamada del conector en Claude puede dar timeout.

También funciona sin Blueprint: **New + → Web Service**, runtime **Docker**, sin comandos extra (Render inyecta `PORT` y la app lo usa automáticamente).

## Conectarlo a Claude

1. Desplegá el proyecto con HTTPS.
2. En Claude abrí **Customize / Connectors**.
3. Elegí **Add custom connector**.
4. Pegá `https://tu-dominio.example/mcp`.
5. Para esta demo, seleccioná conexión sin autenticación si Claude ofrece esa opción.
6. En un chat, activá el conector y escribí:

```text
Buscame paquetes de viaje a Bariloche.
```

Claude debería llamar `buscar-paquetes` y renderizar el carrusel de VO Viajes dentro de la conversación. Desde ahí: **Reservar** abre el resumen con el total, **Pagar** confirma contra el servidor y aparece la pantalla **"¡Pago realizado!"** con el número de orden.

Otros prompts útiles para la demo:

```text
¿Qué paquetes hay para Cancún?
Quiero viajar a París, mostrame opciones.
Buscá paquetes a Roma.   ← muestra el estado "sin resultados" con destinos sugeridos
```

## Estructura

```text
.
├── main.ts              # servidor HTTP/stdio
├── server.ts            # tools y recurso MCP App
├── mcp-app.html         # entrada de la UI
├── src/
│   ├── catalog.ts       # catálogo compartido (destinos, paquetes, totales)
│   ├── mcp-app.ts       # carrusel, checkout y pantalla de pago
│   └── styles.css       # estilos con el branding VO
├── Dockerfile
└── render.yaml
```

## Solución de problemas

### `outputSchema` no acepta `z.object(...)`

Esta versión usa `@modelcontextprotocol/ext-apps` 1.7.4 junto con el SDK MCP 1.29.0. Los helpers del servidor terminan delegando en la API Zod del SDK 1.x, por lo que los schemas de salida se pasan como shapes:

```ts
outputSchema: SearchOutputSchema.shape
```

### `Cannot find module dist/main.js`

`dist/main.js` se genera recién cuando `npm run build` termina correctamente. Ejecutá:

```bash
rm -rf dist
npm run build
npm start
```

### Avisos de `npm audit`

Los avisos de auditoría no causan los errores de compilación. Revisalos con:

```bash
npm audit
npm audit fix
npm run build
```

No ejecutes `npm audit fix --force` sin revisar los cambios, porque puede instalar actualizaciones mayores incompatibles.

## Compatibilidad con Claude

La UI primero lee `structuredContent`. Como fallback de compatibilidad, también puede recuperar el catálogo (`VO_PAQUETES_DATA:`) y la orden (`VO_PAGO_DATA:`) desde un payload JSON marcado dentro de `content`. Esto permite que la demo siga renderizando en hosts que no reenvían `structuredContent` al iframe.
