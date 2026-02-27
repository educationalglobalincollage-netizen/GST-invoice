/* ============================================
   InvoiceHub Pro - Main JavaScript
   All core functionality and helper functions
   ============================================ */

// ============================================
// Authentication & Session Management
// ============================================

function checkAuth() {
    const isLoggedIn = localStorage.getItem('isLoggedIn');
    const currentPage = window.location.pathname.split('/').pop();
    
    // Allow access to login and index pages
    if (currentPage === 'login.html' || currentPage === 'index.html' || currentPage === '') {
        return;
    }
    
    // Redirect to login if not authenticated
    if (isLoggedIn !== 'true') {
        window.location.href = 'login.html';
        return;
    }
    
    // Check session timeout (24 hours)
    const loginTime = localStorage.getItem('loginTime');
    if (loginTime) {
        const timeElapsed = Date.now() - parseInt(loginTime);
        const hours = timeElapsed / (1000 * 60 * 60);
        
        if (hours > 24) {
            logout();
        }
    }
}

function logout() {
    // Clear session data but keep business data
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    localStorage.removeItem('loginTime');
    
    window.location.href = 'login.html';
}

// ============================================
// Data Management Functions
// ============================================

function getInvoices() {
    return JSON.parse(localStorage.getItem('invoices') || '[]');
}

function saveInvoices(invoices) {
    localStorage.setItem('invoices', JSON.stringify(invoices));
}

function getCustomers() {
    return JSON.parse(localStorage.getItem('customers') || '[]');
}

function saveCustomers(customers) {
    localStorage.setItem('customers', JSON.stringify(customers));
}

function getProducts() {
    return JSON.parse(localStorage.getItem('products') || '[]');
}

function saveProducts(products) {
    localStorage.setItem('products', JSON.stringify(products));
}

function getExpenses() {
    return JSON.parse(localStorage.getItem('expenses') || '[]');
}

function saveExpenses(expenses) {
    localStorage.setItem('expenses', JSON.stringify(expenses));
}

function getSettings() {
    return JSON.parse(localStorage.getItem('companySettings') || '{}');
}

function saveSettings(settings) {
    localStorage.setItem('companySettings', JSON.stringify(settings));
}

// ============================================
// Utility Functions
// ============================================

function formatCurrency(amount) {
    if (isNaN(amount)) return '₹0.00';
    return '₹' + parseFloat(amount).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// ============================================
// Invoice Functions
// ============================================

function generateInvoiceNumber() {
    const settings = JSON.parse(localStorage.getItem('invoiceSettings') || '{}');
    const prefix = settings.prefix || 'INV';
    const nextNumber = settings.nextNumber || 1;
    
    return prefix + '-' + String(nextNumber).padStart(4, '0');
}

function updateInvoiceNumber() {
    const settings = JSON.parse(localStorage.getItem('invoiceSettings') || '{}');
    const nextNumber = (settings.nextNumber || 1) + 1;
    settings.nextNumber = nextNumber;
    localStorage.setItem('invoiceSettings', JSON.stringify(settings));
}

function calculateGST(amount, gstRate) {
    const gstAmount = (amount * gstRate) / 100;
    return {
        cgst: gstAmount / 2,
        sgst: gstAmount / 2,
        total: gstAmount
    };
}

function calculateInvoiceTotal(items, discount = 0) {
    let subtotal = 0;
    let totalGST = 0;
    
    items.forEach(item => {
        const itemAmount = item.quantity * item.rate;
        const gst = calculateGST(itemAmount, item.gstRate);
        subtotal += itemAmount;
        totalGST += gst.total;
    });
    
    const grandTotal = subtotal + totalGST - discount;
    
    return {
        subtotal,
        cgst: totalGST / 2,
        sgst: totalGST / 2,
        totalGST,
        discount,
        grandTotal
    };
}

// ============================================
// Customer Functions
// ============================================

function updateCustomerStats(customerId, amount, pending = 0) {
    const customers = getCustomers();
    const customerIndex = customers.findIndex(c => c.id === customerId);
    
    if (customerIndex >= 0) {
        customers[customerIndex].totalPurchase = 
            (customers[customerIndex].totalPurchase || 0) + amount;
        customers[customerIndex].pending = 
            (customers[customerIndex].pending || 0) + pending;
        saveCustomers(customers);
    }
}

function getTopCustomers(limit = 5) {
    const customers = getCustomers();
    return customers
        .sort((a, b) => (b.totalPurchase || 0) - (a.totalPurchase || 0))
        .slice(0, limit);
}

// ============================================
// Product Functions
// ============================================

function updateProductStock(productId, quantity) {
    const products = getProducts();
    const productIndex = products.findIndex(p => p.id === productId);
    
    if (productIndex >= 0) {
        products[productIndex].stock -= quantity;
        saveProducts(products);
    }
}

function getLowStockProducts(threshold = 10) {
    const products = getProducts();
    return products.filter(p => p.stock <= (p.lowStockLevel || threshold));
}

function getTopSellingProducts(limit = 5) {
    const invoices = getInvoices();
    const productSales = {};
    
    invoices.forEach(invoice => {
        invoice.items.forEach(item => {
            if (!productSales[item.name]) {
                productSales[item.name] = {
                    name: item.name,
                    quantity: 0,
                    revenue: 0
                };
            }
            productSales[item.name].quantity += item.quantity;
            productSales[item.name].revenue += item.amount;
        });
    });
    
    return Object.values(productSales)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, limit);
}

// ============================================
// Report Functions
// ============================================

function getReportData(period = 'month') {
    const invoices = getInvoices();
    const expenses = getExpenses();
    const now = new Date();
    let startDate = new Date();
    
    switch (period) {
        case 'today':
            startDate.setHours(0, 0, 0, 0);
            break;
        case 'week':
            startDate.setDate(now.getDate() - 7);
            break;
        case 'month':
            startDate.setMonth(now.getMonth() - 1);
            break;
        case 'year':
            startDate.setFullYear(now.getFullYear() - 1);
            break;
    }
    
    const filteredInvoices = invoices.filter(inv => 
        new Date(inv.date) >= startDate
    );
    
    const filteredExpenses = expenses.filter(exp => 
        new Date(exp.date) >= startDate
    );
    
    const revenue = filteredInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0);
    const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const profit = revenue - totalExpenses;
    const gstCollected = filteredInvoices.reduce((sum, inv) => sum + inv.totalGST, 0);
    
    return {
        revenue,
        expenses: totalExpenses,
        profit,
        gstCollected,
        invoiceCount: filteredInvoices.length,
        period
    };
}

function getSalesTrend(days = 7) {
    const invoices = getInvoices();
    const trend = [];
    const now = new Date();
    
    for (let i = days - 1; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        date.setHours(0, 0, 0, 0);
        
        const nextDate = new Date(date);
        nextDate.setDate(nextDate.getDate() + 1);
        
        const daySales = invoices
            .filter(inv => {
                const invDate = new Date(inv.date);
                return invDate >= date && invDate < nextDate;
            })
            .reduce((sum, inv) => sum + inv.grandTotal, 0);
        
        trend.push({
            date: date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' }),
            sales: daySales
        });
    }
    
    return trend;
}

function getExpensesByCategory() {
    const expenses = getExpenses();
    const categories = {
        rent: 0,
        salary: 0,
        utilities: 0,
        other: 0
    };
    
    expenses.forEach(exp => {
        if (categories.hasOwnProperty(exp.category)) {
            categories[exp.category] += exp.amount;
        }
    });
    
    return categories;
}

// ============================================
// Validation Functions
// ============================================

function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

function validateGSTIN(gstin) {
    const re = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
    return re.test(gstin);
}

function validatePhone(phone) {
    const re = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
    return re.test(phone.replace(/\s/g, ''));
}

function validatePAN(pan) {
    const re = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    return re.test(pan);
}

// ============================================
// Export Functions
// ============================================

function exportToCSV(data, filename) {
    if (!data || !data.length) {
        alert('No data to export');
        return;
    }
    
    const headers = Object.keys(data[0]);
    const csvContent = [
        headers.join(','),
        ...data.map(row => 
            headers.map(header => {
                let cell = row[header];
                if (typeof cell === 'object') {
                    cell = JSON.stringify(cell);
                }
                return `"${cell}"`;
            }).join(',')
        )
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

function exportToJSON(data, filename) {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

// ============================================
// Notification Functions
// ============================================

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#17a2b8'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        z-index: 10000;
        animation: slideIn 0.3s ease-out;
    `;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ============================================
// Local Storage Management
// ============================================

function clearAllData() {
    if (confirm('⚠️ WARNING: This will delete ALL your business data (invoices, customers, products, expenses, settings). Your user account will remain safe. Continue?')) {
        if (confirm('🚨 Final confirmation: Delete all business data?')) {
            // Save user account data before clearing
            const users = localStorage.getItem('users');
            const isLoggedIn = localStorage.getItem('isLoggedIn');
            const userEmail = localStorage.getItem('userEmail');
            const userName = localStorage.getItem('userName');
            const loginTime = localStorage.getItem('loginTime');
            
            // Clear all localStorage
            localStorage.clear();
            
            // Restore user account data
            if (users) localStorage.setItem('users', users);
            if (isLoggedIn) localStorage.setItem('isLoggedIn', isLoggedIn);
            if (userEmail) localStorage.setItem('userEmail', userEmail);
            if (userName) localStorage.setItem('userName', userName);
            if (loginTime) localStorage.setItem('loginTime', loginTime);
            
            alert('✅ All business data has been cleared successfully!\n\n📌 Your account is still active. You can start fresh now.');
            
            // Reload to show clean state
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        }
    }
}

function backupAllData() {
    const backup = {
        invoices: getInvoices(),
        customers: getCustomers(),
        products: getProducts(),
        expenses: getExpenses(),
        settings: getSettings(),
        invoiceSettings: JSON.parse(localStorage.getItem('invoiceSettings') || '{}'),
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    };
    
    const filename = `invoicehub-backup-${new Date().toISOString().split('T')[0]}.json`;
    exportToJSON(backup, filename);
    showNotification('Backup created successfully', 'success');
}

function restoreFromBackup(file) {
    const reader = new FileReader();
    
    reader.onload = function(e) {
        try {
            const backup = JSON.parse(e.target.result);
            
            // Validate backup structure
            if (!backup.timestamp || !backup.invoices) {
                throw new Error('Invalid backup file');
            }
            
            // Restore data
            saveInvoices(backup.invoices);
            saveCustomers(backup.customers || []);
            saveProducts(backup.products || []);
            saveExpenses(backup.expenses || []);
            saveSettings(backup.settings || {});
            
            if (backup.invoiceSettings) {
                localStorage.setItem('invoiceSettings', JSON.stringify(backup.invoiceSettings));
            }
            
            showNotification('Data restored successfully', 'success');
            setTimeout(() => location.reload(), 1500);
        } catch (error) {
            showNotification('Error restoring backup: ' + error.message, 'error');
        }
    };
    
    reader.readAsText(file);
}

// ============================================
// Search & Filter Functions
// ============================================

function searchData(data, searchTerm, fields) {
    const term = searchTerm.toLowerCase().trim();
    
    if (!term) return data;
    
    return data.filter(item => {
        return fields.some(field => {
            const value = getNestedValue(item, field);
            return value && value.toString().toLowerCase().includes(term);
        });
    });
}

function getNestedValue(obj, path) {
    return path.split('.').reduce((current, prop) => 
        current && current[prop] !== undefined ? current[prop] : null, obj
    );
}

function sortData(data, field, ascending = true) {
    return [...data].sort((a, b) => {
        const aVal = getNestedValue(a, field);
        const bVal = getNestedValue(b, field);
        
        if (aVal < bVal) return ascending ? -1 : 1;
        if (aVal > bVal) return ascending ? 1 : -1;
        return 0;
    });
}

// ============================================
// Animation Functions
// ============================================

function animateValue(element, start, end, duration) {
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if ((increment > 0 && current >= end) || (increment < 0 && current <= end)) {
            current = end;
            clearInterval(timer);
        }
        element.textContent = formatCurrency(current);
    }, 16);
}

// ============================================
// Theme Management
// ============================================

function toggleTheme(isDark) {
    document.body.classList.toggle('dark-mode', isDark);
    localStorage.setItem('darkMode', isDark);
}

function initializeTheme() {
    const isDark = localStorage.getItem('darkMode') === 'true';
    document.body.classList.toggle('dark-mode', isDark);
}

// ============================================
// Initialize Demo Data (First Time Only)
// ============================================

function initializeDemoData() {
    // Only run once
    if (localStorage.getItem('demoDataInitialized')) {
        return;
    }
    
    // Demo Customers
    const demoCustomers = [
        {
            id: generateId(),
            name: 'Acme Corporation',
            phone: '+91 9876543210',
            email: 'contact@acme.com',
            gstin: '22AAAAA0000A1Z5',
            address: '123 Business Park, Mumbai, MH 400001',
            totalPurchase: 85000,
            pending: 0,
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            name: 'Beta Industries',
            phone: '+91 9876543211',
            email: 'info@beta.com',
            gstin: '27BBBBB0000B1Z5',
            address: '456 Tech Hub, Bangalore, KA 560001',
            totalPurchase: 62500,
            pending: 15000,
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            name: 'Creative Solutions',
            phone: '+91 9876543212',
            email: 'hello@creative.com',
            gstin: '',
            address: '789 Design Street, Delhi, DL 110001',
            totalPurchase: 48300,
            pending: 0,
            createdAt: new Date().toISOString()
        }
    ];
    
    // Demo Products
    const demoProducts = [
        {
            id: generateId(),
            name: 'Product A',
            sku: 'SKU001',
            price: 1000,
            gstRate: 18,
            stock: 5,
            lowStockLevel: 10,
            description: 'Premium quality product',
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            name: 'Product B',
            sku: 'SKU002',
            price: 1500,
            gstRate: 18,
            stock: 3,
            lowStockLevel: 10,
            description: 'High-end product',
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            name: 'Product C',
            sku: 'SKU003',
            price: 800,
            gstRate: 12,
            stock: 50,
            lowStockLevel: 10,
            description: 'Standard product',
            createdAt: new Date().toISOString()
        }
    ];
    
    // Demo Expenses
    const demoExpenses = [
        {
            id: generateId(),
            category: 'rent',
            amount: 25000,
            date: new Date().toISOString().split('T')[0],
            description: 'Office rent',
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            category: 'salary',
            amount: 50000,
            date: new Date().toISOString().split('T')[0],
            description: 'Staff salaries',
            createdAt: new Date().toISOString()
        },
        {
            id: generateId(),
            category: 'utilities',
            amount: 5000,
            date: new Date().toISOString().split('T')[0],
            description: 'Electricity and internet',
            createdAt: new Date().toISOString()
        }
    ];
    
    // Demo Company Settings
    const demoSettings = {
        companyName: 'My Business',
        gstin: '22AAAAA0000A1Z5',
        address: 'Business Address, City, State - PIN',
        phone: '+91 1234567890',
        email: 'business@example.com',
        website: 'https://mybusiness.com',
        pan: 'ABCDE1234F'
    };
    
    // Save demo data
    saveCustomers(demoCustomers);
    saveProducts(demoProducts);
    saveExpenses(demoExpenses);
    saveSettings(demoSettings);
    
    localStorage.setItem('demoDataInitialized', 'true');
}

// ============================================
// Page Load Initialization
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Initialize theme
    initializeTheme();
    
    // Initialize demo data on first visit
    initializeDemoData();
    
    // Close modals on outside click
    window.onclick = function(event) {
        if (event.target.classList.contains('modal')) {
            event.target.style.display = 'none';
        }
    };
    
    // Close modals on ESC key
    document.addEventListener('keydown', function(event) {
        if (event.key === 'Escape') {
            const modals = document.querySelectorAll('.modal');
            modals.forEach(modal => modal.style.display = 'none');
        }
    });
});

// ============================================
// Add CSS animations dynamically
// ============================================

const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            opacity: 0;
            transform: translateX(100px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes slideOut {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100px);
        }
    }
`;
document.head.appendChild(style);

// Make functions globally accessible
window.checkAuth = checkAuth;
window.logout = logout;
window.formatCurrency = formatCurrency;
window.formatDate = formatDate;
window.showNotification = showNotification;
window.clearAllData = clearAllData;
window.backupAllData = backupAllData;

console.log('%c InvoiceHub Pro ', 'background: #6B8E23; color: white; padding: 10px; font-size: 20px; font-weight: bold;');
console.log('%c Professional GST Invoicing System ', 'background: #556B2F; color: white; padding: 5px; font-size: 14px;');
console.log('System ready. All features loaded successfully.');
