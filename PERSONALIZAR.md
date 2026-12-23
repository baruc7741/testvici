# Personalizar una instalación local

## Cambiar la marca desde el panel

1. Abre Abrir-VICIO.cmd y entra con la cuenta de administrador indicada en accesos.txt de esa instalación.
2. Abre Personalizar. Escribe el nombre y el lema, elige un color de acento y selecciona un logotipo. Para mantener el fondo del logo transparente, usa PNG o WebP.
3. Selecciona Barbería, Herramientas, Mi foto, Mi logo o Negro. Para Mi foto sube una foto horizontal, idealmente de 1920 × 1080. Admite JPG, PNG o WebP de hasta 12 MB. La aplicación comprime las imágenes en el navegador. Antes de subirlas, verifica que tienes autorización para usarlas.
4. Ajusta la intensidad del fondo y revisa la vista previa. Pulsa Guardar cambios. Las demás pantallas deben recargarse. El nombre aparece en la cabecera, la pestaña y los reportes. Los nombres técnicos de archivos y del iniciador no cambian.
5. La configuración se guarda en vicio.db y tiene prioridad sobre public/marca.json. Restaurar configuración inicial elimina la marca personalizada y vuelve a leer el archivo. Las imágenes de marca son visibles para los visitantes.

## Fotografías y comisiones

En Inventario abre Nuevo producto para subir una foto junto a los datos del producto. En productos existentes abre Editar producto para agregar, reemplazar o quitar la imagen. Guarda la foto antes de registrar movimientos.

En Barberos abre cada perfil e indica el incentivo de productos entre 0 y 100 %, con hasta dos decimales. Inicialmente está en cero. Guarda y usa la cuenta del barbero para vender desde Ventas. La venta conserva el porcentaje aplicado y el incentivo redondeado a centavos. Si vende dos unidades de Bs 50 al 10 %, gana Bs 10. El cambio de tasa solo afecta a nuevas ventas. Las ventas anteriores a la actualización y las de administración o caja no generan este incentivo.

Ventas muestra el historial personal. Reportes separa la comisión de servicios y el incentivo de productos y muestra su suma por barbero para la semana o el mes. El incentivo se calcula, no se paga automáticamente.

## Actualización local

Detén el programa y respalda toda la carpeta. Para actualizar la versión anterior de marca blanca, extrae el ZIP de actualización junto a server.js, conservando la estructura de public y reemplazando los archivos de programa. Conserva vicio.db, accesos.txt, public/marca.json y las imágenes propias. Inicia de nuevo y pulsa Ctrl + F5. La base de datos se amplía en el primer arranque.

# Una instalación por negocio

Descomprime el ZIP completo en una carpeta nueva por cliente. No copies vicio.db, accesos.txt, registros ni copias de seguridad de otro negocio. Evita usar sucursales para representar empresas independientes. Si alojas varias empresas a la vez, usa servicios independientes con dominios, bases persistentes y credenciales separadas. El iniciador local usa el puerto 3000 para una sola instalación a la vez.


## Configuración inicial opcional por archivo

Abre public/marca.json con el Bloc de notas y guarda en UTF-8. Ejemplo

```json
{
  "nombre": "BARBERÍA IMPERIO",
  "lema": "CORTES Y BARBAS",
  "color": "#D4AF37",
  "logo": "imperio.png"
}
```

Nombre de hasta 60 caracteres, color de acento hexadecimal claro y logo opcional. Guarda el archivo de imagen en public, usa letras sin acentos, números, guiones o guion bajo y extensión PNG, JPG o WebP. Para usar solo texto, deja el valor de logo como "". Recarga con Ctrl + F5. Este archivo es público y nunca debe contener claves.

El cambio afecta al encabezado, la pestaña, el lema, el servicio de ejemplo Ritual VICIO y los reportes impresos y CSV. Los nombres técnicos de los archivos, los lanzadores y los registros históricos en la base no se renombran. Revisa los nombres personalizados, las fotos, el catálogo, el equipo, la zona horaria y los precios antes de entregar. Usa imágenes autorizadas y conserva las licencias de terceros.
