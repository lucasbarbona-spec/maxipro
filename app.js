let productos = [];
let carrito = [];
let currentUser = null;

document.addEventListener('DOMContentLoaded', () => setupLogin());

async function setupLogin() {
  const form = document.getElementById('formLogin');
  if (!form) return;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const u = document.getElementById('userInput').value;
    const p = document.getElementById('passInput').value;
    const users = await window.api.getUsers();
    if (users.length === 0 && u === 'admin' && p === 'admin') {
      const adminDefault = { user: 'admin', pass: 'admin', role: 'admin' };
      await window.api.saveUser(adminDefault);
      iniciarApp(adminDefault);
    } else {
      const found = users.find(x => x.user === u && x.pass === p);
      if (found) iniciarApp(found);
      else Swal.fire('Error', 'Credenciales incorrectas', 'error');
    }
  };
}

async function iniciarApp(user) {
  currentUser = user;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');
  document.getElementById('userNameDisplay').innerText = `Usuario: ${user.user}`;

  if (user.role !== 'admin') {
    document.querySelectorAll('.admin-only').forEach(el => el.classList.add('hidden'));
  } else {
    document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'));
  }
  await cargarTodo();
  setupEventListeners();
}

async function cargarTodo() {
  productos = await window.api.getAllProducts();
  renderProductos();
  actualizarDashboard();
  if (currentUser.role === 'admin') {
    renderHistorialVentas();
    renderUsuarios();
  }
}

function setupEventListeners() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      const target = btn.dataset.tab;
      if (currentUser.role !== 'admin' && (target === 'historial' || target === 'personal')) return;
      document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active-tab'));
      document.getElementById(target).classList.remove('hidden');
      btn.classList.add('active-tab');
    };
  });
  document.getElementById('buscarVenta').oninput = buscarProductoVenta;
  document.getElementById('finalizarVenta').onclick = finalizarVenta;
  document.getElementById('cancelarVenta').onclick = () => { carrito = []; renderCarrito(); };
  
  const formUser = document.getElementById('formNuevoUsuario');
  if(formUser) {
    formUser.onsubmit = async (e) => {
      e.preventDefault();
      const u = document.getElementById('nu-user').value;
      const p = document.getElementById('nu-pass').value;
      const r = document.getElementById('nu-role').value;
      await window.api.saveUser({ user: u, pass: p, role: r });
      e.target.reset();
      await cargarTodo();
      Swal.fire('Éxito', 'Usuario creado', 'success');
    };
  }
  window.onkeydown = (e) => {
    if(e.key === 'F2') document.querySelector('[data-tab="nueva-venta"]').click();
    if(e.key === 'F4') document.getElementById('finalizarVenta').click();
  };
}

// --- VENTAS ---
function buscarProductoVenta(e) {
  const term = e.target.value.toLowerCase();
  const cont = document.getElementById('resultadosBusqueda');
  if(!term) { cont.innerHTML = ''; return; }
  const matches = productos.filter(p => p.nombre.toLowerCase().includes(term) || p.id.includes(term));
  cont.innerHTML = matches.slice(0, 5).map(p => `
    <div onclick="agregarAlCarrito('${p.id}')" class="p-4 border-b hover:bg-blue-50 flex justify-between cursor-pointer">
      <span><strong>${p.nombre}</strong> (Stock: ${p.stock})</span>
      <span class="text-blue-600 font-bold">$${p.precio.toFixed(2)}</span>
    </div>
  `).join('');
}

function agregarAlCarrito(id) {
  const p = productos.find(x => x.id === id);
  if (!p || p.stock <= 0) return Swal.fire('Sin stock', '', 'error');
  const enCarrito = carrito.find(i => i.id === id);
  if(enCarrito) {
    if(enCarrito.cantidad >= p.stock) return Swal.fire('Límite stock', '', 'warning');
    enCarrito.cantidad++;
  } else {
    carrito.push({...p, cantidad: 1});
  }
  document.getElementById('buscarVenta').value = '';
  document.getElementById('resultadosBusqueda').innerHTML = '';
  renderCarrito();
}

function renderCarrito() {
  const cont = document.getElementById('carrito');
  let total = 0;
  cont.innerHTML = carrito.map((i, idx) => {
    total += i.precio * i.cantidad;
    return `
      <div class="bg-gray-50 p-3 rounded-xl flex justify-between items-center text-sm border">
        <span><strong>${i.nombre}</strong> <span class="text-blue-600">x${i.cantidad}</span></span>
        <div class="flex items-center gap-3">
            <span class="font-bold">$${(i.precio * i.cantidad).toFixed(2)}</span>
            <button onclick="eliminarDelCarrito(${idx})" class="text-red-400"><i class="fas fa-times-circle"></i></button>
        </div>
      </div>`;
  }).join('');
  document.getElementById('totalVenta').innerText = total.toFixed(2);
}

function eliminarDelCarrito(idx) { carrito.splice(idx, 1); renderCarrito(); }

async function finalizarVenta() {
  if(carrito.length === 0) return;
  let total = 0, ganancia = 0;
  for(let item of carrito) {
    total += item.precio * item.cantidad;
    ganancia += (item.precio - item.costo) * item.cantidad;
    await window.api.updateStock(item.id, -item.cantidad);
  }
  await window.api.addSale({ total, ganancia, items: [...carrito], vendedor: currentUser.user, estado: 'completada' });
  carrito = [];
  renderCarrito();
  await cargarTodo();
  Swal.fire('Venta Finalizada', '', 'success');
}

// --- DASHBOARD ---
async function actualizarDashboard() {
  const ventas = await window.api.getAllSales();
  const hoy = new Date().toLocaleDateString();
  let totalHoy = 0, ganHoy = 0;
  ventas.forEach(v => {
    if(new Date(v.fecha).toLocaleDateString() === hoy && v.estado === 'completada') {
      totalHoy += v.total;
      ganHoy += v.ganancia;
    }
  });
  document.getElementById('ventasHoy').innerText = `$ ${totalHoy.toFixed(2)}`;
  if (currentUser.role === 'admin') {
    const gd = document.getElementById('gananciaHoy');
    if(gd) gd.innerText = `$ ${ganHoy.toFixed(2)}`;
  }
  document.getElementById('stockBajoCount').innerText = productos.filter(p => p.stock <= p.stockMinimo).length;
}

// --- PRODUCTOS ---
function renderProductos() {
  const esAdmin = currentUser.role === 'admin';
  document.getElementById('tablaProductos').innerHTML = productos.map(p => `
    <tr class="border-b hover:bg-gray-50">
      <td class="py-4"><strong>${p.nombre}</strong><br><small class="text-gray-400">${p.id.slice(-6)}</small></td>
      <td class="font-bold text-blue-600">$${p.precio.toFixed(2)}</td>
      <td class="${p.stock <= p.stockMinimo ? 'text-red-500 font-bold' : ''}">${p.stock}</td>
      <td class="text-right ${!esAdmin ? 'hidden' : ''}">
        <button onclick="eliminarProducto('${p.id}')" class="text-red-400 p-2"><i class="fas fa-trash"></i></button>
      </td>
    </tr>`).join('');
}

async function abrirModalProducto() {
  if(currentUser.role !== 'admin') return;
  const { value: p } = await Swal.fire({
    title: 'Nuevo Producto',
    html: `
      <input id="p-n" class="swal2-input" placeholder="Nombre">
      <input id="p-c" type="number" class="swal2-input" placeholder="Costo ($)">
      <input id="p-p" type="number" class="swal2-input" placeholder="Precio Venta ($)">
      <input id="p-s" type="number" class="swal2-input" placeholder="Stock">
      <input id="p-m" type="number" class="swal2-input" placeholder="Stock Mínimo">
    `,
    preConfirm: () => ({
      nombre: document.getElementById('p-n').value,
      costo: Number(document.getElementById('p-c').value),
      precio: Number(document.getElementById('p-p').value),
      stock: Number(document.getElementById('p-s').value),
      stockMinimo: Number(document.getElementById('p-m').value)
    })
  });
  if(p && p.nombre) { await window.api.saveProduct(p); await cargarTodo(); }
}

async function eliminarProducto(id) {
    if(confirm('¿Eliminar producto?')) { await window.api.deleteProduct(id); cargarTodo(); }
}

// --- HISTORIAL, USUARIOS Y EXPORTACIÓN ---
async function renderHistorialVentas() {
  const ventas = await window.api.getAllSales();
  const cont = document.getElementById('listaVentas');
  if(!cont) return;
  cont.innerHTML = ventas.map(v => `
    <div class="bg-white p-4 rounded-2xl shadow-sm border border-gray-100">
      <div class="flex justify-between items-start mb-3">
        <div><p class="text-[10px] font-bold text-gray-400 uppercase">${v.fechaDisplay}</p><p class="text-xs font-bold text-blue-600">Vendedor: ${v.vendedor}</p></div>
        <span class="text-xl font-black text-slate-800">$${v.total.toFixed(2)}</span>
      </div>
      <div class="space-y-1 border-t pt-2">${v.items.map(i => `<div class="flex justify-between text-[11px] text-gray-500"><span>${i.nombre} x${i.cantidad}</span><span>$${(i.precio * i.cantidad).toFixed(2)}</span></div>`).join('')}</div>
    </div>`).join('');
}

async function exportarHistorial() {
  const ventas = await window.api.getAllSales();
  if (ventas.length === 0) return Swal.fire('Sin datos', 'No hay ventas para exportar', 'info');
  let csvContent = "Fecha,Vendedor,Total,Ganancia,Detalle\n";
  ventas.forEach(v => {
    const items = v.items.map(i => `${i.nombre}(x${i.cantidad})`).join(' | ');
    csvContent += `${v.fechaDisplay},${v.vendedor},${v.total},${v.ganancia},"${items}"\n`;
  });
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute("download", `Reporte_Ventas_${new Date().toLocaleDateString()}.csv`);
  link.click();
}

async function reiniciarHistorial() {
  const { isConfirmed } = await Swal.fire({
    title: '¿Reiniciar historial?',
    text: "Se borrarán todas las ventas. ¡Exporta primero!",
    icon: 'warning',
    showCancelButton: true,
    confirmButtonColor: '#d33',
    confirmButtonText: 'Borrar todo'
  });
  if (isConfirmed) {
    await window.api.clearSales();
    await cargarTodo();
    Swal.fire('Limpio', 'Historial eliminado', 'success');
  }
}

async function renderUsuarios() {
  const users = await window.api.getUsers();
  const cont = document.getElementById('listaUsuarios');
  if(!cont) return;
  cont.innerHTML = users.map(u => `
    <div class="py-3 flex justify-between items-center">
      <div><span class="font-bold">${u.user}</span> <span class="text-[10px] px-2 py-0.5 rounded-full bg-gray-100">${u.role}</span></div>
      ${u.user !== 'admin' ? `<button onclick="eliminarUsuario('${u.user}')" class="text-red-400"><i class="fas fa-user-minus"></i></button>` : ''}
    </div>`).join('');
}

async function eliminarUsuario(user) { if(confirm(`¿Eliminar ${user}?`)) { await window.api.deleteUser(user); cargarTodo(); } }