# Emisor de comprobantes electrónicos (demo)

Emite facturas y boletas electrónicas del Perú en el navegador: calcula IGV e ICBPER, arma el XML UBL 2.1 con la estructura de SUNAT y genera la representación impresa (A4 o ticket) con su QR.

Demo: https://luisv15-jpg.github.io/demos/comprobantes-electronicos/

Es una demostración. **No envía nada a SUNAT ni a un OSE, no firma digitalmente** y cada representación impresa lleva la marca de agua "DEMO · SIN VALOR TRIBUTARIO". El emisor es ficticio: Ferretería El Tornillo S.A.C., con el RUC de pruebas 20000000001. El cliente del ejemplo, Constructora de Prueba Los Olivos S.A.C., tiene un RUC inventado (20948173566) cuyo dígito verificador es válido.

## Qué problema resuelve

En el Perú las facturas y boletas son electrónicas. Trabajando en sistemas ERP, los errores que más tiempo me han costado no estaban en las pantallas. Estaban en lo que pasa al pulsar "Emitir":

- un céntimo de diferencia entre la suma de las líneas y el total,
- el IGV que se extrae de precios que ya lo incluyen,
- la boleta de más de S/ 700 sin cliente identificado,
- las cuotas de un crédito que no suman el total,
- un XML que SUNAT rechaza por un nodo fuera de orden.

Aquí separé ese dominio en un módulo puro (`src/core`) que se prueba en Node, y le puse encima una interfaz para verlo funcionar sin servidor. Sirve para entender o explicar cómo se arma un comprobante: a un desarrollador que va a integrar un OSE o a alguien de contabilidad que quiere ver qué hay dentro del XML.

## Cómo funciona

### Cálculo y redondeo

Todo el cálculo usa **big.js**, no `number` ni enteros en céntimos:

- Con `number`, `(1.005).toFixed(2)` da `"1.00"`. Hay una prueba que lo muestra.
- Los céntimos enteros alcanzan para los importes, pero no para los valores unitarios. Un precio de S/ 29.90 con IGV tiene un valor unitario de 29.90 / 1.18 = 25.3389830508…, y SUNAT admite hasta 10 decimales en `cac:Price`.
- Las cantidades también llevan decimales (2.5 kg de clavos).
- Con enteros habría que manejar dos escalas distintas. Con big.js todo es decimal exacto y el redondeo se pide en un solo lugar: `round2`, half-up a 2 decimales.

Por línea:

| Afectación | Cálculo |
|---|---|
| Gravado (10), precios con IGV | importe = round(cantidad × precio); valor = round(importe / 1.18); IGV = importe − valor |
| Gravado (10), precios sin IGV | valor = round(cantidad × valor unitario); IGV = round(valor × 0.18) |
| Exonerado (20) / Inafecto (30) | valor = round(cantidad × precio); sin IGV |
| Bolsa plástica | además, ICBPER = bolsas × S/ 0.50, fuera de la base del IGV |

Con precios que incluyen IGV parto del importe que paga el cliente y le extraigo el IGV. Así el importe impreso es siempre cantidad × precio de lista, y la diferencia de redondeo queda en el IGV, no en lo que se cobra.

**Primero se redondea cada línea y después se suma.** La representación impresa muestra los importes de cada línea, y los totales tienen que ser la suma de lo que se ve. SUNAT también compara los totales del XML con la suma de las líneas.

Descarté calcular el IGV sobre el total. Es "más exacto" por un céntimo, pero las líneas dejan de cuadrar. Con tres líneas de S/ 0.10 sin IGV, el IGV por línea suma 0.06 y sobre el total serían 0.05. Hay una prueba para ese caso.

El monto en letras ("SETECIENTOS NOVENTA Y NUEVE CON 90/100 SOLES") es código propio. Cubre la apócope que suele fallar: VEINTIÚN MIL, CIENTO UN MIL, UN MILLÓN, MIL UNO.

### Reglas que se validan

- **RUC**: 11 dígitos, prefijo 10, 15, 17 o 20 y dígito verificador módulo 11 (pesos 5432765432). Si el resultado es 10 se escribe 0, y si es 11 se escribe 1.
- **DNI**: 8 dígitos. **Carné de extranjería**: hasta 12 letras o números.
- **Factura**: exige cliente con RUC y dirección.
- **Boleta**: si supera S/ 700, exige identificar al cliente. Se compara con el total, ICBPER incluido. Sin documento se imprime CLIENTES VARIOS.
- **Crédito**:
  - las cuotas deben sumar el total;
  - cada vencimiento debe ser posterior a la emisión;
  - "Repartir el total en partes iguales" deja los céntimos sobrantes en la última cuota (100 / 3 = 33.33 + 33.33 + 33.34).
- **Fecha de emisión**: no puede ser futura y se calcula en hora de Lima (`Intl` con `America/Lima`), aunque el navegador esté en otra zona horaria.
- **Líneas**: no se aceptan las que redondean a S/ 0.00, porque la demo no emite operaciones gratuitas. Las bolsas van en NIU y en cantidades enteras.

Los errores se muestran junto al campo al salir de él. Al intentar emitir con errores, un resumen toma el foco y enlaza cada error con su campo.

### XML UBL 2.1

El núcleo no toca el DOM del navegador. Recibe una implementación (`document.implementation` y `XMLSerializer`) y en las pruebas usa la de jsdom. Lo armé en dos capas:

- `ubl-invoice.ts` traduce el comprobante calculado a un árbol de objetos planos, en el orden de elementos que exige el esquema UBL. Ese árbol se puede probar sin serializar nada.
- `xml-tree.ts` lo convierte en nodos DOM con `createElementNS`. El escape de `&`, `<` y comillas lo hace el serializador, no código mío. Los caracteres de control que XML 1.0 no admite (los que llegan al pegar desde Word o PDF) se eliminan antes. La sangría se agrega como nodos de texto, así el archivo descargado se lee sin formatearlo aparte.

La estructura sigue lo que pide SUNAT:

- **Cabecera**:
  - `ext:UBLExtensions` con un `ext:ExtensionContent` vacío, que es donde iría la firma.
  - `UBLVersionID` 2.1 y `CustomizationID` 2.0.
  - `ID` serie-correlativo, `IssueDate` e `IssueTime`.
  - `InvoiceTypeCode` 01 o 03 con `listID="0101"`.
  - `Note` con `languageLocaleID="1000"`, que lleva el monto en letras.
  - `DocumentCurrencyCode` PEN.
  - La referencia `cac:Signature`.
- **Emisor y cliente**: `AccountingSupplierParty` y `AccountingCustomerParty` con el tipo de documento del catálogo 06. El emisor lleva ubigeo y dirección.
- **Pago**: `PaymentTerms` con `FormaPago`, que es `Contado`, o `Credito` con el monto pendiente y luego `Cuota001`, `Cuota002`…
- **Tributos**: `TaxTotal` con un subtotal por cada tipo de operación presente: IGV 1000 VAT, exonerado 9997 VAT, inafecto 9998 FRE e ICBPER 7152 OTH. Después va `LegalMonetaryTotal`.
- **Líneas**: cada `InvoiceLine` lleva:
  - `PricingReference` con el precio con IGV (tipo 01);
  - su `TaxTotal` con `TaxExemptionReasonCode`;
  - en las bolsas, el subtotal de ICBPER con `BaseUnitMeasure` y `PerUnitAmount`;
  - `Item` y `Price` con el valor unitario sin IGV.

El ID y el nombre del archivo usan el correlativo con 8 dígitos (`F001-00000123`, `20000000001-01-F001-00000123.xml`) para que coincidan entre sí.

Descarté tres alternativas:

- Plantillas de texto: el escape queda a mano.
- Una librería tipo xmlbuilder: otra dependencia para algo que el navegador ya trae.
- Incluir jsdom en el bundle.

El resaltado del visor es un tokenizador propio de unas 60 líneas que devuelve spans de React, sin `innerHTML`.

### Representación impresa y QR

- **Formatos**: hay dos, A4 y ticket de 80 mm. La impresión usa páginas CSS con nombre (`@page a4`, `@page ticket`), así cada formato sale con su tamaño de papel sin configurar nada.
- **Vista previa**: la hoja se dibuja a tamaño real y se reduce con `zoom` para que entre en el panel.
- **En el celular**: se abre en ticket porque se lee a escala 1:1.
- **QR**:
  - Formato: `RUC|TIPO|SERIE|NUMERO|MTO IGV|MTO TOTAL|FECHA|TIPO DOC ADQ|NRO DOC ADQ|`.
  - De la librería `qrcode` solo uso `create()` para obtener la matriz, con nivel de corrección Q. El SVG lo dibujo yo: un path que une los módulos contiguos de cada fila. Así no hay canvas ni `innerHTML`.
- **Factura y boleta**: la factura muestra valor unitario y valor de venta. La boleta muestra precio e importe con IGV, como se acostumbra.

### Historial

- **Dónde se guarda**: en `localStorage`.
- **Al leerlo**: todo se valida con zod antes de usarlo, porque cualquiera puede editarlo desde las herramientas del navegador.
  - Un registro dañado no tumba el historial: se omite, se avisa cuántos se omitieron y el valor original se copia a una clave de respaldo.
  - La validación revisa también la coherencia: que el ID corresponda a la serie y el número, la serie al tipo de comprobante y que las fechas existan.
- **Por qué zod/mini**: la API clásica de zod sumaba unos 180 KB sin minificar al bundle. La API funcional de zod/mini se reduce con tree-shaking.
- **Correlativos**: el siguiente número es el mayor entre el contador de la serie y lo que ya hay en el historial. Justo antes de numerar se vuelve a leer `localStorage`, por si otra pestaña emitió mientras tanto.
- **Registro de ventas en CSV**:
  - lleva BOM UTF-8 para que Excel respete las tildes, filas separadas con CRLF y punto decimal;
  - los textos que empiezan con `=`, `+` o `@` se neutralizan para que Excel no los ejecute como fórmula.
- **Duplicar un comprobante**: copia cliente, ítems y forma de pago con la fecha de hoy. Los vencimientos se corren los mismos días, así un crédito a 15 y 30 días sigue siendo a 15 y 30 días.

## Limitaciones

- No hay envío a SUNAT ni a un OSE, ni firma XAdES, ni CDR. **El XML sigue la estructura UBL 2.1 que publica SUNAT, pero no lo validé contra sus validadores oficiales** (XSD y reglas de validación). Es posible que algún atributo opcional no coincida con lo que exige un OSE.
- **Lo que no cubre la demo**:
  - solo soles e IGV del 18 %: sin IVAP ni la tasa reducida para restaurantes;
  - sin ISC, descuentos, cargos, anticipos, detracciones, retenciones ni percepciones;
  - sin operaciones gratuitas ni exportaciones;
  - sin notas de crédito o débito, ni guías.
- No aplica el plazo máximo de envío: SUNAT rechaza facturas con más de 3 días de antigüedad, y aquí solo se impide una fecha futura.
- No consulta el padrón de RUC. Un número con dígito verificador correcto puede no existir.
- El historial vive en este navegador. Borrar los datos del sitio borra los comprobantes, y los correlativos se coordinan entre pestañas, no entre equipos.
- El ubigeo del emisor se escribe a mano, porque no incluí el catálogo de ubigeos.
- El ticket se imprime en una página de 80 × 297 mm. Con papel térmico continuo puede hacer falta ajustar el driver.
- Excel puede quitar el cero inicial de un DNI al abrir el CSV.

## Cómo correrlo

Requiere Node 20.19 o superior.

```bash
npm install
npm run dev            # servidor de desarrollo
npm test               # pruebas del núcleo (Vitest)
npm run test:coverage  # con cobertura de src/core
npm run typecheck
npm run build          # tsc -b y vite build en dist/
npm run preview        # sirve dist/ en /demos/comprobantes-electronicos/
```

Las rutas van por hash (`#/historial`, `#/comprobante/F001-00000123`, `#/xml`) porque GitHub Pages no reescribe rutas. No hay llamadas de red en tiempo de ejecución, y las fuentes (Source Sans 3 y Source Code Pro) van empaquetadas desde @fontsource, solo el subconjunto latin.

## Estructura

```
src/
  core/                 dominio puro, sin DOM; se prueba en Node
    calc.ts             IGV, ICBPER y totales por tipo de operación
    amount-in-words.ts  monto en letras
    identity.ts         RUC (módulo 11), DNI, carné de extranjería
    validation.ts       reglas del comprobante y del emisor
    payment.ts          cuotas: validación y reparto
    numbering.ts        series, correlativos y nombre del XML
    document.ts         borrador -> comprobante calculado
    issue.ts            emisión y duplicado
    history.ts csv.ts   historial (zod), filtros y registro de ventas
    schemas.ts          esquemas zod/mini de lo que se guarda
    qr.ts dates.ts money.ts catalogs.ts sample.ts
    xml/                árbol UBL, serialización con DOM inyectado y resaltado
    __tests__/          pruebas de Vitest
  storage/              localStorage con validación y respaldo
  ui/                   React: formulario, vista previa, XML, historial
    styles/             CSS por área, incluida la hoja de impresión
```
