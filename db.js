const DB_NAME = 'MiAlmacenPro_Gold';
const DB_VERSION = 1;

function abrirDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('productos')) db.createObjectStore('productos', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('ventas')) db.createObjectStore('ventas', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('usuarios')) db.createObjectStore('usuarios', { keyPath: 'user' });
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}

window.api = {
  async getAllProducts() {
    const db = await abrirDB();
    return new Promise(r => {
      const req = db.transaction('productos', 'readonly').objectStore('productos').getAll();
      req.onsuccess = () => r(req.result || []);
    });
  },
  async saveProduct(prod) {
    const db = await abrirDB();
    if (!prod.id) prod.id = 'prod-' + Date.now();
    const tx = db.transaction('productos', 'readwrite');
    tx.objectStore('productos').put(prod);
    return new Promise(r => tx.oncomplete = () => r(prod));
  },
  async deleteProduct(id) {
    const db = await abrirDB();
    const tx = db.transaction('productos', 'readwrite');
    tx.objectStore('productos').delete(id);
    return new Promise(r => tx.oncomplete = r);
  },
  async updateStock(id, cantidad) {
    const db = await abrirDB();
    const tx = db.transaction('productos', 'readwrite');
    const store = tx.objectStore('productos');
    return new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => {
        const p = req.result;
        if (!p) return reject('No encontrado');
        p.stock += cantidad;
        store.put(p);
        resolve(p);
      };
    });
  },
  async addSale(venta) {
    const db = await abrirDB();
    const tx = db.transaction('ventas', 'readwrite');
    tx.objectStore('ventas').add({ ...venta, fecha: Date.now() });
    return new Promise(r => tx.oncomplete = r);
  },
  async getAllSales() {
    const db = await abrirDB();
    return new Promise(r => {
      const req = db.transaction('ventas', 'readonly').objectStore('ventas').getAll();
      req.onsuccess = () => {
        const ventas = (req.result || []).map(v => ({ ...v, fechaDisplay: new Date(v.fecha).toLocaleString() }));
        r(ventas.sort((a, b) => b.fecha - a.fecha));
      };
    });
  },
  async clearSales() { // Nueva función para borrar historial
    const db = await abrirDB();
    const tx = db.transaction('ventas', 'readwrite');
    tx.objectStore('ventas').clear();
    return new Promise(r => tx.oncomplete = r);
  },
  async getUsers() {
    const db = await abrirDB();
    return new Promise(r => {
      const req = db.transaction('usuarios', 'readonly').objectStore('usuarios').getAll();
      req.onsuccess = () => r(req.result || []);
    });
  },
  async saveUser(u) {
    const db = await abrirDB();
    const tx = db.transaction('usuarios', 'readwrite');
    tx.objectStore('usuarios').put(u);
    return new Promise(r => tx.oncomplete = r);
  },
  async deleteUser(user) {
    const db = await abrirDB();
    const tx = db.transaction('usuarios', 'readwrite');
    tx.objectStore('usuarios').delete(user);
    return new Promise(r => tx.oncomplete = r);
  }
};