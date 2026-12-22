# Sobre Digital para Steyci 💌

Proyecto web separado en carpetas para editarlo cómodamente en **Visual Studio Code**.

## Estructura de carpetas

```text
sobre-digital-steyci/
├── index.html              # Estructura principal y vista previa de WhatsApp (Open Graph)
├── img/
│   ├── steyci.jpg          # Foto de Steyci optimizada para la Polaroid
│   └── og-preview.jpg      # Tarjeta de vista previa al compartir el enlace
├── css/
│   ├── base.css            # Variables de color, fuentes y fondos animados
│   ├── intro-sobre.css     # Intro 3D (4s), rosas 3D (2s) y sobre cerrado
│   ├── carta-polaroid.css  # Carta editorial 2D plana y Polaroid inclinada
│   ├── detalles.css        # "4 cosas que me gustan de ti", barra inferior y Lightbox
│   └── oso.css             # Modal del oso 3D articulado a pantalla completa
└── js/
    ├── config.js           # Textos, ruta de la foto y 4 frases en un solo archivo
    ├── petalos.js          # Lluvia continua de pétalos de rosa en Canvas 2D
    ├── escena-intro.js     # Intro cinematográfica 3D (4s) + respaldo Canvas 2D
    ├── escena-rosas.js     # Floración de rosas 3D (2s) + respaldo Canvas 2D
    ├── escena-oso.js       # Oso 3D articulado con abrazo real + respaldo SVG
    ├── ui-detalles.js      # Mazo, cuadrícula, swipe y Lightbox
    └── app.js              # Coordinador principal (mantiene 1 solo WebGL activo)
```

## Cómo probarlo en tu computadora
- Puedes hacer **doble clic en `index.html`** (no usa módulos ES, así que abre directo en el navegador sin errores de CORS).
- O en **Visual Studio Code**, ábrelo con la extensión **Live Server**.

## Cómo cambiar textos o la foto
- Textos, mensaje, P.D. y las 4 frases: edita únicamente **`js/config.js`**.
- Foto de la Polaroid: reemplaza **`img/steyci.jpg`** manteniendo ese mismo nombre (o actualiza `rutaFoto` en `js/config.js`).

## Cómo publicarlo gratis para enviarlo por WhatsApp
1. Sube la carpeta **`sobre-digital-steyci`** completa (no solo `index.html`) a **Netlify** (`app.netlify.com/drop`), **Vercel** o **GitHub Pages**.
2. Una vez tengas tu enlace real (por ejemplo `https://para-steyci.netlify.app`), abre `index.html` y cambia `https://TU-DOMINIO.com/img/og-preview.jpg` por tu enlace real para que la tarjeta de vista previa aparezca en WhatsApp.
