// Avisa en pantalla si la app no llega a cargar
const estado = t => document.getElementById("estado").textContent = t;
// Si tarda demasiado o falla, se muestra el formulario con el aviso
const mostrarLogin = () => document.getElementById("login").classList.remove("cargando");
setTimeout(mostrarLogin, 8000);
addEventListener("error", e => mostrarLogin() || estado("Error al cargar: " + (e.message || "no se pudo descargar Firebase")), true);
document.getElementById("login").onsubmit = e => {
  e.preventDefault();
  estado("La app no cargó. Ábrela desde tu enlace de GitHub en Chrome, con internet. (versión 7)");
};

// Guarda la app en el celular para abrirla sin internet
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
