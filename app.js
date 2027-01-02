import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut, updatePassword, reauthenticateWithCredential, EmailAuthProvider, initializeAuth, inMemoryPersistence, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc, collection, query, orderBy, limit, onSnapshot, setDoc, updateDoc, writeBatch, increment, deleteField, FieldPath, where, getDocs } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const app = initializeApp({
  apiKey: "AIzaSyDQvqP8tfMiUzoF6uFqs82KZa66TZWFrX8",
  authDomain: "kiosco-6ce49.firebaseapp.com",
  projectId: "kiosco-6ce49",
  storageBucket: "kiosco-6ce49.firebasestorage.app",
  messagingSenderId: "344109171092",
  appId: "1:344109171092:web:15d173b5df1fc50bbccf81"
});
const auth = getAuth(app);
// Segunda conexión: permite crear usuarios sin cerrar tu sesión
let authAlta = null; // se crea solo al dar de alta un usuario
const DUENO = "tbi11UH9vqcj5OTEwMlAHI5Xeuu2";
const NOMBRES = {entradaAlmacen:"Entrada al almacén", entradaPunto:"Entrada al punto de venta", traslado:"Almacén → punto de venta"};
const lugar = () => yo && yo.rol === "admin" ? $("origen").value : "stock";
const hay = (n, donde = lugar()) => P()[n][donde] || 0;
let yo = null, datosActivos = [], fiados = [];
const cliente = v => v.cliente ? `\n👤 ${v.cliente.nombre} · ${v.cliente.tel}${v.cliente.dir ? " · " + v.cliente.dir : ""} · ID ${v.id}${v.cliente.ref ? " · ID transferencia: " + v.cliente.ref : ""}` : "";
const db = initializeFirestore(app, {localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()})});
const REF = doc(db, "kiosco", "datos");
const VENTAS = collection(db, "kiosco", "datos", "ventas");

const $ = id => document.getElementById(id);
// Ventanas propias: algunos visores bloquean alert() y confirm()
function preguntar(texto, soloAviso) {
  if ($("dlg").open) return Promise.resolve(false);
  $("msg").textContent = texto;
  $("no").hidden = !!soloAviso;
  $("dlg").returnValue = "";
  $("dlg").showModal();
  return new Promise(res => {
    $("si").onclick = () => $("dlg").close("si");
    $("no").onclick = () => $("dlg").close();
    $("dlg").onclose = () => res($("dlg").returnValue === "si");
  });
}
const aviso = texto => { preguntar(texto, true); };
const vacio = () => ({ganancias:{}, efectivo:{}, nombre:"Mi kiosco", productos:{}, dias:{}, ventas:[], total:0});
let datos = vacio(), carrito = {}, editando = null, listo = false, parar = [];
const P = () => datos.productos;
const dinero = n => "$" + n.toLocaleString("es-AR");
const fecha = () => new Date().toLocaleDateString("sv");
const titulo = n => n.charAt(0).toUpperCase() + n.slice(1);
const nombres = () => Object.keys(P()).sort();

const fallo = e => aviso("Error al guardar o leer en la nube: " + e.code);
const campo = n => new FieldPath("productos", n);
function subir(copia) {
  setDoc(REF, {productos:copia.productos, dias:copia.dias, total:copia.total, ganancias:copia.ganancias, efectivo:copia.efectivo, nombre:copia.nombre}).catch(fallo);
  copia.ventas.slice(-400).forEach((v, i) =>
    setDoc(doc(VENTAS, String(v.id || "copia" + i)), {...v, id:v.id || i}).catch(fallo));
}
function fila(id, texto, accion, bajo) {
  const b = document.createElement("button");
  b.className = "fila" + (bajo ? " bajo" : "");
  b.textContent = texto;
  b.onclick = accion;
  $(id).append(b);
}
function producto(id, n, accion) {
  const p = P()[n], q = id === "catalogo" ? hay(n) : p.stock;
  fila(id, `${titulo(n)} · ${dinero(p.precio)} · stock ${q}`, accion, q <= 5);
}
const suma = () => Object.entries(carrito).reduce((t, [n, c]) => t + P()[n].precio * c, 0);

function pintar() {
  for (const n of Object.keys(carrito)) if (!Object.hasOwn(P(), n)) delete carrito[n];
  ["catalogo","ticket","editar","borrar","ver","historial","mias"].forEach(id => $(id).textContent = "");
  const filtro = $("buscar").value.trim().toLowerCase();
  for (const n of nombres()) {
    const p = P()[n], cat = $("categoria").value;
    if ((!cat || p.categoria === cat) && [n, p.categoria, p.codigo].join(" ").toLowerCase().includes(filtro)) producto("catalogo", n, () => agregar(n));
    producto("editar", n, () => cargar(n));
    producto("borrar", n, () => eliminar(n));
    producto("ver", n, null);
  }
  for (const [n, c] of Object.entries(carrito))
    fila("ticket", `${c} x ${titulo(n)} · ${dinero(c * P()[n].precio)}`, () => {
      delete carrito[n];
      pintar();
    });
  [...datos.ventas].reverse().forEach(v => fila("historial",
    `${v.anulada ? "❌ ANULADA · " : ""}${v.hora} · ${dinero(v.monto)} · ${v.pago || ""} · ${v.vendedor || ""}\n` +
    (v.items || []).map(i => `${i.c} x ${titulo(i.n)}`).join(", ") + cliente(v), () => anular(v)));
  datos.ventas.filter(v => yo && v.uid === yo.uid).reverse().forEach(v => fila("mias",
    `${v.anulada ? "❌ ANULADA · " : ""}${v.hora} · ${dinero(v.monto)} · ${v.pago}\n` + v.items.map(i => `${i.c} x ${titulo(i.n)}`).join(", ") + cliente(v)));
  $("miTotal").textContent = "Total: " + dinero(datos.ventas.filter(v => !v.anulada).reduce((t, v) => t + v.monto, 0));
  const hoy = fecha(), vendido = datos.dias[hoy] || 0, efe = datos.efectivo[hoy] || 0;
  $("cierre").textContent = `Efectivo: ${dinero(efe)}\nTransferencia: ${dinero(vendido - efe - fiadoHoy())}\nFiado: ${dinero(fiadoHoy())}\nDeudas cobradas hoy en efectivo: ${dinero(cobrado(hoy, "efectivo"))}\nDeudas cobradas hoy por transferencia: ${dinero(cobrado(hoy, "transferencia"))}\nTotal: ${dinero(vendido)}\nGanancia del día: ${dinero(datos.ganancias[hoy] || 0)}\nGanancia acumulada: ${dinero(Object.values(datos.ganancias).reduce((a, b) => a + b, 0))}`;
  $("marca").textContent = datos.nombre;
  const elegida = $("categoria").value;
  $("categoria").replaceChildren(new Option("Todas las categorías", ""),
    ...[...new Set(Object.values(P()).map(p => p.categoria).filter(Boolean))].sort().map(c => new Option(c, c)));
  $("categoria").value = elegida;
  vuelto();
  pintarAlmacen();
  pintarInventario();
  $("total").textContent = dinero(suma());
  $("hoy").textContent = "Hoy " + dinero(datos.dias[fecha()] || 0);
  $("general").textContent = "Total vendido: " + dinero(datos.total);
}
function agregar(n) {
  const c = Number($("cantidad").value || 1);
  if (!Number.isInteger(c) || c < 1) return aviso("Escribe una cantidad entera, 1 o más");
  const quedan = hay(n) - (carrito[n] || 0);
  if (c > quedan) return aviso("Solo puedes agregar " + Math.max(quedan, 0) + " más");
  carrito[n] = (carrito[n] || 0) + c;
  $("cantidad").value = "";
  pintar();
}
// Nuevo: un solo lugar. Al modificar: se corrigen las dos existencias
function modoForm() {
  $("destino").hidden = !!editando;
  $("enAlmacen").hidden = !editando;
  $("stock").placeholder = editando ? "Cantidad en punto de venta" : "Cantidad";
}
function limpiar() {
  editando = null;
  $("destino").value = "";
  modoForm();
  ["nombre","precio","stock","enAlmacen","costo","cat","codigo"].forEach(id => $(id).value = "");
}
function cargar(n) {
  editando = n;
  modoForm();
  $("nombre").value = n;
  $("precio").value = P()[n].precio;
  $("stock").value = P()[n].stock;
  $("enAlmacen").value = P()[n].almacen || 0;
  $("costo").value = P()[n].costo || "";
  $("cat").value = P()[n].categoria || "";
  $("codigo").value = P()[n].codigo || "";
  $("nombre").scrollIntoView({block:"center"});
}
async function eliminar(n) {
  if (!await preguntar(`¿Eliminar ${titulo(n)}?`)) return;
  delete carrito[n];
  limpiar();
  updateDoc(REF, campo(n), deleteField()).catch(fallo);
}
$("cancelar").onclick = limpiar;
$("buscar").oninput = pintar;
$("guardar").onclick = () => {
  const n = $("nombre").value.trim().toLowerCase();
  const valores = [$("precio").value, $("stock").value];
  if (!n || !valores.every(v => /^\d+$/.test(v))) return aviso("Completa nombre, precio y stock (enteros)");
  if (n !== editando && Object.hasOwn(P(), n)) return aviso("Ese producto ya existe: tócalo en la lista para modificarlo");
  if (!listo) return aviso("Todavía se están cargando los datos");
  const destino = $("destino").value;
  if (!editando && !destino) return aviso("Elige dónde registrar el producto: almacén o punto de venta");
  const punto = editando || destino === "stock" ? +valores[1] : 0;
  const deposito = editando ? Number($("enAlmacen").value) || 0 : destino === "almacen" ? +valores[1] : 0;
  const cambios = [campo(n), {precio:+valores[0], stock:punto, almacen:deposito, costo:+$("costo").value || 0, categoria:$("cat").value.trim().toLowerCase(), codigo:$("codigo").value.trim()}];
  if (editando && editando !== n) { cambios.push(campo(editando), deleteField()); delete carrito[editando]; }
  if (!/^\d*$/.test($("enAlmacen").value)) return aviso("La cantidad en almacén debe ser un número entero");
  if (!editando) {
    const lote = writeBatch(db);
    [["entradaPunto", punto], ["entradaAlmacen", deposito]].forEach(([tipo, c], k) => {
      if (c > 0) anotar(lote, tipo, n, c, "Producto nuevo", k);
    });
    lote.commit().catch(fallo);
  }
  limpiar();
  updateDoc(REF, ...cambios).catch(fallo);
};
function vuelto() {
  const paga = +$("recibido").value;
  $("recibido").hidden = $("pago").value !== "efectivo";
  $("cNombre").hidden = $("cTel").hidden = $("pago").value === "efectivo";
  $("cRef").hidden = $("pago").value !== "transferencia";
  $("cDir").hidden = $("pago").value !== "fiado";
  $("vuelto").textContent = paga && !$("recibido").hidden ? (paga >= suma() ? "Vuelto: " + dinero(paga - suma()) : "Falta: " + dinero(suma() - paga)) : "";
}
// signo 1 registra la venta, -1 la anula
function mover(lote, v, signo) {
  const m = increment(signo * v.monto);
  const cambios = [new FieldPath("total"), m, new FieldPath("dias", v.dia), m,
    new FieldPath("ganancias", v.dia), increment(signo * v.ganancia)];
  if (v.pago === "efectivo") cambios.push(new FieldPath("efectivo", v.dia), m);
  v.items.forEach(i => {
    if (Object.hasOwn(P(), i.n)) cambios.push(new FieldPath("productos", i.n, i.origen || "stock"), increment(-signo * i.c));
  });
  lote.update(REF, ...cambios);
}
$("cobrar").onclick = async () => {
  const items = Object.entries(carrito).map(([n, c]) => ({n, c, precio:P()[n].precio, costo:P()[n].costo || 0, origen:lugar()}));
  if (!items.length) return;
  if (items.some(i => i.c > hay(i.n))) return aviso("Stock insuficiente, revisa el ticket");
  const monto = suma(), pago = $("pago").value, paga = +$("recibido").value;
  if (pago === "efectivo" && paga && paga < monto) return aviso("El dinero recibido no alcanza");
  let datosCliente = null;
  if (pago !== "efectivo") {
    datosCliente = {nombre:$("cNombre").value.trim(), tel:$("cTel").value.trim(), dir:pago === "fiado" ? $("cDir").value.trim() : "", ref:pago === "transferencia" ? $("cRef").value.trim() : ""};
    if (!datosCliente.nombre || datosCliente.tel.replace(/\D/g, "").length < 7) return aviso("Escribe el nombre y un número de celular válido del cliente");
  }
  if (pago === "transferencia" && !datosCliente.ref) return aviso("Escribe el ID de la transferencia que muestra la app de pagos");
  const cambio = pago === "efectivo" && paga ? `\nVuelto: ${dinero(paga - monto)}` : "";
  if (!await preguntar(`¿Cobrar ${dinero(monto)} (${pago})?${cambio}`)) return;
  const id = Date.now(), lote = writeBatch(db);
  const v = {id, cliente:datosCliente, uid:yo.uid, vendedor:yo.nombre, monto, pago, items, dia:fecha(), anulada:false,
    ganancia:items.reduce((t, i) => t + (i.costo ? (i.precio - i.costo) * i.c : 0), 0),
    hora:new Date().toLocaleString("es-AR", {dateStyle:"short", timeStyle:"short"})};
  mover(lote, v, 1);
  lote.set(doc(VENTAS, String(id)), v);
  carrito = {};
  ["recibido","cNombre","cTel","cDir","cRef"].forEach(k => $(k).value = "");
  $("pago").value = "efectivo";
  lote.commit().catch(fallo);
  aviso(`Venta registrada. ID de compra: ${id}`);
  pintar();
};
async function anular(v) {
  if (v.anulada) return;
  if (!v.items) return aviso("Las ventas antiguas no guardaron detalle y no se pueden anular");
  if (!await preguntar(`¿Anular la venta de ${dinero(v.monto)}? Se devuelve el stock.`)) return;
  const lote = writeBatch(db);
  mover(lote, v, -1);
  lote.update(doc(VENTAS, String(v.id)), {anulada:true});
  lote.commit().catch(fallo);
}
$("recibido").oninput = vuelto;
$("pago").onchange = vuelto;
$("categoria").onchange = pintar;
$("buscar").onkeydown = e => {
  const codigo = $("buscar").value.trim();
  const n = e.key === "Enter" && codigo && nombres().find(x => P()[x].codigo === codigo);
  if (n) { $("buscar").value = ""; agregar(n); }
};
$("renombrar").onclick = () => {
  const nombre = $("nombreKiosco").value.trim();
  if (nombre && listo) updateDoc(REF, {nombre}).catch(fallo);
};
$("exportar").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(datos)], {type:"application/json"}));
  a.download = `kiosco-${fecha()}.json`;
  a.click();
};
$("importar").onchange = async e => {
  const archivo = e.target.files[0];
  e.target.value = "";
  if (!archivo) return;
  try {
    const nuevo = JSON.parse(await archivo.text());
    if (!nuevo.productos) throw new Error();
    if (!await preguntar("Esto reemplaza los datos actuales. ¿Continuar?")) return;
    carrito = {}; limpiar();
    subir(Object.assign(vacio(), nuevo));
  } catch (err) { aviso("Ese archivo no es una copia válida"); }
};
estado("Lista para entrar (versión 7)");
$("login").onsubmit = e => {
  e.preventDefault();
  estado("Entrando…");
  signInWithEmailAndPassword(auth, $("correo").value.trim(), $("clave").value)
    .then(() => estado("Lista para entrar (versión 7)"))
    .catch(err => { estado("No se pudo entrar: " + err.code); aviso("No se pudo entrar: " + err.code); });
};
$("salir").onclick = () => signOut(auth);
function detener(lista) { lista.forEach(f => f()); lista.length = 0; }
function cerrarMenus() { $("menu").hidden = true; $("cuenta").hidden = true; }
function ir(pagina) {
  document.querySelectorAll("main details").forEach(d => d.open = d === pagina);
  $("inicio").hidden = !!pagina;
  cerrarMenus();
  scrollTo(0, 0);
}
function armarMenu() {
  $("menu").textContent = ""; $("accesos").textContent = "";
  fila("menu", "🏠 Inicio", () => ir(null));
  document.querySelectorAll("main details:not([hidden])").forEach(d => {
    const texto = d.querySelector("summary").textContent;
    fila("menu", texto, () => ir(d));
    fila("accesos", texto, () => ir(d));
  });
  document.querySelectorAll("#menu button, #accesos button").forEach(b => b.className = "");
  $("saludo").textContent = "Hola, " + yo.nombre;
  $("btnMenu").hidden = $("btnCuenta").hidden = false;
}
$("btnMenu").onclick = () => { $("cuenta").hidden = true; $("menu").hidden = !$("menu").hidden; };
$("btnCuenta").onclick = () => { $("menu").hidden = true; $("cuenta").hidden = !$("cuenta").hidden; };
document.querySelector("main").onclick = e => { if (!e.target.closest("#accesos")) cerrarMenus(); };
$("cambiarClave").onclick = () => {
  cerrarMenus();
  ["actual","nueva","repetir"].forEach(id => $(id).value = "");
  $("dlgClave").showModal();
};
$("noClave").onclick = () => $("dlgClave").close();
$("okClave").onclick = async () => {
  const actual = $("actual").value, nueva = $("nueva").value;
  $("dlgClave").close();
  if (nueva.length < 6 || nueva !== $("repetir").value) return aviso("La nueva contraseña debe tener 6 o más y coincidir en ambos campos");
  try {
    const u = auth.currentUser;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, actual));
    await updatePassword(u, nueva);
    aviso("Contraseña cambiada");
  } catch (e) { aviso("No se pudo cambiar: " + e.code); }
};

// Botón ✕ en cada ventana
document.querySelectorAll("main details").forEach(d => {
  const x = document.createElement("button");
  x.className = "cerrar"; x.textContent = "✕"; x.setAttribute("aria-label", "Cerrar");
  x.onclick = e => { e.stopPropagation(); limpiar(); ir(null); };
  d.append(x);
});

// Reportes
let informe = [];
const COLUMNAS = ["Fecha","Hora","N.º venta","Trabajador","Pago","Estado","Producto","Cantidad","Precio","Subtotal","Total venta","Ganancia venta","Cliente","Celular","Dirección","Deuda pagada","ID transferencia","Salió de"];
const marcaTiempo = t => new Date(t);
function elegidas() {
  const u = $("vendedor").value;
  return informe.filter(v => !u || (v.uid || "-") === u);
}
function filas() {
  return elegidas().flatMap(v => (v.items || [{n:"(sin detalle)", c:"", precio:""}]).map((i, k) => [
    marcaTiempo(v.id).toLocaleDateString("es-AR"), marcaTiempo(v.id).toLocaleTimeString("es-AR", {hour:"2-digit", minute:"2-digit"}),
    String(v.id), v.vendedor || "Sin registrar", v.pago || "", v.anulada ? "Anulada" : "Válida",
    titulo(i.n), i.c, i.precio, i.c === "" ? "" : i.c * i.precio,
    k ? "" : v.monto, k ? "" : (v.ganancia || 0),
    v.cliente?.nombre || "", v.cliente?.tel || "", v.cliente?.dir || "", v.pago !== "fiado" ? "" : v.diaPago ? `${v.diaPago} (${v.pagadoCon})` : "Pendiente", v.cliente?.ref || "", i.origen === "almacen" ? "Almacén" : "Punto de venta"]));
}
function resumenInforme() {
  const ok = elegidas().filter(v => !v.anulada);
  const suma = (l, campo) => l.reduce((t, v) => t + (v[campo] || 0), 0);
  const efe = suma(ok.filter(v => v.pago === "efectivo"), "monto");
  return [`Ventas válidas: ${ok.length}`, `Total: ${dinero(suma(ok, "monto"))}`, `Efectivo: ${dinero(efe)}`,
    `Transferencia: ${dinero(suma(ok.filter(v => v.pago === "transferencia"), "monto"))}`,
    `Fiado: ${dinero(suma(ok.filter(v => v.pago === "fiado"), "monto"))}`, `Ganancia: ${dinero(suma(ok, "ganancia"))}`];
}
const encabezado = () => `${datos.nombre} · Estado de ventas ${$("rTotales").dataset.periodo} · ${$("vendedor").selectedOptions[0].text}`;
function mostrarInforme() {
  $("rLista").textContent = "";
  $("rTotales").textContent = resumenInforme().join("\n");
  elegidas().forEach(v => fila("rLista",
    `${v.anulada ? "❌ ANULADA · " : ""}${marcaTiempo(v.id).toLocaleDateString("es-AR")} ${v.hora.split(" ").pop()} · ${dinero(v.monto)} · ${v.pago || ""} · ${v.vendedor || "Sin registrar"}\n` +
    (v.items || []).map(i => `${i.c} x ${titulo(i.n)} (${dinero(i.precio)})`).join(", ") + cliente(v), null));
}
function borrarInforme() {
  informe = []; $("rLista").textContent = ""; $("rTotales").textContent = ""; $("rTotales").dataset.periodo = "";
}
$("tipo").onchange = () => {
  const t = $("tipo").value;
  $("desde").parentElement.hidden = t === "mes";
  $("mes").hidden = t !== "mes";
  $("lHasta").hidden = t !== "rango";
  borrarInforme();
};
["desde","hasta","mes"].forEach(id => $(id).onchange = borrarInforme);
$("consultar").onclick = async () => {
  const t = $("tipo").value;
  let a, b;
  if (t === "mes") {
    if (!$("mes").value) return aviso("Elige el mes");
    a = new Date($("mes").value + "-01T00:00");
    b = new Date(a.getFullYear(), a.getMonth() + 1, 1);
  } else {
    const fin = t === "rango" ? $("hasta").value : $("desde").value;
    if (!$("desde").value || !fin) return aviso("Elige las fechas");
    a = new Date($("desde").value + "T00:00");
    b = new Date(fin + "T00:00"); b.setDate(b.getDate() + 1);
    if (b <= a) return aviso("La fecha final es anterior a la inicial");
  }
  try {
    const snap = await getDocs(query(VENTAS, where("id", ">=", a.getTime()), where("id", "<", b.getTime()), orderBy("id")));
    informe = snap.docs.map(x => x.data());
    const ultimo = new Date(b - 1).toLocaleDateString("es-AR");
    $("rTotales").dataset.periodo = a.toLocaleDateString("es-AR") === ultimo ? ultimo : `${a.toLocaleDateString("es-AR")} al ${ultimo}`;
    const gente = new Map(informe.map(v => [v.uid || "-", v.vendedor || "Sin registrar"]));
    $("vendedor").replaceChildren(new Option("Todos los trabajadores", ""), ...[...gente].map(([uid, n]) => new Option(n, uid)));
    mostrarInforme();
    if (!informe.length) aviso("No hay ventas en esas fechas");
  } catch (e) { fallo(e); }
};
$("vendedor").onchange = mostrarInforme;

const CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
const cargados = {};
const cargar_js = url => cargados[url] ||= new Promise((res, rej) => {
  const e = document.createElement("script");
  e.src = url.startsWith("https:") ? url : CDN + url; e.onload = res;
  e.onerror = () => { delete cargados[url]; e.remove(); rej(); };
  document.head.append(e);
});
const archivo = ext => `ventas-${$("rTotales").dataset.periodo.replace(/[^0-9]+/g, "-")}.${ext}`;
const hayDatos = () => elegidas().length || (aviso("Primero toca Ver ventas"), false);
$("excel").onclick = async () => {
  if (!hayDatos()) return;
  try {
    await cargar_js("xlsx/0.18.5/xlsx.full.min.js");
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([[encabezado()], [], COLUMNAS, ...filas(), [], ...resumenInforme().map(t => [t])]), "Ventas");
    XLSX.writeFile(libro, archivo("xlsx"));
  } catch (e) { aviso("No se pudo crear el Excel. Revisa tu internet."); }
};
$("pdf").onclick = async () => {
  if (!hayDatos()) return;
  try {
    await cargar_js("jspdf/2.5.1/jspdf.umd.min.js");
    await cargar_js("jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js");
    const pdf = new jspdf.jsPDF({orientation:"landscape"});
    pdf.text(encabezado(), 14, 12);
    pdf.autoTable({head:[COLUMNAS], body:filas(), startY:18, styles:{fontSize:7}});
    pdf.autoTable({body:resumenInforme().map(t => [t])});
    pdf.save(archivo("pdf"));
  } catch (e) { aviso("No se pudo crear el PDF. Revisa tu internet."); }
};
$("imprimir").onclick = () => {
  if (!hayDatos()) return;
  const nodo = (tag, texto) => { const e = document.createElement(tag); e.textContent = texto; return e; };
  const tabla = document.createElement("table");
  [COLUMNAS, ...filas()].forEach((f, k) => {
    const tr = tabla.insertRow();
    f.forEach(x => tr.append(nodo(k ? "td" : "th", x)));
  });
  $("informe").replaceChildren(nodo("h2", encabezado()), tabla, ...resumenInforme().map(t => nodo("p", t)));
  print();
};

// Fiado
const sumar = l => l.reduce((t, v) => t + v.monto, 0);
const fiadoHoy = () => sumar(fiados.filter(v => !v.anulada && v.dia === fecha()));
const cobrado = (dia, medio) => sumar(fiados.filter(v => !v.anulada && v.diaPago === dia && v.pagadoCon === medio));
function pintarDeudas() {
  $("deudas").textContent = "";
  const deben = fiados.filter(v => !v.anulada && !v.diaPago).sort((a, b) => a.id - b.id);
  $("dTotal").textContent = "Te deben: " + dinero(sumar(deben));
  deben.forEach(v => fila("deudas", `${v.hora} · ${dinero(v.monto)}${cliente(v)}\n` + v.items.map(i => `${i.c} x ${titulo(i.n)}`).join(", "), () => pagar(v)));
}
async function pagar(v) {
  const medio = $("cobroCon").value;
  if (!await preguntar(`¿${v.cliente.nombre} pagó ${dinero(v.monto)} en ${medio}?`)) return;
  updateDoc(doc(VENTAS, String(v.id)), {diaPago:fecha(), pagadoCon:medio}).catch(fallo);
}

// Estado de conexión y de datos por enviar
const pendientes = {datos:false, ventas:false};
function estadoRed() {
  const falta = pendientes.datos || pendientes.ventas;
  $("red").hidden = !yo;
  $("red").textContent = !navigator.onLine ? "🔴 Sin internet" + (falta ? " · hay datos por enviar" : " · puedes seguir vendiendo")
    : falta ? "🟡 Enviando datos… no borres los datos del navegador" : "🟢 Sin envíos pendientes";
}
addEventListener("online", estadoRed);
addEventListener("offline", estadoRed);

// Almacén
function anotar(lote, tipo, n, cantidad, nota, k = 0) {
  const id = Date.now() + k;
  lote.set(doc(db, "kiosco", "datos", "movimientos", String(id)), {id, tipo, producto:n, cantidad, nota, usuario:yo.nombre});
}
function pintarAlmacen() {
  const elegido = $("mProducto").value;
  $("mProducto").replaceChildren(new Option("Elige un producto", ""), ...nombres().map(n => new Option(titulo(n), n)));
  $("mProducto").value = elegido;
  $("existencias").textContent = "";
  nombres().forEach(n => fila("existencias", `${titulo(n)} · almacén ${hay(n, "almacen")} · punto de venta ${hay(n, "stock")}`, () => $("mProducto").value = n));
}
$("mover").onclick = () => {
  const n = $("mProducto").value, c = Number($("mCantidad").value), tipo = $("mTipo").value;
  if (!n || !Number.isInteger(c) || c < 1) return aviso("Elige el producto y una cantidad entera");
  if (tipo === "traslado" && c > hay(n, "almacen")) return aviso("En el almacén solo hay " + hay(n, "almacen"));
  const cambios = [];
  if (tipo !== "entradaAlmacen") cambios.push(new FieldPath("productos", n, "stock"), increment(c));
  if (tipo !== "entradaPunto") cambios.push(new FieldPath("productos", n, "almacen"), increment(tipo === "traslado" ? -c : c));
  const lote = writeBatch(db);
  lote.update(REF, ...cambios);
  anotar(lote, tipo, n, c, $("mNota").value.trim());
  $("mCantidad").value = $("mNota").value = "";
  lote.commit().catch(fallo);
  aviso("Movimiento registrado");
};
$("origen").onchange = () => { carrito = {}; pintar(); };

// Inventario valorizado
const COL_INV = ["Producto","Categoría","Almacén","Punto de venta","Total","Costo unit.","Precio unit.","Valor al costo","Valor de venta","Ganancia posible"];
function inventario() {
  return nombres().map(n => {
    const p = P()[n], a = p.almacen || 0, v = p.stock || 0, t = a + v, c = p.costo || 0;
    return [titulo(n), p.categoria || "", a, v, t, c || "Sin costo", p.precio, c ? c * t : "", p.precio * t, c ? (p.precio - c) * t : ""];
  });
}
function totalesInventario() {
  const l = inventario(), s = k => l.reduce((t, x) => t + (Number(x[k]) || 0), 0);
  const venta = (k) => dinero(nombres().reduce((t, n) => t + P()[n].precio * hay(n, k), 0));
  const sinCosto = nombres().filter(n => !P()[n].costo).length;
  return [`Productos: ${l.length}`, `Unidades en almacén: ${s(2)}`, `Unidades en punto de venta: ${s(3)}`,
    `Valor de venta en almacén: ${venta("almacen")}`, `Valor de venta en punto de venta: ${venta("stock")}`,
    `Valor de venta total: ${dinero(s(8))}`, `Valor al costo: ${dinero(s(7))}`, `Ganancia posible: ${dinero(s(9))}`,
    ...(sinCosto ? [`${sinCosto} producto(s) sin costo: no entran en el valor al costo ni en la ganancia`] : [])];
}
function pintarInventario() {
  $("iTotales").textContent = totalesInventario().join("\n");
  $("iLista").textContent = "";
  inventario().forEach(x => fila("iLista",
    `${x[0]}\nAlmacén ${x[2]} · Punto de venta ${x[3]} · Total ${x[4]}\nPrecio ${dinero(x[6])} · Valor de venta ${dinero(x[8])}${x[7] === "" ? " · sin costo" : " · Valor al costo " + dinero(x[7])}`));
}
const tituloInv = () => `${datos.nombre} · Inventario al ${new Date().toLocaleString("es-AR")}`;
const hayProductos = () => nombres().length || (aviso("No hay productos"), false);
$("iExcel").onclick = async () => {
  if (!hayProductos()) return;
  try {
    await cargar_js("xlsx/0.18.5/xlsx.full.min.js");
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet([[tituloInv()], [], COL_INV, ...inventario(), [], ...totalesInventario().map(t => [t])]), "Inventario");
    XLSX.writeFile(libro, `inventario-${fecha()}.xlsx`);
  } catch (e) { aviso("No se pudo crear el Excel. Revisa tu internet."); }
};
$("iPdf").onclick = async () => {
  if (!hayProductos()) return;
  try {
    await cargar_js("jspdf/2.5.1/jspdf.umd.min.js");
    await cargar_js("jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js");
    const pdf = new jspdf.jsPDF({orientation:"landscape"});
    pdf.text(tituloInv(), 14, 12);
    pdf.autoTable({head:[COL_INV], body:inventario(), startY:18, styles:{fontSize:8}});
    pdf.autoTable({body:totalesInventario().map(t => [t])});
    pdf.save(`inventario-${fecha()}.pdf`);
  } catch (e) { aviso("No se pudo crear el PDF. Revisa tu internet."); }
};
$("iImprimir").onclick = () => {
  if (!hayProductos()) return;
  const nodo = (tag, texto) => { const e = document.createElement(tag); e.textContent = texto; return e; };
  const tabla = document.createElement("table");
  [COL_INV, ...inventario()].forEach((x, k) => {
    const tr = tabla.insertRow();
    x.forEach(y => tr.append(nodo(k ? "td" : "th", y)));
  });
  $("informe").replaceChildren(nodo("h2", tituloInv()), tabla, ...totalesInventario().map(t => nodo("p", t)));
  print();
};

// Carga inicial desde Excel: primero se revisa todo, luego se guarda
const informar = t => $("cargaInfo").textContent = t;
function leerFilas(filas) {
  const nuevos = new Map(), errores = [], repetidos = new Set();
  const entero = x => /^\d+$/.test(String(x).trim());
  filas.forEach((f, k) => {
    const txt = c => String(f[c] ?? "").trim();
    if (!Object.values(f).some(x => String(x).trim())) return;
    const n = txt("Nombre").toLowerCase(), lugarTxt = txt("Lugar").toLowerCase();
    const donde = lugarTxt.startsWith("punto") ? "stock" : /^almac[eé]n$/.test(lugarTxt) ? "almacen" : "";
    if (!n || n.startsWith("__") || !entero(txt("Precio de venta")) || !entero(txt("Cantidad")) || !donde || (txt("Costo") && !entero(txt("Costo"))))
      return errores.push("Fila " + (k + 2) + ": revisa nombre, precio, costo, lugar y cantidad");
    if (Object.hasOwn(P(), n)) return repetidos.add(n);
    const p = nuevos.get(n) || {precio:+txt("Precio de venta"), costo:+txt("Costo"), categoria:txt("Categoría").toLowerCase(), codigo:txt("Código de barras"), stock:0, almacen:0};
    if (p.precio !== +txt("Precio de venta")) return errores.push("Fila " + (k + 2) + ": el mismo producto tiene otro precio");
    p[donde] += +txt("Cantidad");
    nuevos.set(n, p);
  });
  return {nuevos:[...nuevos], errores, repetidos:repetidos.size};
}
$("carga").onchange = async e => {
  const elegido = e.target.files[0];
  e.target.value = "";
  if (!elegido) return;
  if (!listo) return aviso("Todavía se están cargando los datos");
  informar("Leyendo el archivo…");
  let filas;
  try {
    await cargar_js("https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js");
    const hoja = XLSX.read(await elegido.arrayBuffer()).Sheets.Productos;
    filas = XLSX.utils.sheet_to_json(hoja, {defval:""});
  } catch (err) { return informar("No se pudo leer. Usa la plantilla (hoja Productos) y revisa tu internet."); }
  const {nuevos, errores, repetidos} = leerFilas(filas);
  if (errores.length) return informar("No se importó nada. Corrige:\n" + errores.slice(0, 15).join("\n"));
  if (!nuevos.length) return informar(`No hay productos nuevos. Ya existían: ${repetidos}`);
  if (!await preguntar(`¿Importar ${nuevos.length} productos? ${repetidos} ya existían y no se cambian.`)) return informar("");
  for (let a = 0; a < nuevos.length; a += 150) {
    const lote = writeBatch(db), cambios = [];
    nuevos.slice(a, a + 150).forEach(([n, p], k) => {
      cambios.push(campo(n), p);
      if (p.stock) anotar(lote, "entradaPunto", n, p.stock, "Carga inicial", (a + k) * 2);
      if (p.almacen) anotar(lote, "entradaAlmacen", n, p.almacen, "Carga inicial", (a + k) * 2 + 1);
    });
    lote.update(REF, ...cambios);
    lote.commit().catch(fallo);
  }
  informar(`Se importaron ${nuevos.length} productos.`);
};

function entrar(usuario) {
  const admin = yo.rol === "admin";
  document.querySelector("main").hidden = false;
  document.querySelectorAll(".admin").forEach(e => e.hidden = !admin);
  document.querySelectorAll(".dep").forEach(e => e.hidden = admin);
  armarMenu();
  ir(null);
  $("quien").textContent = `${yo.nombre} · ${admin ? "Administrador" : "Dependiente"}`;
  let creando = false;
  datosActivos.push(onSnapshot(REF, {includeMetadataChanges:true}, snap => {
    pendientes.datos = snap.metadata.hasPendingWrites; estadoRed();
    if (snap.exists()) {
      listo = true;
      Object.assign(datos, snap.data());
      pintar();
    } else if (admin && !snap.metadata.fromCache && !creando) {
      creando = true;
      let local = {};
      try { local = JSON.parse(localStorage.getItem("kiosco") || "{}"); } catch (e) {}
      subir(Object.assign(vacio(), local));
    }
  }, fallo));
  const consulta = admin ? query(VENTAS, orderBy("id", "desc"), limit(50))
    : query(VENTAS, where("uid", "==", usuario.uid), where("dia", "==", fecha()));
  datosActivos.push(onSnapshot(consulta, {includeMetadataChanges:true}, snap => {
    pendientes.ventas = snap.metadata.hasPendingWrites; estadoRed();
    datos.ventas = snap.docs.map(d => d.data()).sort((a, b) => a.id - b.id);
    pintar();
  }, fallo));
  if (admin) datosActivos.push(onSnapshot(query(VENTAS, where("pago", "==", "fiado")), snap => {
    fiados = snap.docs.map(d => d.data());
    pintarDeudas(); pintar();
  }, fallo));
  if (admin) datosActivos.push(onSnapshot(query(collection(db, "kiosco", "datos", "movimientos"), orderBy("id", "desc"), limit(50)), snap => {
    $("movimientos").textContent = "";
    snap.docs.forEach(d => {
      const m = d.data();
      fila("movimientos", `${new Date(m.id).toLocaleString("es-AR")} · ${NOMBRES[m.tipo]}\n${m.cantidad} x ${titulo(m.producto)} · ${m.usuario}${m.nota ? " · " + m.nota : ""}`);
    });
  }, fallo));
  if (admin) datosActivos.push(onSnapshot(collection(db, "usuarios"), snap => {
    $("usuarios").textContent = "";
    snap.docs.forEach(d => {
      const u = d.data();
      fila("usuarios", `${u.nombre} · ${u.correo} · ${u.rol}`, () => acceso(d.id, u), u.rol === "inactivo");
    });
  }, fallo));
}
async function acceso(uid, u) {
  if (uid === yo.uid) return aviso("No puedes cambiar tu propio acceso");
  const rol = u.rol === "inactivo" ? $("uRol").value : "inactivo";
  if (!await preguntar(rol === "inactivo" ? `¿Quitar el acceso a ${u.nombre}?` : `¿Devolver el acceso a ${u.nombre} como ${rol}?`)) return;
  updateDoc(doc(db, "usuarios", uid), {rol}).catch(fallo);
}
$("crear").onclick = async () => {
  const nombre = $("uNombre").value.trim(), correo = $("uCorreo").value.trim(), clave = $("uClave").value;
  if (!nombre || !correo || clave.length < 6) return aviso("Completa nombre, correo y una contraseña de 6 o más");
  if (!navigator.onLine) return aviso("Necesitas internet para crear usuarios");
  $("crear").disabled = true;
  try {
    authAlta ||= initializeAuth(initializeApp(app.options, "alta"), {persistence:inMemoryPersistence});
    const cred = await createUserWithEmailAndPassword(authAlta, correo, clave);
    await setDoc(doc(db, "usuarios", cred.user.uid), {nombre, correo, rol:$("uRol").value});
    await signOut(authAlta);
    ["uNombre","uCorreo","uClave"].forEach(id => $(id).value = "");
    aviso("Usuario creado");
  } catch (e) { aviso("No se pudo crear: " + e.code); }
  $("crear").disabled = false;
};
let pararPerfil = [];
onAuthStateChanged(auth, usuario => {
  detener(datosActivos); detener(pararPerfil);
  yo = null; listo = false; datos = vacio(); carrito = {};
  mostrarLogin();
  $("login").hidden = !!usuario;
  document.querySelector("main").hidden = true;
  borrarInforme(); $("informe").textContent = ""; $("movimientos").textContent = ""; $("origen").value = "stock"; pendientes.datos = pendientes.ventas = false; estadoRed(); fiados = []; pintarDeudas();
  $("btnMenu").hidden = $("btnCuenta").hidden = true;
  cerrarMenus();
  $("clave").value = "";
  pintar();
  if (!usuario) return;
  if (usuario.uid === DUENO) {
    yo = {uid:usuario.uid, nombre:"Dueño", rol:"admin"};
    return entrar(usuario);
  }
  pararPerfil.push(onSnapshot(doc(db, "usuarios", usuario.uid), snap => {
    detener(datosActivos);
    const u = snap.data();
    if (!u || u.rol === "inactivo") {
      if (snap.metadata.fromCache) return;
      aviso("Tu usuario no tiene acceso");
      return signOut(auth);
    }
    yo = {uid:usuario.uid, nombre:u.nombre, rol:u.rol};
    datos = vacio(); carrito = {};
    entrar(usuario);
  }, fallo));
});
