// Genera paginas individuales (SEO) + sitemap + categorias para cada producto.
// Uso: node generarPaginasSeo.js
const fs = require('fs');
const path = require('path');

const WEB = 'C:/Users/cris7/OneDrive/Escritorio/pagina web Josep';
const OUT = path.join(WEB, 'seo');
const BASE_URL = 'https://josepmobile.com';

const pos = JSON.parse(fs.readFileSync('C:/Users/cris7/OneDrive/Escritorio/Pos Josep/productos.json', 'utf8'));

const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

// ---- Redes sociales y perfiles oficiales (una sola fuente para todas las paginas) ----
const REDES = [
    { nombre: 'Instagram', url: 'https://www.instagram.com/josep.mobile/', icono: 'fa-brands fa-instagram' },
    { nombre: 'TikTok', url: 'https://www.tiktok.com/@josep.mobile', icono: 'fa-brands fa-tiktok' },
    { nombre: 'WhatsApp', url: 'https://wa.me/573173482040', icono: 'fa-brands fa-whatsapp' },
    { nombre: 'Google Maps', url: 'https://www.google.com/maps/place/?q=place_id:0x8e3f997dd19de311:0xaccdf9cacd492be6', icono: 'fa-solid fa-location-dot' },
];
const redesHtml = () => `
        <nav class="footer-redes" aria-label="Redes sociales de Josep.mobile">
            ${REDES.map(r => `<a href="${r.url}" target="_blank" rel="noopener noreferrer me" aria-label="Josep.mobile en ${r.nombre}"><i class="${r.icono}" aria-hidden="true"></i> ${r.nombre}</a>`).join('\n            ')}
        </nav>`;

// Envio y devoluciones (Google lo pide para mostrar productos gratis en Shopping / resultados enriquecidos)
const ENVIO_BOGOTA = 10000;            // costo de envio en Bogota para compras menores de $35.000
const envioLd = (precio) => ({ ...ENVIO_LD, "shippingRate": { "@type": "MonetaryAmount", "value": precio >= 35000 ? 0 : ENVIO_BOGOTA, "currency": "COP" } });
const ENVIO_LD = {
    "@type": "OfferShippingDetails",
    "shippingRate": { "@type": "MonetaryAmount", "value": 0, "currency": "COP" },
    "shippingDestination": { "@type": "DefinedRegion", "addressCountry": "CO", "addressRegion": "DC" },
    "deliveryTime": {
        "@type": "ShippingDeliveryTime",
        "handlingTime": { "@type": "QuantitativeValue", "minValue": 0, "maxValue": 1, "unitCode": "DAY" },
        "transitTime": { "@type": "QuantitativeValue", "minValue": 0, "maxValue": 3, "unitCode": "DAY" }
    }
};
const DEVOLUCION_LD = {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "CO",
    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",
    "merchantReturnDays": 5,
    "returnMethod": "https://schema.org/ReturnByMail",
    "returnFees": "https://schema.org/ReturnShippingFees"
};

const precioNum = (t) => parseInt(String(t || 0).replace(/[^0-9]/g, ''), 10) || 0;
const fmtPrecio = (n) => '$' + Number(n || 0).toLocaleString('es-CO');

const tieneVariantes = (p) => Array.isArray(p.variantes) && p.variantes.length > 0;
const stockVariante = (v) => {
    if (v && Array.isArray(v.colores) && v.colores.length) {
        return v.colores.reduce((s, c) => s + (Number(c.stock) || 0), 0);
    }
    return Number(v.stock) || 0;
};
const stockTotal = (p) => {
    if (tieneVariantes(p)) return p.variantes.reduce((s, v) => s + stockVariante(v), 0);
    return Number(p.stock) || 0;
};
const precioVariante = (p, v) => (v && v.precio != null) ? Number(v.precio) || 0 : precioNum(p.precio);
const precioColor = (p, v, c) => (c && c.precio != null) ? Number(c.precio) || 0 : precioVariante(p, v);

const PALETA = /^(negro|blanca?|blanco|rosa|fucsia|azul|verde|morado|lila|violeta|naranja|menta|beige|crema|gris|roja?|rojo|amarillo|amarilla|celeste|turquesa|café|cocoa|vinotinto|borgoña|dorado|dorada|plateado|lima|champagne|black|white|pink|blue|green|purple|orange|red|yellow|silver|gold)$/i;
const esColor = (n) => PALETA.test(String(n || '').trim());

function tipoDeVariantes(p) {
    const vars = p.variantes || [];
    if (!vars.length) return null;
    if (vars.every(v => esColor(v.nombre))) return 'color';
    const conSub = vars.filter(v => Array.isArray(v.colores) && v.colores.length);
    if (conSub.length && conSub.every(v => v.colores.every(c => esColor(c.nombre)))) return 'color';
    return 'referencia';
}

// Slug SEO
function slugify(txt) {
    return String(txt || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\+/g, ' plus ')          // "iPhone 11 Pro +" -> distinto de "iPhone 11 Pro"
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 70)
        .replace(/-+$/g, '');
}

// Clasificacion para filtros/categorias
function categoriaDe(p) {
    const n = String(p.nombre || '').toLowerCase();
    if (/vidrio|protector|hidrogel/.test(n)) return 'vidrios';
    if (/reloj|smartwatch|smart watch/.test(n)) return 'smartwatches';
    if (/power ?bank|power band/.test(n)) return 'powerbanks';
    if (/cargador|adaptador|cubo de carga|marra/.test(n)) return 'cargadores';
    if (/audifono|audífono|auricular|intercomunicador|microfono/.test(n)) return 'audifonos';
    if (/case|funda|estuche/.test(n)) return 'estuches';
    return 'otros';
}

const CAT_PAGINAS = [
    { slug: 'cases-y-fundas-bogota', cat: 'estuches', titulo: 'Cases y Fundas para Celular en Bogotá',
      desc: 'Cases, fundas y estuches para celular en Bogotá: silicona, MagSafe, espejo, diseño y transparentes. Pago contra entrega y envíos a toda Colombia.',
      guia: [
        ['Cómo elegir la funda para tu celular', 'Lo primero es la referencia exacta de tu equipo: un iPhone 15 y un iPhone 15 Pro tienen la cámara en distinto lugar, así que una funda de uno no le sirve al otro. En cada producto verás la lista de referencias disponibles; si la tuya no aparece, escríbenos por WhatsApp antes de comprar.'],
        ['Silicona, MagSafe, espejo o transparente', 'Las fundas de silicona son suaves, antideslizantes y protegen de golpes del día a día. Las MagSafe tienen imán para cargadores inalámbricos, tarjeteros y power banks magnéticos. Las de espejo y las de diseño son para quien quiere un estilo llamativo, y las transparentes dejan ver el color original del celular.'],
        ['Pruébala en la tienda o recíbela en casa', 'Puedes ver y probar las fundas en nuestro local del Centro Comercial Shangai (Local 1223, San Andresito de la 38) o pedirlas en línea. En Bogotá el envío es gratis desde $35.000 y puedes pagar contra entrega.']
      ],
      faq: [
        ['¿Tienen fundas para iPhone, Samsung, Xiaomi y Motorola?', 'Sí. Cada funda indica las referencias disponibles. Si no encuentras tu modelo, escríbenos por WhatsApp al +57 317 348 2040 y te decimos qué tenemos.'],
        ['¿Cuánto cuesta una funda?', 'La mayoría de fundas están entre $20.000 y $35.000 COP. El precio exacto de cada una aparece en su página.']
      ] },
    { slug: 'audifonos-bluetooth-bogota', cat: 'audifonos', titulo: 'Audífonos Bluetooth en Bogotá',
      desc: 'Audífonos Bluetooth, inalámbricos, de diadema y de cable en Bogotá. Envío rápido, pago contra entrega y garantía por defectos de fábrica.',
      guia: [
        ['Qué tipo de audífonos te conviene', 'Los audífonos inalámbricos tipo in-ear (como los Pro 2, Pro 3 y Serie 4) vienen con estuche de carga y son cómodos para el día a día. Los de diadema cubren toda la oreja y aíslan mejor el ruido. Los open ear se sujetan por fuera del oído, ideales para hacer ejercicio. Y los de cable (plug o Lightning) no necesitan batería.'],
        ['Compatibilidad', 'Los audífonos Bluetooth funcionan con iPhone, Samsung, Xiaomi, Motorola y cualquier celular con Bluetooth. Los de cable dependen de la entrada de tu equipo: plug de 3,5 mm o Lightning para iPhone.'],
        ['Garantía y entrega', 'Los audífonos de más de $30.000 tienen 60 días de garantía por defectos de fábrica. Puedes probarlos en nuestra tienda del Centro Comercial Shangai, Local 1223, o recibirlos en casa con envío en Bogotá y a toda Colombia.']
      ],
      faq: [
        ['¿Los audífonos Bluetooth sirven para Android y iPhone?', 'Sí, se conectan por Bluetooth a cualquier celular, tablet o computador compatible.'],
        ['¿Qué garantía tienen los audífonos?', '60 días por defectos de fábrica en productos de más de $30.000 COP. Escríbenos por WhatsApp con tu comprobante si tienes algún problema.']
      ] },
    { slug: 'power-banks-carga-rapida', cat: 'powerbanks', titulo: 'Power Banks y Carga Rápida en Bogotá',
      desc: 'Power banks y baterías portátiles de 10.000, 20.000 y 30.000 mAh con carga rápida. Pago contra entrega en Bogotá y envíos a toda Colombia.',
      guia: [
        ['¿Cuántos mAh necesitas?', 'La capacidad se mide en mAh. Como referencia, un power bank de 10.000 mAh suele cargar un celular promedio unas dos veces; uno de 20.000 mAh, unas cuatro; y uno de 30.000 mAh rinde varios días lejos de un enchufe, ideal para viajes. Entre más mAh, más pesado es el equipo.'],
        ['Carga rápida y conexiones', 'Fíjate en los vatios (W): un power bank de 20 W o 22,5 W carga tu celular mucho más rápido que uno de 10 W. Revisa también las salidas: USB-C sirve para los celulares recientes y USB-A para cables tradicionales. Los power banks magnéticos se pegan al iPhone con MagSafe y cargan sin cables.'],
        ['¿Se pueden llevar en avión?', 'En general las aerolíneas permiten power banks en el equipaje de mano (no en la maleta que se documenta), con límites de capacidad. En la ficha de cada producto indicamos si el fabricante lo declara apto para viajes en avión.']
      ],
      faq: [
        ['¿Qué power bank me recomiendan para el día a día?', 'Para uso diario, uno de 10.000 mAh es liviano y suficiente. Si pasas muchas horas fuera de casa o viajas, uno de 20.000 o 30.000 mAh.'],
        ['¿Hacen envíos de power banks a toda Colombia?', 'Sí. En Bogotá el envío es gratis desde $35.000 con pago contra entrega, y enviamos a cualquier ciudad del país en 2 a 5 días hábiles.']
      ] },
    { slug: 'cargadores-y-accesorios-celular', cat: 'cargadores', titulo: 'Cargadores y Accesorios para Celular en Bogotá',
      desc: 'Cargadores rápidos de 20 W a 45 W, cargadores inalámbricos y accesorios para iPhone y Samsung. Despacho desde Bogotá a toda Colombia.',
      guia: [
        ['Cómo elegir un cargador rápido', 'Revisa dos cosas: los vatios y el tipo de conector. Para iPhone recientes, un cargador USB-C de 20 W o más permite carga rápida; los iPhone hasta el 14 usan cable Lightning y desde el 15 usan USB-C. Los Samsung de gama media y alta aprovechan cargadores de 25 W o 45 W.'],
        ['Cargadores inalámbricos', 'Un cargador inalámbrico 3 en 1 carga al mismo tiempo el celular, el reloj y los audífonos compatibles. Funciona con celulares que tienen carga inalámbrica (Qi o MagSafe).'],
        ['Garantía y atención', 'Te ayudamos a escoger el cargador correcto para tu equipo en la tienda del Centro Comercial Shangai, Local 1223, o por WhatsApp. Los productos de más de $30.000 tienen 60 días de garantía por defectos de fábrica.']
      ],
      faq: [
        ['¿Qué cargador necesita mi iPhone?', 'Los iPhone hasta el 14 usan Lightning y desde el iPhone 15 usan USB-C. Para carga rápida se recomienda un cargador USB-C de 20 W o más.'],
        ['¿Un cargador de más vatios daña el celular?', 'No. El celular solo toma la potencia que admite; un cargador de 45 W en un equipo de 25 W carga a 25 W.']
      ] },
];

// ---- Productos publicados, con agotados al final ----
const publicados = pos
    .filter(p => p.web)
    .map((p, i) => ({ p, i, st: stockTotal(p) }))
    .sort((a, b) => {
        const aA = a.st <= 0 ? 1 : 0, bA = b.st <= 0 ? 1 : 0;
        if (aA !== bA) return aA - bA;
        return a.i - b.i;
    })
    .map(x => x.p);

// ---- Quitar fotos vacias o inexistentes (Google marca imagen rota y puede rechazar el producto) ----
for (const p of publicados) {
    if (!Array.isArray(p.fotos)) continue;
    // Solo se quitan las fotos que existen pero estan vacias (0 bytes). Si una foto no esta en esta carpeta
    // se deja, porque el POS puede haberla subido directo a GitHub.
    const buenas = p.fotos.filter(f => {
        try { return fs.statSync(path.join(WEB, f)).size > 0; }
        catch (e) { console.warn(`AVISO: "${p.nombre}": la foto ${f} no esta en la carpeta local (se deja igual).`); return true; }
    });
    if (buenas.length !== p.fotos.length) {
        console.warn(`AVISO: "${p.nombre}" tiene fotos vacias: ${p.fotos.filter(f => !buenas.includes(f)).join(', ')}. Reemplazalas en el POS.`);
        p.fotos = buenas;
    }
}

// ---- Vidrios: una pagina por modelo de celular, sacada de las referencias de "Vidrio 5D" del POS.
// No se agregan a la pagina de inicio (para no hacerla mas pesada): se llega desde /seo/vidrio-5d/, Google y el sitemap.
const VIDRIO_ID = 'vidrio-5d';
const PANTALLAS = { // pulgadas (dato del fabricante) y forma del frente
    'iPhone XS': ['5,8', 'notch'], 'iPhone 11': ['6,1', 'notch'],
    'iPhone 12 Mini': ['5,4', 'notch'], 'iPhone 12': ['6,1', 'notch'], 'iPhone 12 Pro': ['6,1', 'notch'], 'iPhone 12 Pro Max': ['6,7', 'notch'],
    'iPhone 13': ['6,1', 'notch'], 'iPhone 13 Pro': ['6,1', 'notch'], 'iPhone 13 Pro Max': ['6,7', 'notch'],
    'iPhone 14': ['6,1', 'notch'], 'iPhone 14 Pro': ['6,1', 'isla'], 'iPhone 14 Pro Max': ['6,7', 'isla'],
    'iPhone 15': ['6,1', 'isla'], 'iPhone 15 Plus': ['6,7', 'isla'], 'iPhone 15 Pro': ['6,1', 'isla'], 'iPhone 15 Pro Max': ['6,7', 'isla'],
    'iPhone 16e': ['6,1', 'notch'], 'iPhone 16': ['6,1', 'isla'], 'iPhone 16 Plus': ['6,7', 'isla'], 'iPhone 16 Pro': ['6,3', 'isla'], 'iPhone 16 Pro Max': ['6,9', 'isla'],
    'iPhone 17e': ['6,1', ''], 'iPhone 17': ['6,3', 'isla'], 'iPhone 17 Pro': ['6,3', 'isla'], 'iPhone 17 Pro Max': ['6,9', 'isla'],
    'Samsung A05': ['6,7', ''], 'Samsung A12': ['6,5', ''], 'Samsung A16': ['6,7', ''], 'Samsung A35': ['6,6', ''],
    'Motorola G24': ['6,6', ''], 'Redmi Note 12': ['6,7', '']
};
// "IP 17 E" -> "iPhone 17e", "SAMSUNG A12" -> "Samsung A12"
const nombreModelo = (n) => String(n || '').trim().replace(/\s+/g, ' ')
    .replace(/^(iphone|ip)\s*/i, 'iPhone ').replace(/^samsung/i, 'Samsung').replace(/^motorola/i, 'Motorola').replace(/^note 12$/i, 'Redmi Note 12')
    .replace(/^(iPhone \d+)\s*e$/i, '$1e');
const listaY = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];

const vidrioBase = publicados.find(p => p.id === VIDRIO_ID);
const VIDRIOS = !vidrioBase ? [] : (vidrioBase.variantes || []).map(v => {
    const modelo = nombreModelo(v.nombre);
    if (!PANTALLAS[modelo]) { console.warn(`AVISO: vidrio "${v.nombre}" sin pagina propia: falta el modelo exacto en PANTALLAS.`); return null; }
    const [pulgadas, frente] = PANTALLAS[modelo];
    return {
        id: `${VIDRIO_ID}::${v.id}`,
        nombre: `Vidrio Templado para ${modelo}`,
        precio: precioVariante(vidrioBase, v),
        categoria: vidrioBase.categoria,
        codigo: v.codigo,
        corta: `Vidrio templado para ${modelo} en versión 5D o Antiespía, con pegamento completo y bordes redondeados.`,
        detalles: `Hecho para la pantalla de ${pulgadas} pulgadas del ${modelo}. Elige 5D si quieres ver la pantalla con total claridad, o Antiespía si prefieres que quien está a tu lado la vea oscura. Los dos tienen pegamento completo y protegen de golpes y rayones.`,
        fotos: ['vidriotemplado1.jpg', 'antiespia1.jpg'],
        variantes: (v.colores || []).map(c => ({ id: c.id, nombre: c.nombre, stock: c.stock, precio: precioColor(vidrioBase, v, c), foto: c.foto || 'vidriotemplado1.jpg' })),
        vidrio: { modelo, pulgadas, frente, varId: v.id }
    };
}).filter(Boolean);
const enlacesVidrios = (actual) => VIDRIOS.filter(x => x !== actual).sort((a, b) => a.vidrio.modelo.localeCompare(b.vidrio.modelo, 'es', { numeric: true })).map(x => `<a href="/seo/${slugify(x.nombre)}/">${esc(x.vidrio.modelo)}</a>`).join('');

// Fundas publicadas y con stock que sirven para el mismo modelo
function fundasPara(modelo) {
    const norm = (t) => String(t || '').toLowerCase().replace(/\b(ip|iphone)\s*(?=\d|x)/g, 'iphone ').replace(/case (?=\d)/, 'case iphone ');
    const buscado = modelo === 'Motorola G24' ? 'g24' : modelo.toLowerCase();
    const re = new RegExp('\\b' + buscado + '(?!\\s*(pro|plus|max|mini|e\\b|\\+|\\d))');
    return publicados.filter(p => categoriaDe(p) === 'estuches' && stockTotal(p) > 0 &&
        (re.test(norm(p.nombre)) || (p.variantes || []).some(v => stockVariante(v) > 0 && re.test(norm(v.nombre)))));
}

function preguntasVidrio(p) {
    const { modelo, pulgadas, frente } = p.vidrio;
    const esIphone = /^iPhone/.test(modelo);
    const gen = (modelo.match(/^iPhone \d+/) || [])[0];
    const hermanos = gen ? VIDRIOS.map(x => x.vidrio.modelo).filter(m => m !== modelo && new RegExp('^' + gen + '(\\D|$)').test(m)).sort() : [];
    let cual = `Este vidrio es para ${modelo}, con pantalla de ${pulgadas} pulgadas${frente === 'isla' ? ' e isla dinámica' : frente === 'notch' ? ' y muesca (notch) arriba' : ''}.`;
    if (hermanos.length) cual += ` No lo confundas con ${listaY(hermanos)}: cada uno se pide por su nombre exacto.`;
    if (modelo === 'Samsung A05') cual += ' El Samsung A05s es otro modelo.';
    if (modelo === 'Redmi Note 12') cual += ' El Redmi Note 12S y los Redmi Note 12 Pro son otros modelos.';
    cual += esIphone ? ' Para confirmar tu modelo entra a Ajustes > General > Información.' : ' Para confirmar tu modelo entra a Ajustes > Acerca del teléfono.';
    return [
        { q: `¿Cómo sé si este vidrio le sirve a mi ${modelo}?`, a: cual },
        { q: `¿Cuál es la diferencia entre el vidrio 5D y el Antiespía para ${modelo}?`, a: 'El 5D es transparente y deja ver la pantalla con total claridad. El Antiespía oscurece la pantalla cuando se mira de lado, para que solo tú veas el contenido; por ese filtro la pantalla se ve un poco menos brillante.' },
        { q: `¿Cuánto cuesta el vidrio para ${modelo}?`, a: `Cuesta ${fmtPrecio(p.precio)} COP. El envío en Bogotá vale ${fmtPrecio(ENVIO_BOGOTA)} y es gratis en compras desde $35.000, por ejemplo si lo pides junto con una funda. También hacemos envíos a toda Colombia.` },
        { q: `¿Dónde consigo el vidrio para ${modelo} en Bogotá?`, a: 'En nuestra tienda del Centro Comercial Shangai, Local 1223, San Andresito de la 38. También puedes pedirlo por WhatsApp al +57 317 348 2040 y pagar contra entrega en Bogotá.' }
    ];
}

function contenidoVidrio(p) {
    const { modelo, pulgadas, frente } = p.vidrio;
    const tipos = p.variantes.filter(v => stockVariante(v) > 0).map(v => v.nombre);
    const specs = [
        ['Modelo', modelo], ['Pantalla', pulgadas + ' pulgadas'],
        ...(frente ? [['Frente del celular', frente === 'isla' ? 'Isla dinámica' : 'Muesca (notch)']] : []),
        ['Tipos disponibles', tipos.length ? listaY(tipos) : 'Agotado por ahora'],
        ['Precio', fmtPrecio(p.precio) + ' COP'], ['Pegamento', 'Completo'], ['Bordes', 'Redondeados']
    ].map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join('');
    return `
        <section class="prod-contenido">
            <h2>Datos del vidrio para ${esc(modelo)}</h2>
            <ul class="prod-specs">${specs}</ul>
            <p>Las fotos son de referencia: recibes el vidrio con la forma del ${esc(modelo)}.</p>
            <h2>Preguntas frecuentes</h2>
            <div class="prod-faq">${preguntasVidrio(p).map(x => `
                <details class="prod-faq-item"><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join('')}
            </div>
            <h2>Vidrios para otros modelos</h2>
            <div class="prod-refs-lista">${enlacesVidrios(p)}</div>
        </section>`;
}

// ---- Medicion: Google Analytics 4 + Meta Pixel (los mismos IDs de la pagina de inicio) ----
const TRACKING_HEAD = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-GS9JQP5RY7"></script>
<script>
window.dataLayer = window.dataLayer || [];
function gtag(){ dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-GS9JQP5RY7');
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '1745334873241709');
fbq('track', 'PageView');
function pixelTrack(n, d) { try { fbq('track', n, d || {}); } catch (e) {} try { gtag('event', n, d || {}); } catch (e) {} }
// Clic en cualquier enlace de WhatsApp = evento Contact (igual que en la pagina de inicio)
document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href*="wa.me"]'); if (a) pixelTrack('Contact', { page_path: location.pathname }); });
</script>`;

// ---- Generador de paginas ----
const PAGES = [];
const urls = [];

function bloqueJsonLd(obj) {
    return JSON.stringify(obj, null, 2);
}

// Preguntas frecuentes por producto (se muestran en la pagina y van en FAQPage para Google e IA)
function preguntasDe(p, modelosTxt) {
    if (p.vidrio) return preguntasVidrio(p);
    const nombre = p.nombre;
    return [
        {
            q: `¿El ${nombre} es compatible con mi celular?`,
            a: `Este producto está disponible para las siguientes referencias: ${modelosTxt}. Si tu modelo no aparece en la lista, escríbenos por WhatsApp al +57 317 348 2040 y te confirmamos la compatibilidad antes de comprar.`
        },
        {
            q: `¿Dónde puedo ver el ${nombre} en Bogotá?`,
            a: `Puedes verlo y comprarlo en persona en nuestra tienda física del Centro Comercial Shangai, Local 1223, San Andresito de la 38, Bogotá. Estamos abiertos todos los días y nuestro equipo te ayuda a elegir la referencia y el color correctos.`
        },
        {
            q: `¿Hacen envíos del ${nombre} a toda Colombia?`,
            a: `Sí. Hacemos envío el mismo día dentro de Bogotá, gratis en compras superiores a $35.000 COP, y envíos a todo el país. En Bogotá además puedes elegir pago contra entrega.`
        },
        {
            q: `¿Qué garantía tiene el ${nombre}?`,
            a: `Ofrecemos garantía de 60 días por defectos de fabricación en compras superiores a $30.000 COP. Si el producto llega con algún problema, contáctanos por WhatsApp y lo resolvemos sin complicaciones.`
        }
    ];
}

const modelosDe = (vars) => {
    const m = [...new Set(vars.map(v => String(v.nombre || '').trim()).filter(Boolean))];
    return m.length ? m.join(', ') : 'una presentación única';
};

// ---- Contenido HTML real y unico por producto (evita Thin Content) ----
function contenidoUnico(p, vars, precioActTexto, hayStock) {
    if (p.vidrio) return contenidoVidrio(p);
    const nombre = p.nombre;
    const categoria = p.categoria || 'Accesorios para celular';
    const corta = (p.corta || '').trim();
    const detalles = (p.detalles || '').trim();

    // Referencias y colores reales del producto (sin inventar datos)
    const modelos = [...new Set(vars.map(v => String(v.nombre || '').trim()).filter(Boolean))];
    const colores = [...new Set(vars.flatMap(v => (v.colores || []).map(c => String(c.nombre || '').trim())).filter(Boolean))];
    const modelosTxt = modelos.length ? modelos.join(', ') : 'una presentación única';
    const coloresTxt = colores.length ? colores.join(', ') : 'el color mostrado en las fotos';

    const specs = [
        ['Categoría', categoria],
        ['Referencias disponibles', modelosTxt],
        ['Colores disponibles', coloresTxt],
        ['Precio', precioActTexto + ' COP'],
        ['Disponibilidad', hayStock ? 'Disponible para entrega inmediata' : 'Agotado temporalmente — avisanos cuando llegue'],
        ['Punto de venta', 'Tienda física C.C. Shangai, Local 1223, Bogotá'],
        ['Entrega', 'Envío el mismo día en Bogotá y envíos a toda Colombia'],
        ['Pago', 'Contra entrega en Bogotá y pagos seguros en línea con Bold']
    ].map(([k, v]) => `<li><strong>${esc(k)}:</strong> ${esc(v)}</li>`).join('');

    const preguntas = preguntasDe(p, modelosTxt);
    const faqHtml = preguntas.map(x => `
        <details class="prod-faq-item">
            <summary>${esc(x.q)}</summary>
            <p>${esc(x.a)}</p>
        </details>`).join('');

    const garantiaTxt = `En Josep.mobile respaldamos cada compra: garantía de 60 días por defectos de fabricación en compras mayores a $30.000 COP. Atendemos en tienda física, Centro Comercial Shangai, Local 1223, Bogotá, y enviamos a todo Colombia con pago contra entrega en la ciudad.`;

    return `
        <section class="prod-contenido">
            <h2>Sobre el ${esc(nombre)}</h2>
            <p>${esc(corta)}</p>
            <p>Este ${esc(categoria.toLowerCase())} hace parte del catálogo de Josep.mobile, una tienda física y en línea de accesorios para celular en Bogotá. Lo encontrarás en el Centro Comercial Shangai, Local 1223, con atención personalizada todos los días. Si buscas ${esc(nombre)} en Bogotá, aquí puedes comprarlo con envío el mismo día o pago contra entrega.</p>

            <h2>Especificaciones y compatibilidad</h2>
            <ul class="prod-specs">${specs}</ul>

            <h2>Preguntas frecuentes sobre el ${esc(nombre)}</h2>
            <div class="prod-faq">${faqHtml}</div>

            <h2>Garantía, entrega y compra segura</h2>
            <p>${esc(garantiaTxt)}</p>
        </section>`;
}

function paginaProducto(p) {
    const slug = slugify(p.nombre);
    const url = `${BASE_URL}/seo/${slug}/`;
    const fotos = Array.isArray(p.fotos) ? p.fotos : [];
    const stock = stockTotal(p);
    const hayStock = stock > 0;
    const vars = p.variantes || [];
    const tipo = tipoDeVariantes(p);

    // Selector de referencia/color
    let refsHtml = '';
    if (p.id === VIDRIO_ID) {
        // Pagina general: cada modelo lleva a su propia pagina; los que no tienen pagina se piden por WhatsApp
        const sinPagina = vars.filter(v => stockVariante(v) > 0 && !VIDRIOS.some(x => x.vidrio.varId === v.id));
        refsHtml = `
            <div class="prod-refs">
                <h2>Elige tu modelo de celular</h2>
                <div class="prod-refs-lista">${enlacesVidrios()}${sinPagina.map(v => `<a href="https://wa.me/573173482040?text=${encodeURIComponent('Hola! Quiero el Vidrio 5D para ' + v.nombre)}" target="_blank" rel="noopener noreferrer">${esc(v.nombre)}</a>`).join('')}</div>
            </div>`;
    } else if (vars.length > 1) {
        const esColorSel = tipo === 'color';
        const botones = vars.map(v => {
            const st = stockVariante(v);
            const sel = st > 0 ? '' : ' disabled';
            return `<button type="button" class="prod-ref-btn" data-slug="${esc(slug)}" data-var="${esc(v.id)}" data-nombre="${esc(v.nombre)}" data-precio="${esc(fmtPrecio(precioVariante(p, v)))}" data-stock="${st}"${p.vidrio ? ` data-foto="/${esc(v.foto)}"` : ''}${sel}>${esc(v.nombre)}${st <= 0 ? ' (agotado)' : ''}</button>`;
        }).join('');
        refsHtml = `
            <div class="prod-refs">
                <h2>${p.vidrio ? 'Elige el tipo de vidrio' : esColorSel ? 'Elige tu color' : 'Elige tu referencia (modelo de celular)'}</h2>
                <div class="prod-refs-lista">${botones}</div>
            </div>`;
    }

    // Precio con descuento (tachado) + cuotas
    const precioAct = precioNum(p.precio);
    const precioAnt = precioNum(p.precioOriginal);
    const tieneDescuento = precioAnt > precioAct;
    const pctDesc = tieneDescuento ? Math.round(((precioAnt - precioAct) / precioAnt) * 100) : 0;
    const CUOTAS_MIN = { 3: 50000, 6: 150000, 12: 300000 };
    const cuotasDisp = [];
    [3, 6, 12].forEach(c => { if (precioAct >= CUOTAS_MIN[c]) cuotasDisp.push(c); });
    const mejorCuota = cuotasDisp.length ? cuotasDisp[cuotasDisp.length - 1] : 0;
    const precioHtml = tieneDescuento
        ? `<div class="modal-fila-precio">
                <span class="modal-antes">${esc(fmtPrecio(precioAnt))}</span>
                <span class="modal-ahora">${esc(fmtPrecio(precioAct))}</span>
                <span class="modal-pct">-${pctDesc}%</span>
            </div>`
        : `<div class="prod-precio" id="prod-precio">${esc(fmtPrecio(precioAct))}</div>`;
    const cuotasHtml = mejorCuota
        ? `<p class="modal-cuotas"><i class="fa-solid fa-credit-card" aria-hidden="true"></i>${mejorCuota} cuotas sin interés de ${esc(fmtPrecio(Math.ceil(precioAct / mejorCuota)))}</p>`
        : '';

    // Selector de color (2do nivel) si aplica
    let colorHtml = '';
    const conColores = vars.filter(v => Array.isArray(v.colores) && v.colores.length >= 2);
    if (conColores.length && p.id !== VIDRIO_ID) {
        const v0 = conColores[0];
        const sw = v0.colores.map(c => {
            const st = Number(c.stock) || 0;
            return `<button type="button" class="prod-ref-btn" data-color="${esc(c.id)}" data-var="${esc(v0.id)}" data-nombre="${esc(c.nombre)}" data-precio="${esc(fmtPrecio(precioColor(p, v0, c)))}" data-stock="${st}"${st <= 0 ? ' disabled' : ''}>${esc(c.nombre)}${st <= 0 ? ' (agotado)' : ''}</button>`;
        }).join('');
        colorHtml = `
            <div class="prod-refs">
                <h2>Elige tu color</h2>
                <div class="prod-refs-lista">${sw}</div>
            </div>`;
    }

    let relacionados = p.vidrio ? fundasPara(p.vidrio.modelo).slice(0, 4) : publicados
        .filter(x => x.id !== p.id && categoriaDe(x) === categoriaDe(p))
        .slice(0, 4);
    // Si la categoria tiene pocos productos, completar con otros del catalogo
    // para que ninguna ficha quede con menos de 3 enlaces internos.
    if (relacionados.length < 3) {
        const ids = new Set(relacionados.map(x => x.id));
        const extra = publicados.filter(x => x.id !== p.id && !ids.has(x.id)).slice(0, 4 - relacionados.length);
        relacionados = relacionados.concat(extra);
    }

    const otrosHtml = relacionados.length ? `
        <div class="prod-otros">
            <h2>Te puede interesar tambien</h2>
            <div class="prod-otros-lista">
                ${relacionados.map(r => `
                    <a href="/seo/${slugify(r.nombre)}/">
                        <img src="/${esc((r.fotos || [])[0] || 'logojosepmobile.jpeg')}" alt="${esc(r.nombre)}" loading="lazy">
                        <div><b>${esc(r.nombre)}</b><span>${esc(fmtPrecio(r.precio))}</span></div>
                    </a>`).join('')}
            </div>
        </div>` : '';

    // Titulo de maximo ~60 caracteres para que Google no lo corte
    let tituloSeo = (p.nombre + ' | Josep.mobile Bogotá').length <= 60 ? p.nombre + ' | Josep.mobile Bogotá' : p.nombre + ' | Josep.mobile';
    if (p.vidrio) tituloSeo = `Vidrio ${p.vidrio.modelo}: 5D y Antiespía | Josep.mobile`;
    // Descripcion de 120-160 caracteres: texto del producto + precio + envio
    let metaDesc = String(p.corta || p.nombre).replace(/\s+/g, ' ').trim();
    if (metaDesc.length < 120) metaDesc += ` Precio ${fmtPrecio(precioAct)} COP. Envío en Bogotá y a toda Colombia, pago contra entrega.`;
    if (metaDesc.length > 160) metaDesc = metaDesc.slice(0, 157).replace(/\s+\S*$/, '') + '...';
    const imagenPrincipal = fotos[0] ? `${BASE_URL}/${fotos[0]}` : `${BASE_URL}/logojosepmobile.jpeg`;

    const ld = {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": p.nombre,
        "description": p.corta || p.detalles || '',
        "image": fotos.map(f => `${BASE_URL}/${f}`),
        "sku": p.codigo || p.id,
        "brand": { "@type": "Brand", "name": "Josep.mobile" },
        "category": p.categoria || 'Accesorios para celular',
        "offers": {
            "@type": "Offer",
            "url": url,
            "priceCurrency": "COP",
            "price": precioNum(p.precio),
            "availability": hayStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            "itemCondition": "https://schema.org/NewCondition",
            "validFrom": new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "America/Bogota" }),
            "priceValidUntil": new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
            "seller": { "@type": "Organization", "name": "Josep Mobile", "url": BASE_URL + '/' },
            "hasMerchantReturnPolicy": DEVOLUCION_LD
        },
        "aggregateRating": undefined
    };
    delete ld.aggregateRating;
        // Bogota: gratis desde $35.000, $10.000 por debajo
    ld.offers.shippingDetails = envioLd(precioAct);

    const faqLd = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": preguntasDe(p, modelosDe(vars)).map(x => ({
            "@type": "Question",
            "name": x.q,
            "acceptedAnswer": { "@type": "Answer", "text": x.a }
        }))
    };
    // Precio de referencia (tachado) para los productos con descuento
    if (precioAnt > precioAct) {
        ld.offers.priceSpecification = {
            "@type": "PriceSpecification",
            "price": precioAnt,
            "priceCurrency": "COP",
            "valueAddedTaxIncluded": false
        };
    }

    const breadcrumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            { "@type": "ListItem", "position": 1, "name": "Inicio", "item": BASE_URL + '/' },
            (p.vidrio ? { "@type": "ListItem", "position": 2, "name": 'Vidrio 5D', "item": BASE_URL + '/seo/vidrio-5d/' } : { "@type": "ListItem", "position": 2, "name": 'Productos', "item": BASE_URL + '/#productos' }),
            { "@type": "ListItem", "position": 3, "name": p.nombre, "item": url }
        ]
    };

    return {
        slug,
        url,
        html: `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
${TRACKING_HEAD}
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="index, follow, max-image-preview:large">
<title>${esc(tituloSeo)}</title>
<meta name="description" content="${esc(metaDesc)}">
<meta name="keywords" content="${esc(p.nombre.toLowerCase())}, ${esc((p.categoria || 'accesorios celular').toLowerCase())}, Bogota, pago contra entrega, envio Colombia">
<link rel="icon" type="image/jpeg" href="/logojosepmobile.jpeg">
<link rel="canonical" href="${url}">
<link rel="stylesheet" href="/style.css?v=202612292000">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta property="og:type" content="product">
<meta property="og:site_name" content="Josep.mobile">
<meta property="og:title" content="${esc(p.nombre)} | Josep.mobile">
<meta property="og:description" content="${esc(metaDesc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${imagenPrincipal}">
<meta property="og:locale" content="es_CO">
<meta property="product:price:amount" content="${precioNum(p.precio)}">
<meta property="product:price:currency" content="COP">
<meta property="product:availability" content="${hayStock ? 'in stock' : 'out of stock'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(p.nombre)} | Josep.mobile">
<meta name="twitter:description" content="${esc(metaDesc)}">
<meta name="twitter:image" content="${imagenPrincipal}">
<script type="application/ld+json">
${bloqueJsonLd(ld)}
</script>
<script type="application/ld+json">
${bloqueJsonLd(breadcrumb)}
</script>
<script type="application/ld+json">
${bloqueJsonLd(faqLd)}
</script>
</head>
<body class="con-topbar">
<div class="topbar">
    <i class="fa-solid fa-truck-fast" aria-hidden="true"></i>Envio GRATIS en Bogota por compras superiores a $35.000
    <span class="topbar-sep">|</span>
    <i class="fa-solid fa-hand-holding-dollar" aria-hidden="true"></i>Pago contra entrega
</div>
<header class="header">
    <nav class="navbar">
        <a href="/" class="logo" aria-label="Josep.mobile - Inicio">
            <img src="/logojosepmobile.jpeg" alt="Logo Josep.mobile" class="logo-img">
            <span class="logo-text">Josep<span class="highlight">.mobile</span></span>
        </a>
        <ul class="nav-links">
            <li><a href="/#inicio">Inicio</a></li>
            <li><a href="/#productos">Productos</a></li>
            <li><a href="/#nosotros">Nosotros</a></li>
            <li><a href="/#contacto">Contacto</a></li>
        </ul>
        <div class="header-actions">
            <a href="https://www.instagram.com/josep.mobile/" target="_blank" rel="noopener noreferrer" class="btn-header-social btn-instagram" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
            <a href="https://wa.me/573173482040" target="_blank" rel="noopener noreferrer" class="btn-header-social btn-whatsapp-header" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>
            <a href="/#productos" class="cart-icon-container" aria-label="Ver catalogo"><i class="fa-solid fa-bag-shopping"></i></a>
        </div>
    </nav>
</header>
<main class="prod-page">
    <nav class="prod-breadcrumb" aria-label="Ruta de navegacion">
        <a href="/">Inicio</a> &rsaquo; ${p.vidrio ? '<a href="/seo/vidrio-5d/">Vidrio 5D</a>' : '<a href="/#productos">Productos</a>'} &rsaquo; ${esc(p.nombre)}
    </nav>
    <div class="prod-layout">
        <div class="prod-gallery">
            <img id="prod-img" src="${fotos[0] ? '/' + esc(fotos[0]) : '/logojosepmobile.jpeg'}" alt="${esc(p.nombre)}" width="800" height="800">
            ${fotos.length > 1 ? `<div class="prod-thumbs">${fotos.map((f, i) => `<img src="/${esc(f)}" alt="${esc(p.nombre)} vista ${i + 1}" data-src="/${esc(f)}" class="${i === 0 ? 'activa' : ''}" loading="lazy">`).join('')}</div>` : ''}
        </div>
        <div class="prod-info">
            <h1>${esc(p.nombre)}</h1>
            ${precioHtml}
            ${cuotasHtml}
            <div class="prod-stock ${hayStock ? 'disponible' : 'agotado'}">${hayStock ? 'Disponible para entrega inmediata' : 'Agotado - avisanos cuando llegue'}</div>
            ${refsHtml}
            ${colorHtml}
            <div class="prod-detalle">
                <h2>DETALLES DEL PRODUCTO</h2>
                <p>${esc(p.detalles || p.corta || '')}</p>
            </div>
            <div class="prod-acciones">
                ${hayStock ? `
                <a class="btn-card" id="btn-comprar" href="https://wa.me/573173482040?text=${encodeURIComponent('Hola! Quiero el ' + p.nombre + ' (' + fmtPrecio(p.precio) + ')')}" target="_blank" rel="noopener noreferrer" style="background:#25D366;color:#fff;">
                    <i class="fa-brands fa-whatsapp"></i> Comprar por WhatsApp
                </a>
                <a class="btn-card" href="/#productos" style="background:#2558D4;color:#fff;">
                    <i class="fa-solid fa-cart-plus"></i> Ver en el catalogo
                </a>` : `
                <a class="btn-card" href="https://wa.me/573173482040?text=${encodeURIComponent('Hola! Quisiera saber cuando llega el ' + p.nombre)}" target="_blank" rel="noopener noreferrer" style="background:#25D366;color:#fff;">
                    <i class="fa-brands fa-whatsapp"></i> Avisar cuando llegue
                </a>`}
            </div>
            <div class="confianza">
                <div class="confianza-item"><i class="fa-solid fa-hand-holding-dollar"></i><span>Pago contra entrega en Bogota</span></div>
                <div class="confianza-item"><i class="fa-solid fa-shield-halved"></i><span>Garantia por defectos de fabrica</span></div>
                <div class="confianza-item"><i class="fa-solid fa-truck-fast"></i><span>Despacho rapido desde Bogota</span></div>
            </div>
        </div>
    </div>
    ${contenidoUnico(p, vars, fmtPrecio(precioAct), hayStock)}
    ${otrosHtml}
</main>
<footer class="footer">
    <div class="footer-container">
        <p>&copy; ${new Date().getFullYear()} Josep.mobile &middot; C.C. Shangai, Local 1223 &middot; San Andresito de la 38, Bogota</p>
        <p><a href="/">Volver al catalogo</a> &middot; <a href="/#contacto">Contacto</a> &middot; <a href="/#nosotros">Nosotros</a></p>
        ${redesHtml()}
    </div>
</footer>
<script>
(function () {
    var img = document.getElementById('prod-img');
    document.querySelectorAll('.prod-thumbs img').forEach(function (t) {
        t.addEventListener('click', function () {
            img.src = t.getAttribute('data-src');
            document.querySelectorAll('.prod-thumbs img').forEach(function (o) { o.classList.remove('activa'); });
            t.classList.add('activa');
        });
    });
    // Selector de referencia / color: actualiza precio y enlace de WhatsApp
    var precioBase = ${precioNum(p.precio)};
    var nombreBase = ${JSON.stringify(p.nombre)};
    pixelTrack('ViewContent', { content_ids: [${JSON.stringify(String(p.id))}], content_name: nombreBase, value: precioBase, currency: 'COP' });
    var btn = document.getElementById('btn-comprar');
    function seleccionar(nombre, precio, url) {
        var el = document.getElementById('prod-precio');
        if (el) el.textContent = precio;
        if (btn && url) btn.href = url;
    }
    document.querySelectorAll('.prod-ref-btn').forEach(function (b) {
        b.addEventListener('click', function () {
            document.querySelectorAll('.prod-ref-btn').forEach(function (o) { o.classList.remove('activo'); });
            b.classList.add('activo');
            var nombre = b.getAttribute('data-nombre');
            var precio = b.getAttribute('data-precio');
            var stock = parseInt(b.getAttribute('data-stock') || '0', 10);
            if (b.getAttribute('data-foto')) img.src = b.getAttribute('data-foto');
            var stockEl = document.querySelector('.prod-stock');
            if (stockEl) {
                stockEl.textContent = stock > 0 ? 'Disponible para entrega inmediata' : 'Agotado - avisanos cuando llegue';
                stockEl.className = 'prod-stock ' + (stock > 0 ? 'disponible' : 'agotado');
            }
            seleccionar(nombre, precio, 'https://wa.me/573173482040?text=' + encodeURIComponent('Hola! Quiero el ' + nombreBase + ' - ' + nombre + ' (' + precio + ')'));
        });
    });
})();
</script>
</body>
</html>`
    };
}

// ---- Generar paginas de producto ----
for (const p of publicados.concat(VIDRIOS)) {
    const { slug, url, html } = paginaProducto(p);
    const dir = path.join(OUT, slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    PAGES.push({ slug, url });
    urls.push({ loc: url, changefreq: 'weekly', priority: stockTotal(p) > 0 ? '0.8' : '0.4', lastmod: new Date().toISOString().slice(0, 10), imgs: (p.fotos || []).map(f => `${BASE_URL}/${encodeURI(f)}`) });
}

fs.mkdirSync(OUT, { recursive: true });

// ---- Generar paginas de categoria ----
for (const cp of CAT_PAGINAS) {
    const items = publicados.filter(p => categoriaDe(p) === cp.cat);
    const url = `${BASE_URL}/${cp.slug}/`;
    const dir = path.join(WEB, cp.slug);
    fs.mkdirSync(dir, { recursive: true });

    const itemList = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": cp.titulo,
        "itemListElement": items.map((p, i) => ({
            "@type": "ListItem",
            "position": i + 1,
            "url": `${BASE_URL}/seo/${slugify(p.nombre)}/`,
            "name": p.nombre
        }))
    };

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
${TRACKING_HEAD}
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="index, follow, max-image-preview:large">
<title>${esc(cp.titulo)} | Josep.mobile</title>
<meta name="description" content="${esc(cp.desc)}">
<meta name="keywords" content="${esc(cp.titulo.toLowerCase())}, Bogota, Colombia, pago contra entrega">
<link rel="icon" type="image/jpeg" href="/logojosepmobile.jpeg">
<link rel="canonical" href="${url}">
<link rel="stylesheet" href="/style.css?v=202612292000">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Josep.mobile">
<meta property="og:title" content="${esc(cp.titulo)} | Josep.mobile">
<meta property="og:description" content="${esc(cp.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE_URL}/${esc((items[0] && (items[0].fotos || [])[0]) || 'logojosepmobile.jpeg')}">
<meta property="og:locale" content="es_CO">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(cp.titulo)} | Josep.mobile">
<meta name="twitter:description" content="${esc(cp.desc)}">
<meta name="twitter:image" content="${BASE_URL}/${esc((items[0] && (items[0].fotos || [])[0]) || 'logojosepmobile.jpeg')}">
<script type="application/ld+json">
${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        "name": cp.titulo,
        "description": cp.desc,
        "url": url,
        "isPartOf": { "@type": "WebSite", "name": "Josep.mobile", "url": BASE_URL + '/' }
    }, null, 2)}
</script>
<script type="application/ld+json">
${JSON.stringify(itemList, null, 2)}
</script>
<script type="application/ld+json">
${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": cp.faq.map(([q, a]) => ({ "@type": "Question", "name": q, "acceptedAnswer": { "@type": "Answer", "text": a } }))
    }, null, 2)}
</script>
</head>
<body class="con-topbar">
<div class="topbar">
    <i class="fa-solid fa-truck-fast"></i>Envio GRATIS en Bogota por compras superiores a $35.000
    <span class="topbar-sep">|</span>
    <i class="fa-solid fa-hand-holding-dollar"></i>Pago contra entrega
</div>
<header class="header">
    <nav class="navbar">
        <a href="/" class="logo"><img src="/logojosepmobile.jpeg" alt="Logo Josep.mobile" class="logo-img"><span class="logo-text">Josep<span class="highlight">.mobile</span></span></a>
        <ul class="nav-links">
            <li><a href="/#inicio">Inicio</a></li>
            <li><a href="/#productos">Productos</a></li>
            <li><a href="/#nosotros">Nosotros</a></li>
            <li><a href="/#contacto">Contacto</a></li>
        </ul>
        <div class="header-actions">
            <a href="https://www.instagram.com/josep.mobile/" target="_blank" rel="noopener noreferrer" class="btn-header-social btn-instagram" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
            <a href="https://wa.me/573173482040" target="_blank" rel="noopener noreferrer" class="btn-header-social btn-whatsapp-header" aria-label="WhatsApp"><i class="fa-brands fa-whatsapp"></i></a>
            <a href="/#productos" class="cart-icon-container" aria-label="Ver catalogo"><i class="fa-solid fa-bag-shopping"></i></a>
        </div>
    </nav>
</header>
<main class="products">
    <h1 class="section-title">${esc(cp.titulo)}</h1>
    <p style="text-align:center;color:#475569;max-width:760px;margin:0 auto 2rem;">${esc(cp.desc)}</p>
    <div class="product-grid">
        ${items.map(p => `
        <div class="product-card${stockTotal(p) > 0 ? '' : ' sin-stock'}">
            <a href="/seo/${slugify(p.nombre)}/" class="card-modal-trigger">
                <div class="product-image">
                    <img src="/${esc((p.fotos || [])[0] || 'logojosepmobile.jpeg')}" alt="${esc(p.nombre)}" loading="lazy">
                    ${stockTotal(p) > 0 ? '' : '<span class="agotado-badge">Agotado</span>'}
                </div>
                <div class="product-info">
                    <h3>${esc(p.nombre)}</h3>
                    <p class="short-desc" style="text-align:justify;">${esc(p.corta || '')}</p>
                    <span class="price">${esc(fmtPrecio(p.precio))}</span>
                    <span class="btn-card">Ver opciones de compra</span>
                </div>
            </a>
        </div>`).join('')}
    </div>
    <section class="prod-contenido">
        ${cp.guia.map(([h, t]) => `<h2>${esc(h)}</h2>
        <p>${esc(t)}</p>`).join('\n        ')}
        <h2>Preguntas frecuentes</h2>
        <div class="prod-faq">
            ${cp.faq.map(([q, a]) => `<details class="prod-faq-item"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n            ')}
        </div>
    </section>
</main>
<footer class="footer">
    <div class="footer-container">
        <p>&copy; ${new Date().getFullYear()} Josep.mobile &middot; Bogota, Colombia</p>
        <p><a href="/">Volver al catalogo</a> &middot; <a href="/#contacto">Contacto</a></p>
        <p>${CAT_PAGINAS.map(c => `<a href="/${c.slug}/">${esc(c.titulo)}</a>`).join(' &middot; ')}</p>
        ${redesHtml()}
    </div>
</footer>
</body>
</html>`;
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    urls.push({ loc: url, changefreq: 'weekly', priority: '0.9', lastmod: new Date().toISOString().slice(0, 10) });
}

// ---- sitemap.xml ----
const hoy = new Date().toISOString().slice(0, 10);
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
    <url>
        <loc>${BASE_URL}/</loc>
        <lastmod>${hoy}</lastmod>
        <changefreq>daily</changefreq>
        <priority>1.0</priority>
    </url>
${urls.map(u => `    <url>
        <loc>${u.loc}</loc>
        <lastmod>${u.lastmod}</lastmod>
        <changefreq>${u.changefreq}</changefreq>
        <priority>${u.priority}</priority>${(u.imgs || []).map(im => `
        <image:image><image:loc>${esc(im)}</image:loc></image:image>`).join('')}
    </url>`).join('\n')}
</urlset>`;
fs.writeFileSync(path.join(WEB, 'sitemap.xml'), sitemap, 'utf8');

// ---- robots.txt (rastreo permitido para motores de respuesta con IA) ----
const robots = `# robots.txt - Josep Mobile (https://josepmobile.com)

# Motores de respuesta con IA: se permite explícitamente el rastreo
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Perplexity-User
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Amazonbot
Allow: /

User-agent: meta-externalagent
Allow: /

User-agent: DuckAssistBot
Allow: /

User-agent: MistralAI-User
Allow: /

# Resto de rastreadores
User-agent: *
Allow: /
Disallow: /checkout/

Sitemap: ${BASE_URL}/sitemap.xml
# Resumen para IA: ${BASE_URL}/llms.txt
`;
fs.writeFileSync(path.join(WEB, 'robots.txt'), robots, 'utf8');

// ---- llms.txt: resumen del negocio + catalogo completo con precios (para ChatGPT, Claude, Perplexity, Gemini) ----
const LLMS = path.join(WEB, 'llms.txt');
const MARCA_LLMS = '## Catálogo completo (actualizado automáticamente)';
let llms = fs.existsSync(LLMS) ? fs.readFileSync(LLMS, 'utf8') : '# Josep Mobile\n';
if (llms.includes(MARCA_LLMS)) llms = llms.slice(0, llms.indexOf(MARCA_LLMS));
llms = llms.trimEnd() + '\n';
const lineaLlms = (p) => `- [${p.nombre}](${BASE_URL}/seo/${slugify(p.nombre)}/): ${fmtPrecio(p.precio)} COP · ${stockTotal(p) > 0 ? 'disponible' : 'agotado'}${p.corta ? ' · ' + String(p.corta).replace(/\s+/g, ' ').trim().slice(0, 140) : ''}`;
const grupos = CAT_PAGINAS.map(cp => ({ titulo: cp.titulo, items: publicados.filter(p => categoriaDe(p) === cp.cat) }));
grupos.push({ titulo: 'Otros accesorios (vidrios, smartwatches y más)', items: publicados.filter(p => !CAT_PAGINAS.some(cp => cp.cat === categoriaDe(p))) });
llms += `\n${MARCA_LLMS}\nÚltima actualización: ${hoy}. Precios en pesos colombianos (COP).\n` +
    grupos.filter(g => g.items.length).map(g => `\n### ${g.titulo}\n` + g.items.map(lineaLlms).join('\n')).join('\n') + '\n';
if (VIDRIOS.length) llms += `\n### Vidrios templados por modelo (5D o Antiespía)\n` + VIDRIOS.map(p => `- [${p.nombre}](${BASE_URL}/seo/${slugify(p.nombre)}/): ${fmtPrecio(p.precio)} COP · ${stockTotal(p) > 0 ? 'disponible' : 'agotado'}`).join('\n') + '\n';
fs.writeFileSync(LLMS, llms, 'utf8');

// ---- productos-google.xml: feed para Google Merchant Center (Shopping gratis). Google lo descarga solo cada dia ----
const cdata = (t) => '<![CDATA[' + String(t == null ? '' : t).replace(/]]>/g, ']]]]><![CDATA[>') + ']]>';
const urlImg = (f) => `${BASE_URL}/${encodeURI(f)}`;
const feedItems = publicados.concat(VIDRIOS).filter(p => precioNum(p.precio) > 0 && (p.fotos || []).length).map(p => {
    const fotos = p.fotos || [];
    const desc = String(p.detalles || p.corta || p.nombre).replace(/\s+/g, ' ').trim().slice(0, 4900);
    return `    <item>
      <g:id>${esc(p.codigo || p.id)}</g:id>
      <g:title>${cdata(String(p.nombre).slice(0, 150))}</g:title>
      <g:description>${cdata(desc)}</g:description>
      <g:link>${BASE_URL}/seo/${slugify(p.nombre)}/</g:link>
      <g:image_link>${esc(urlImg(fotos[0]))}</g:image_link>
${fotos.slice(1, 10).map(f => `      <g:additional_image_link>${esc(urlImg(f))}</g:additional_image_link>`).join('\n')}
      <g:availability>${stockTotal(p) > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${precioNum(p.precio)} COP</g:price>
      <g:condition>new</g:condition>
      <g:brand>Josep.mobile</g:brand>
      <g:identifier_exists>no</g:identifier_exists>
      <g:product_type>${cdata(p.categoria || 'Accesorios para celular')}</g:product_type>
    </item>`;
});
fs.writeFileSync(path.join(WEB, 'productos-google.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Josep Mobile - Catálogo</title>
    <link>${BASE_URL}/</link>
    <description>Accesorios para celular en Bogotá</description>
${feedItems.join('\n')}
  </channel>
</rss>
`, 'utf8');
console.log('productos-google.xml: ' + feedItems.length + ' productos');

// ---- index.html: lista de productos en HTML puro para que Google y las IA la lean (el catalogo normal se pinta con JS) ----
const INDEX = path.join(WEB, 'index.html');
const INI = '<!-- CATALOGO-SEO:INICIO -->', FIN = '<!-- CATALOGO-SEO:FIN -->';
let index = fs.readFileSync(INDEX, 'utf8');
if (index.includes(INI) && index.includes(FIN)) {
    const bloque = `${INI}
        <details class="footer-catalogo">
            <summary>Ver todos los productos (${publicados.length})</summary>
            <ul>
${publicados.map(p => `                <li><a href="/seo/${slugify(p.nombre)}/">${esc(p.nombre)}</a> <span>${esc(fmtPrecio(p.precio))}</span></li>`).join('\n')}
            </ul>
        </details>
        ${FIN}`;
    index = index.slice(0, index.indexOf(INI)) + bloque + index.slice(index.indexOf(FIN) + FIN.length);
    fs.writeFileSync(INDEX, index, 'utf8');
    console.log('index.html: lista de productos actualizada');
}

console.log('Paginas de producto generadas: ' + PAGES.length);
console.log('Paginas de categoria generadas: ' + CAT_PAGINAS.length);
console.log('URLs en sitemap.xml: ' + (urls.length + 1));
console.log('Carpeta: ' + OUT);
