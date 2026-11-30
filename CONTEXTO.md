# Contexto y Diagnóstico de Arquitectura - Oficio Pro

## 1. Resumen de Funcionalidades Actuales

Oficio Pro es una plataforma web (micro-SaaS) pensada para profesionales de oficios independientes y cuadrillas (electricistas, plomeros, instaladores de climatización, servicios generales) para emitir presupuestos profesionales, gestionar listas de materiales, computar números mensuales y cobrar anticipos.

### Funcionalidades implementadas:
1. **Autenticación y Sesiones:**
   - Registro e inicio de sesión con correo y contraseña integrados con Supabase Auth.
   - Manejo de sesiones mediante cookies `HttpOnly` (`oficiopro_sb_access`, `oficiopro_sb_refresh`) con soporte opcional de token `Bearer` y protección de origen/CSRF.
   - Soporte para confirmación de correo si está habilitado en Supabase.
2. **Perfil del Profesional y Ajustes Comerciales:**
   - Razón social, oficio/especialidad, CUIT/DNI, teléfono, email, dirección y zona.
   - Datos de cobro (Alias/CBU).
   - Moneda configurable (ARS, USD, UYU, CLP, MXN) y cotización personalizada USD a ARS.
   - Parámetros por defecto para presupuestos (días de validez, condiciones comerciales de seña/pago, visualización de materiales).
   - Carga de logo en base64 para impresión en PDF (disponible desde Plan Pro).
3. **Gestión Integral de Presupuestos:**
   - Creación, edición, duplicación y eliminación de presupuestos.
   - Numeración correlativa automática por año (`P-YYYY-001`, `P-YYYY-002`, etc.).
   - Ítems de mano de obra con cantidad, unidad (boca, punto, hora, jornada, etc.) y precio unitario.
   - Conexión opcional de ítems con el catálogo de trabajos recurrentes.
   - Lista de materiales desglosada por ítem, cantidad, unidad de medida, costo estimado y checkbox de "aporta cliente".
   - Cálculo automático de subtotales, descuentos (monto y motivo), IVA (21%) y total final.
   - Gestión de señas/anticipos (monto y estado cobrado/pendiente).
   - Ciclo de estados: `borrador`, `enviado`, `aprobado`, `rechazado`.
   - Modificación rápida desde el listado (quick patch) de estado, seña y materiales.
4. **Catálogo de Trabajos Recurrentes:**
   - Precarga automática de catálogo sugerido al crear el usuario (Electricidad, Plomería, Climatización, General).
   - CRUD de ítems frecuentes con precio sugerido y unidad de medida (habilitado en planes Pro y Negocio).
5. **Panel de Materiales:**
   - Vista agregada de materiales por presupuesto con filtros y distinción de costo propio vs. aportado por el cliente.
6. **Métricas y Finanzas ("Números"):**
   - Panel mensual: total presupuestado, total aprobado, total cobrado, pendiente de cobro y margen neto estimado (total aprobado menos materiales propios).
   - Exportación de métricas mensuales a formato CSV y formato nativo Excel (.xlsx) mediante `write-excel-file`.
7. **Generación de PDFs y Compartir por WhatsApp:**
   - Generación de PDF en el navegador con `@react-pdf/renderer` para el presupuesto formal (con datos comerciales y marca de agua condicional).
   - Generación de PDF de lista de compras / materiales.
   - Generador de mensaje preformateado para envío directo por WhatsApp al cliente.
8. **Planes y Monetización (Mercado Pago):**
   - **Plan Gratis:** Hasta 5 presupuestos al mes, hasta 5 materiales por presupuesto, estado fijo en borrador, PDF con marca de agua.
   - **Plan Pro ($7 USD/mes):** Presupuestos y materiales ilimitados, logo propio en PDF, sin marca de agua, catálogo recurrente, cambio de estados, duplicación de presupuestos y vista resumida de métricas.
   - **Plan Negocio ($20 USD/mes):** Todo lo de Pro más métricas financieras completas, cálculo de margen neto de mano de obra y exportación CSV/Excel.
   - Integración con suscripciones recurrentes de Mercado Pago (`/preapproval`): generación de link de checkout, verificación de estado y recepción de webhooks con validación de firma HMAC SHA-256 (`x-signature`).

---

## 2. Qué Partes Están Simuladas o Mockeadas

1. **Persistencia y Base de Datos:**
   - **No está simulada en memoria:** El servidor requiere conexión real con Supabase (`SUPABASE_URL` y `SUPABASE_ANON_KEY`). Si no están presentes en las variables de entorno, la API devuelve error HTTP 500.
2. **Mercado Pago:**
   - La creación de suscripciones y consulta de estado consumen la API real de Mercado Pago (`https://api.mercadopago.com/preapproval`).
   - **Simulación en Webhook:** Si la variable `MERCADOPAGO_WEBHOOK_SECRET` no está configurada, el endpoint de webhooks acepta la notificación sin validar la firma criptográfica (bypass de desarrollo).
3. **Catálogo Inicial:**
   - Los primeros 5 ítems de catálogo (`seedStarterCatalogIfEmpty`) son generados como datos semilla la primera vez que un usuario consulta su catálogo o crea su perfil.
4. **Dependencias no utilizadas:**
   - `@google/genai` está instalado en `package.json`, pero **no se utiliza en ninguna parte del código fuente**.
5. **Cálculos y Exportaciones:**
   - Los cálculos de totales, márgenes y la generación de archivos PDF y Excel se resuelven del lado del cliente en el navegador sin requerir servicios externos de procesamiento de documentos.

---

## 3. Diagnóstico de Arquitectura (Skill `arquitectura-mvp`)

### Problemas identificados en el prototipo original:
- **Monolito en `server.ts` (1.978 líneas de código):**
  Un único archivo contenía:
  - Inicialización y configuración de Supabase.
  - Middlewares de autenticación, verificación de origen y manejo de cookies.
  - Validación con esquemas Zod dispersos.
  - Lógica de negocio (límites por plan, reglas de turnos/estados, cálculo de montos e IVA, generación de correlativos anuales).
  - Consultas directas a la base de datos (Supabase) dentro de cada función controladora.
  - Manejo de webhooks y llamados a APIs externas (Mercado Pago).
  - Configuración del servidor Vite y serving de estáticos en producción.
- **Acoplamiento de capas:**
  Los endpoints HTTP realizaban directamente consultas SQL/Supabase e implementaban reglas de validación de cuotas de planes en el mismo bloque de ejecución.
- **Mantenibilidad y escalabilidad:**
  Agregar nuevas funcionalidades o probar la lógica de cálculo financiero de forma aislada resultaba complejo debido al alto acoplamiento.

---

## 4. Estructura Propuesta y Plan de Refactorización

Para cumplir con los principios de la skill `arquitectura-mvp`, se separa el backend en capas desacopladas:

```
server/
  ├── config/
  │   └── env.ts               # Configuración centralizada de entorno, constantes y precios de planes
  ├── db/
  │   └── supabase.ts          # Inicialización y factoría de clientes Supabase (anon, admin, con token)
  ├── middleware/
  │   ├── auth.ts              # Middleware de autenticación (cookies/Bearer) y validación de origen/CSRF
  │   └── errorHandler.ts      # Manejador centralizado de errores
  ├── schemas/
  │   ├── auth.schema.ts       # Esquemas Zod de registro y login
  │   ├── profile.schema.ts    # Esquemas Zod de perfil y suscripción
  │   ├── catalog.schema.ts    # Esquemas Zod para ítems de catálogo
  │   ├── budget.schema.ts     # Esquemas Zod de presupuestos y quick patch
  │   └── billing.schema.ts    # Esquemas Zod para suscripciones de Mercado Pago
  ├── services/
  │   ├── auth.service.ts      # Lógica de registro, login, logout y creación de perfil inicial
  │   ├── profile.service.ts   # Consulta y actualización de perfiles
  │   ├── catalog.service.ts   # CRUD de catálogo y control de límites por plan
  │   ├── budget.service.ts    # Numeración secuencial, validación de cuotas por plan, cálculos y CRUD
  │   └── billing.service.ts   # Integración con Mercado Pago (checkout, verificación, webhooks)
  ├── routes/
  │   ├── auth.routes.ts       # Rutas /api/auth y /api/me
  │   ├── profile.routes.ts    # Rutas /api/profile y /api/subscription
  │   ├── catalog.routes.ts    # Rutas /api/catalog
  │   ├── budget.routes.ts     # Rutas /api/budgets
  │   ├── billing.routes.ts    # Rutas /api/billing
  │   ├── webhook.routes.ts    # Rutas /api/webhooks
  │   └── index.ts             # Enrutador centralizado de la API
  └── app.ts                   # Configuración de Express, middlewares y Vite en desarrollo/producción
server.ts                      # Punto de entrada mínimo que arranca el servidor en el puerto configurado
```

### Plan de verificación:
- Compilación estática de tipos con `npx tsc --noEmit`.
- Build de producción con `npm run build` sin dejar servidores levantados en segundo plano.
