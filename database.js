/**
 * Syndic Manager - قاعدة بيانات IndexedDB مستقلة
 * تعمل محلياً بدون أي سيرفر
 */

const DB_NAME = 'SyndicManagerDB';
const DB_VERSION = 1;
let db = null;

// فتح قاعدة البيانات
function openDatabase() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };
        
        request.onupgradeneeded = (event) => {
            const database = event.target.result;
            
            // جدول المستخدمين
            if (!database.objectStoreNames.contains('users')) {
                const usersStore = database.createObjectStore('users', { keyPath: 'id' });
                usersStore.createIndex('email', 'email', { unique: true });
                usersStore.createIndex('role', 'role', { unique: false });
            }
            
            // جدول السكان
            if (!database.objectStoreNames.contains('residents')) {
                const residentsStore = database.createObjectStore('residents', { keyPath: 'id' });
                residentsStore.createIndex('apartmentNumber', 'apartmentNumber', { unique: false });
                residentsStore.createIndex('nationalId', 'nationalId', { unique: true });
                residentsStore.createIndex('isActive', 'isActive', { unique: false });
            }
            
            // جدول المدفوعات
            if (!database.objectStoreNames.contains('payments')) {
                const paymentsStore = database.createObjectStore('payments', { keyPath: 'id' });
                paymentsStore.createIndex('residentId', 'residentId', { unique: false });
                paymentsStore.createIndex('month', 'month', { unique: false });
                paymentsStore.createIndex('year', 'year', { unique: false });
                paymentsStore.createIndex('status', 'status', { unique: false });
                paymentsStore.createIndex('date', 'date', { unique: false });
            }
            
            // جدول المصاريف
            if (!database.objectStoreNames.contains('expenses')) {
                const expensesStore = database.createObjectStore('expenses', { keyPath: 'id' });
                expensesStore.createIndex('category', 'category', { unique: false });
                expensesStore.createIndex('date', 'date', { unique: false });
            }
            
            // جدول الإعلانات
            if (!database.objectStoreNames.contains('announcements')) {
                const announcementsStore = database.createObjectStore('announcements', { keyPath: 'id' });
                announcementsStore.createIndex('type', 'type', { unique: false });
                announcementsStore.createIndex('date', 'date', { unique: false });
            }
            
            // جدول طلبات الصيانة
            if (!database.objectStoreNames.contains('maintenance')) {
                const maintenanceStore = database.createObjectStore('maintenance', { keyPath: 'id' });
                maintenanceStore.createIndex('residentId', 'residentId', { unique: false });
                maintenanceStore.createIndex('status', 'status', { unique: false });
                maintenanceStore.createIndex('priority', 'priority', { unique: false });
            }
            
            // جدول الإعدادات
            if (!database.objectStoreNames.contains('settings')) {
                database.createObjectStore('settings', { keyPath: 'key' });
            }
        };
    });
}

// ========== العمليات العامة ==========

function addRecord(storeName, record) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.add(record);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function updateRecord(storeName, record) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(record);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function deleteRecord(storeName, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.delete(id);
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function getRecord(storeName, id) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function getAllRecords(storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

function clearStore(storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(request.error);
    });
}

function getRecordsByIndex(storeName, indexName, value) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const index = store.index(indexName);
        const request = index.getAll(value);
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

// ========== المستخدمون ==========

async function getUserByEmail(email) {
    const transaction = db.transaction('users', 'readonly');
    const store = transaction.objectStore('users');
    const index = store.index('email');
    return new Promise((resolve, reject) => {
        const request = index.get(email);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function createUser(user) {
    return addRecord('users', {
        ...user,
        id: user.id || generateId(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });
}

async function updateUser(user) {
    return updateRecord('users', {
        ...user,
        updatedAt: new Date().toISOString()
    });
}

// ========== السكان ==========

async function addResident(resident) {
    return addRecord('residents', {
        ...resident,
        id: resident.id || generateId(),
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });
}

async function updateResident(resident) {
    return updateRecord('residents', {
        ...resident,
        updatedAt: new Date().toISOString()
    });
}

async function deleteResident(id) {
    // حذف المدفوعات المرتبطة
    const payments = await getRecordsByIndex('payments', 'residentId', id);
    for (const payment of payments) {
        await deleteRecord('payments', payment.id);
    }
    
    // حذف طلبات الصيانة المرتبطة
    const maintenance = await getRecordsByIndex('maintenance', 'residentId', id);
    for (const m of maintenance) {
        await deleteRecord('maintenance', m.id);
    }
    
    return deleteRecord('residents', id);
}

async function getResidentByNationalId(nationalId) {
    const transaction = db.transaction('residents', 'readonly');
    const store = transaction.objectStore('residents');
    const index = store.index('nationalId');
    return new Promise((resolve, reject) => {
        const request = index.get(nationalId);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

// ========== المدفوعات ==========

async function addPayment(payment) {
    const receiptNumber = 'REC-' + Date.now().toString(36).toUpperCase();
    return addRecord('payments', {
        ...payment,
        id: payment.id || generateId(),
        receiptNumber,
        status: payment.status || 'paid',
        createdAt: new Date().toISOString()
    });
}

async function updatePayment(payment) {
    return updateRecord('payments', payment);
}

async function getPaymentsByMonthYear(month, year) {
    const allPayments = await getAllRecords('payments');
    return allPayments.filter(p => p.month === month && p.year === year);
}

// ========== المصاريف ==========

async function addExpense(expense) {
    return addRecord('expenses', {
        ...expense,
        id: expense.id || generateId(),
        createdAt: new Date().toISOString()
    });
}

async function updateExpense(expense) {
    return updateRecord('expenses', expense);
}

async function deleteExpense(id) {
    return deleteRecord('expenses', id);
}

// ========== الإعلانات ==========

async function addAnnouncement(announcement) {
    return addRecord('announcements', {
        ...announcement,
        id: announcement.id || generateId(),
        date: new Date().toISOString(),
        createdAt: new Date().toISOString()
    });
}

async function updateAnnouncement(announcement) {
    return updateRecord('announcements', announcement);
}

async function deleteAnnouncement(id) {
    return deleteRecord('announcements', id);
}

// ========== الصيانة ==========

async function addMaintenanceRequest(request) {
    return addRecord('maintenance', {
        ...request,
        id: request.id || generateId(),
        status: request.status || 'pending',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    });
}

async function updateMaintenanceRequest(request) {
    return updateRecord('maintenance', {
        ...request,
        updatedAt: new Date().toISOString()
    });
}

async function deleteMaintenanceRequest(id) {
    return deleteRecord('maintenance', id);
}

// ========== الإعدادات ==========

async function getSetting(key) {
    const result = await getRecord('settings', key);
    return result ? result.value : null;
}

async function setSetting(key, value) {
    return updateRecord('settings', { key, value });
}

async function getAllSettings() {
    const settings = await getAllRecords('settings');
    const result = {};
    settings.forEach(s => result[s.key] = s.value);
    return result;
}

// ========== النسخ الاحتياطي ==========

async function exportAllData() {
    const data = {
        users: await getAllRecords('users'),
        residents: await getAllRecords('residents'),
        payments: await getAllRecords('payments'),
        expenses: await getAllRecords('expenses'),
        announcements: await getAllRecords('announcements'),
        maintenance: await getAllRecords('maintenance'),
        settings: await getAllRecords('settings'),
        exportDate: new Date().toISOString(),
        version: DB_VERSION
    };
    return data;
}

async function importAllData(data) {
    // مسح البيانات القديمة
    await clearStore('users');
    await clearStore('residents');
    await clearStore('payments');
    await clearStore('expenses');
    await clearStore('announcements');
    await clearStore('maintenance');
    await clearStore('settings');
    
    // استيراد البيانات الجديدة
    if (data.users) for (const record of data.users) await addRecord('users', record);
    if (data.residents) for (const record of data.residents) await addRecord('residents', record);
    if (data.payments) for (const record of data.payments) await addRecord('payments', record);
    if (data.expenses) for (const record of data.expenses) await addRecord('expenses', record);
    if (data.announcements) for (const record of data.announcements) await addRecord('announcements', record);
    if (data.maintenance) for (const record of data.maintenance) await addRecord('maintenance', record);
    if (data.settings) for (const record of data.settings) await addRecord('settings', record);
    
    return true;
}

async function clearAllData() {
    await clearStore('users');
    await clearStore('residents');
    await clearStore('payments');
    await clearStore('expenses');
    await clearStore('announcements');
    await clearStore('maintenance');
    await clearStore('settings');
    return true;
}

// ========== البيانات الأولية ==========

async function seedDatabase() {
    // التحقق من وجود بيانات
    const existingUsers = await getAllRecords('users');
    if (existingUsers.length > 0) return false;
    
    // إنشاء المستخدم الافتراضي
    await createUser({
        id: 'user-1',
        email: 'admin@syndic.com',
        password: hashPassword('admin123'),
        name: 'مدير النظام',
        role: 'syndic',
        isActive: true
    });
    
    // إنشاء سكان تجريبيين
    const residents = [
        { fullName: 'أحمد محمد علي', apartmentNumber: '1', phone: '0612345678', nationalId: 'AB123456', familyMembers: 4 },
        { fullName: 'فاطمة بن علي', apartmentNumber: '2', phone: '0623456789', nationalId: 'CD234567', familyMembers: 3 },
        { fullName: 'محمد الأمين', apartmentNumber: '3', phone: '0634567890', nationalId: 'EF345678', familyMembers: 5 },
        { fullName: 'خديجة محمد', apartmentNumber: '4', phone: '0645678901', nationalId: 'GH456789', familyMembers: 2 },
        { fullName: 'عبدالله سعيد', apartmentNumber: '5', phone: '0656789012', nationalId: 'IJ567890', familyMembers: 4 },
        { fullName: 'سعيد أحمد', apartmentNumber: '6', phone: '0667890123', nationalId: 'KL678901', familyMembers: 3 },
        { fullName: 'نورة الحسن', apartmentNumber: '7', phone: '0678901234', nationalId: 'MN789012', familyMembers: 2 },
        { fullName: 'يوسف الكريم', apartmentNumber: '8', phone: '0689012345', nationalId: 'OP890123', familyMembers: 4 },
    ];
    
    for (const resident of residents) {
        await addResident(resident);
    }
    
    // إعلانات تجريبية
    await addAnnouncement({
        title: 'تنبيه: صيانة المصعد',
        content: 'سيتم إجراء صيانة دورية للمصعد يوم الخميس القادم من الساعة 9 صباحاً حتى 12 ظهراً. نعتذر عن أي إزعاج.',
        type: 'maintenance'
    });
    
    await addAnnouncement({
        title: 'تذكير بدفع المساهمات',
        content: 'يرجى من جميع السكان تسديد المساهمات الشهرية قبل نهاية الشهر. شكراً لتعاونكم.',
        type: 'general'
    });
    
    await addAnnouncement({
        title: 'تنبيه هام: اجتماع السكان',
        content: 'يسرنا دعوتكم لحضور اجتماع السكان السنوي يوم السبت القادم في قاعة العمارة الساعة 10 صباحاً.',
        type: 'urgent'
    });
    
    // إعدادات افتراضية
    await setSetting('buildingName', 'عمارة النور');
    await setSetting('buildingAddress', 'شارع الحرية، رقم 123');
    await setSetting('totalFloors', 5);
    await setSetting('totalApartments', 20);
    await setSetting('monthlyContribution', 500);
    
    return true;
}

// ========== أدوات مساعدة ==========

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function hashPassword(password) {
    // تشفير بسيط (في الإنتاج استخدم bcrypt أو مشابه)
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString(16);
}

function verifyPassword(password, hash) {
    return hashPassword(password) === hash;
}

// ========== الإحصائيات ==========

async function getStatistics() {
    const residents = await getAllRecords('residents');
    const payments = await getAllRecords('payments');
    const expenses = await getAllRecords('expenses');
    const maintenance = await getAllRecords('maintenance');
    
    const activeResidents = residents.filter(r => r.isActive);
    const paidPayments = payments.filter(p => p.status === 'paid');
    const totalIncome = paidPayments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
    const pendingMaintenance = maintenance.filter(m => m.status !== 'completed').length;
    
    return {
        totalResidents: activeResidents.length,
        totalPayments: paidPayments.length,
        totalIncome,
        totalExpenses,
        pendingPayments: residents.length > 0 ? residents.length - paidPayments.length : 0,
        pendingMaintenance,
        balance: totalIncome - totalExpenses
    };
}

// تصدير الدوال
window.DB = {
    openDatabase,
    getAllRecords,
    getRecord,
    addRecord,
    updateRecord,
    deleteRecord,
    getUserByEmail,
    createUser,
    updateUser,
    addResident,
    updateResident,
    deleteResident,
    getResidentByNationalId,
    addPayment,
    updatePayment,
    getPaymentsByMonthYear,
    addExpense,
    updateExpense,
    deleteExpense,
    addAnnouncement,
    updateAnnouncement,
    deleteAnnouncement,
    addMaintenanceRequest,
    updateMaintenanceRequest,
    deleteMaintenanceRequest,
    getSetting,
    setSetting,
    getAllSettings,
    exportAllData,
    importAllData,
    clearAllData,
    seedDatabase,
    getStatistics,
    generateId,
    hashPassword,
    verifyPassword
};
