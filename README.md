# VICIO · Guía de implementación

Los importes se expresan en bolivianos. Al reutilizar una base existente, los valores también se muestran en Bs sin conversión de divisas. Revisa los precios e históricos antes de usarla.

## Cómo actualizar y configurar

Detén el servidor y guarda una copia de vicio.db y accesos.txt en un lugar privado. Descomprime la nueva versión en otra carpeta y copia esos dos archivos allí antes de arrancar. Si instalas por primera vez, basta con descomprimir. En Windows con Node.js 24 puedes abrir Iniciar-VICIO.cmd. La primera ejecución requiere internet para descargar las dependencias.

Al arrancar se aplica [branches.sql](branches.sql) una sola vez. Las citas existentes quedan en Centro y se registra el desglose anterior. El usuario barbero3 queda en Norte solo si no tiene citas. El servicio inicial Corte clásico pasa a llamarse Corte de pelo si conserva su nombre original y no existe otro con ese nombre.

1. Entra como admin. En Sucursales cambia los nombres y direcciones de ejemplo o pulsa Nueva sucursal.
2. En Barberos abre cada perfil, selecciona la sucursal y guarda. Reprograma antes las citas pendientes que se verían afectadas por un traslado.
3. En Servicios edita precio y duración de cada opción. Los precios son comunes a las sedes. Puedes retirar del catálogo los servicios anteriores que no uses.
4. El cliente elige la sede, marca servicios y ve el total. Un único barbero atiende todo el intervalo. Al reprogramar se vuelven a revisar las tarifas vigentes.

## Fotos, agenda y caja

Al actualizar, team.sql conserva las cuentas existentes. Se agrega la clave inicial de caja al final de accesos.txt. En Cajeros el administrador puede crear cuentas individuales, cambiar claves y desactivar accesos. Caja opera en todas las sucursales.

- **Fotos.** En Barberos o Servicios abre el perfil, elige una foto JPG, PNG o WebP de hasta 12 MB y guarda. El navegador recorta el centro a 420 × 420 y guarda el JPEG en la tabla photos. La imagen es pública en el catálogo. Puedes reemplazarla o quitarla.
- **Agenda.** Ver semana muestra siete días desde la fecha elegida, con una tabla por barbero. En móvil desliza la tabla. Los bloques son de media hora y las etiquetas indican los minutos exactos. El color distingue citas y bloqueos. Selecciona una cita para ir al día. Cada barbero ve su agenda y caja puede filtrar a todo el equipo.
- **Cliente sin cita.** Para reservarle tiempo utiliza Agenda → Nueva cita. Si ya fue atendido sin reserva, entra en Caja y marca los servicios, la sucursal y el barbero. El nombre es opcional. Verifica el total sugerido, ajusta el importe en Bs con hasta dos decimales, selecciona el método y registra el cobro una vez recibido. No se crea un horario retroactivo.
- **Cita existente.** Usa Cobrar en la agenda o selecciona una cita completada pendiente en Caja. No vuelvas a crearla como atención directa. El cobro se vincula a la cita y bloquea cambios posteriores. Los métodos de pago son registros manuales, sin conexión con bancos. No hay reversión automática.
- **Reportes.** La tabla receipts registra el operador de caja, cliente, servicios, importe recibido, método y barbero. La comisión se calcula sobre el importe cobrado. Las citas completadas antes de actualizar se conservan como ingresos históricos por fecha de cita y quedan cerradas para evitar duplicados. Las nuevas citas completadas necesitan un cobro para sumar ingresos.
- **Ventas.** Elige unidades en Ventas y pulsa Vender para descontar stock compartido. Cada barbero ve sus propias ventas. Caja y administración ven todas. Solo administración puede registrar entradas, salidas y productos. Las ventas de productos se presentan por separado de los cobros de servicios.

## 1. Modelo de datos

[Esquema SQL y catálogo inicial](schema.sql). SQLite crea las tablas durante el primer arranque. Cada instalación debe usar su propio directorio de datos.

| Tabla | Relación y propósito |
|---|---|
| branches | Nombre y dirección de cada sede. Cada barbero y cita se vincula a una sede. |
| appointment_items | Una fila por servicio reservado con nombre, precio y minutos al confirmar. |
| users | Clientes, barberos y administrador. Login único, hash scrypt con sal individual, rol y estado. Para barberos guarda días laborables, turno y comisión. |
| sessions | Varias sesiones por usuario. Cookie HttpOnly SameSite Strict con vencimiento de 12 horas. |
| services | Nombre, minutos, precio, indicador de corte y baja lógica. |
| appointments | Referencias a users como barbero y cliente opcional, y a services. Un servicio nulo representa un bloqueo. Conserva nombre del servicio, precio, indicador de corte y comisión al reservar o reprogramar. |
| products | Stock no negativo, mínimo y precio unitario. |
| movements | Varias entradas, salidas o ventas por producto. La venta conserva el total cobrado. |

Se usan fechas locales ISO y minutos desde medianoche. El intervalo incluye el inicio y excluye el final. Una cita de 10 a 11 permite otra a las 11. En server.js, BEGIN IMMEDIATE serializa la comprobación y escritura. Hay conflicto si el nuevo inicio es anterior al fin existente y el nuevo fin supera el inicio existente, para el mismo día y barbero. Al reprogramar se excluye solo la cita original. Una cancelación libera el intervalo. Usar siempre la API para escribir reservas.

## 2. Pantalla principal

[HTML](public/index.html) carga estilos, iconos y [JavaScript](public/app.js). La función booking dibuja catálogo, barbero, calendario y contacto. slots actualiza los intervalos cada cinco segundos. Los horarios tachados incluyen ocupados, pasados y los que exceden la jornada. El servidor repite la validación al guardar. Mis reservas permite cambiar o cancelar citas pendientes.

## 3. Ejecución

Usa Node.js 24.22 o compatible con node:sqlite y npm. Desde la carpeta descomprimida ejecuta

```sh
npm ci
npm test
npm start
```

Abre http://localhost:3000. PORT permite cambiar el puerto y DB la ruta de la base. El primer inicio genera vicio.db y accesos.txt con cinco claves aleatorias para admin, caja y barbero1 a barbero3. Guarda las claves en un gestor seguro y retira el archivo antes de desplegar. La carpeta public es la única que se sirve por HTTP.

## 4. Archivos

```
vicio/
  branches.sql           migración de sucursales y servicios por cita
  schema.sql             tablas, índice y datos iniciales
  team.sql               fotos, caja y ventas con vendedor
  server.js              Express, autenticación, permisos y transacciones
  public/
    index.html           estructura de pantalla
    team.js              agenda semanal, caja, fotos y ventas
    app.js               flujo de cliente, agenda, gestión y reportes
    style.css            interfaz adaptable e impresión
    0.jpg … 5.jpg        portada y servicios
    *.woff2              Inter y Barlow Condensed
    lucide.min.js        iconos
  test.js                pruebas HTTP con SQLite temporal
  package*.json          dependencias y scripts
  licenses/              licencias de fuentes e iconos
  fotos.txt              originales de Unsplash, en orden de 0 a 5
```

## 5. Recorrido de prueba

1. Elige Fade, Mateo y una hora de mañana. Confirma con un nombre y un teléfono de prueba. Como invitado, el navegador guarda una clave privada de gestión en localStorage. Al borrar los datos del sitio se pierde el acceso. Para gestionar citas en otros dispositivos crea una cuenta antes de reservar.
2. En una ventana privada elige al mismo barbero y fecha. Verifica que los intervalos incompatibles estén tachados. Cambia de barbero para comprobar que su agenda es independiente.
3. Entra con barbero1. Cambia la fecha de Agenda, prueba Ver semana, Nueva cita y Bloquear horario. Cancela un bloqueo para liberar el tiempo. Usa los estados para registrar el avance de una cita.
4. Entra con admin. Filtra la agenda, configura la comisión y el turno del equipo y crea un servicio. Los días se indican con dígitos del 1 al 7, de lunes a domingo. Por ejemplo, 23456 deja libres lunes y domingo. Hay un turno diario común para los días elegidos. Usa bloqueos para excepciones.
5. Registra una venta en Inventario. Reportes agrupa cobros y ventas por fecha de registro. El período incluye la fecha seleccionada y corresponde a lunes a domingo o al mes calendario. Los ingresos son brutos. La comisión se aplica solo a servicios. Exporta CSV o elige Imprimir / PDF y luego Guardar como PDF.
6. npm test usa una instancia separada en el puerto 3098. Prueba solicitudes concurrentes, límites contiguos, reprogramación, permisos, bloqueos y ventas.

## 6. Decisiones y límites

Demo con dos sedes y hora de Bolivia (America/La_Paz, BOT), con precios enteros en bolivianos (Bs, BOB), turnos iniciales de 09 a 20 todos los días, intervalos de 15 minutos y comisión inicial del 40 %. El seed incluye tres barberos, nueve servicios y cinco productos. Las cifras financieras comienzan en cero. Confirmación en pantalla. No hay mensajería externa ni cobros en línea.

Para uso público configura HTTPS, almacenamiento persistente, copias de seguridad, rotación de credenciales y recuperación de cuentas. Revisa el tratamiento de datos personales, los límites de solicitudes y la protección frente a reservas automatizadas. El servidor usa SQLite local y consultas periódicas. Para varias réplicas conviene migrar la exclusión de intervalos a PostgreSQL.
