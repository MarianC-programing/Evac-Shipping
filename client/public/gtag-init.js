// Inicializacion de Google Analytics. Vive en un archivo propio (y no inline en index.html)
// para que la Content-Security-Policy pueda prohibir scripts inline.
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '492882916'); // For revision
