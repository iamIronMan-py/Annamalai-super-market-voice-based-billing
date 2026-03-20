// JSON-based database using localStorage (persists across browser/Electron sessions)
const STORE_KEY = 'annamalai_products';
const INVOICE_STORE_KEY = 'annamalai_invoices';

export const db = {
  // --- Products ---
  async getProducts() {
    const data = localStorage.getItem(STORE_KEY);
    return data ? JSON.parse(data) : [];
  },

  async addProduct(product) {
    const products = await this.getProducts();
    const newProduct = { id: Date.now().toString(), ...product };
    products.push(newProduct);
    localStorage.setItem(STORE_KEY, JSON.stringify(products));
    return newProduct;
  },

  async updateProduct(id, updates) {
    let products = await this.getProducts();
    products = products.map(p => p.id === id ? { ...p, ...updates } : p);
    localStorage.setItem(STORE_KEY, JSON.stringify(products));
    return products.find(p => p.id === id);
  },

  async deleteProduct(id) {
    let products = await this.getProducts();
    products = products.filter(p => p.id !== id);
    localStorage.setItem(STORE_KEY, JSON.stringify(products));
  },

  // --- Invoices ---
  async getInvoices() {
    const data = localStorage.getItem(INVOICE_STORE_KEY);
    return data ? JSON.parse(data) : [];
  },

  async saveInvoice(invoiceData) {
    const invoices = await this.getInvoices();
    const newInvoice = {
      id: 'INV-' + Date.now().toString(),
      timestamp: new Date().toISOString(),
      ...invoiceData
    };
    invoices.push(newInvoice);
    localStorage.setItem(INVOICE_STORE_KEY, JSON.stringify(invoices));
    return newInvoice;
  },

  async deleteInvoice(id) {
    let invoices = await this.getInvoices();
    invoices = invoices.filter(inv => inv.id !== id);
    localStorage.setItem(INVOICE_STORE_KEY, JSON.stringify(invoices));
  }
};
