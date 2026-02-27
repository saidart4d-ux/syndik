/**
 * Syndic Manager - التطبيق الرئيسي
 * تطبيق إدارة العمارات المتكامل
 */

// ========== المتغيرات العامة ==========
let currentUser = null;
let appInitialized = false;

// ========== التهيئة ==========

document.addEventListener('DOMContentLoaded', async () => {
    try {
        // فتح قاعدة البيانات
        await DB.openDatabase();
        
        // محاكاة تحميل
        await simulateLoading();
        
        // إخفاء شاشة التحميل
        document.getElementById('loadingScreen').classList.add('hidden');
        
        // التحقق من الجلسة
        const savedSession = localStorage.getItem('syndic_session');
        if (savedSession) {
            const session = JSON.parse(savedSession);
            const user = await DB.getRecord('users', session.userId);
            if (user && user.isActive) {
                currentUser = user;
                showMainApp();
                return;
            }
        }
        
        // عرض صفحة تسجيل الدخول
        document.getElementById('loginPage').classList.remove('hidden');
        
    } catch (error) {
        console.error('خطأ في تهيئة التطبيق:', error);
        showToast('حدث خطأ في تحميل التطبيق', 'error');
    }
});

function simulateLoading() {
    return new Promise(resolve => {
        const progress = document.querySelector('.loading-progress');
        let width = 0;
        const interval = setInterval(() => {
            width += 5;
            progress.style.width = width + '%';
            if (width >= 100) {
                clearInterval(interval);
                setTimeout(resolve, 300);
            }
        }, 30);
    });
}

// ========== المصادقة ==========

function togglePassword() {
    const input = document.getElementById('loginPassword');
    const icon = document.getElementById('eyeIcon');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fas fa-eye-slash';
    } else {
        input.type = 'password';
        icon.className = 'fas fa-eye';
    }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    try {
        const user = await DB.getUserByEmail(email);
        
        if (!user) {
            showToast('البريد الإلكتروني غير مسجل', 'error');
            return;
        }
        
        if (!user.isActive) {
            showToast('الحساب غير نشط', 'error');
            return;
        }
        
        if (!DB.verifyPassword(password, user.password)) {
            showToast('كلمة المرور غير صحيحة', 'error');
            return;
        }
        
        // حفظ الجلسة
        currentUser = user;
        localStorage.setItem('syndic_session', JSON.stringify({
            userId: user.id,
            loginTime: new Date().toISOString()
        }));
        
        showMainApp();
        showToast('مرحباً بك، ' + user.name);
        
    } catch (error) {
        console.error('خطأ في تسجيل الدخول:', error);
        showToast('حدث خطأ في تسجيل الدخول', 'error');
    }
});

function logout() {
    currentUser = null;
    localStorage.removeItem('syndic_session');
    
    document.getElementById('mainApp').classList.add('hidden');
    document.getElementById('loginPage').classList.remove('hidden');
    document.getElementById('loginEmail').value = '';
    document.getElementById('loginPassword').value = '';
    
    showToast('تم تسجيل الخروج');
}

function showMainApp() {
    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('mainApp').classList.remove('hidden');
    
    // تحديث معلومات المستخدم
    document.getElementById('userName').textContent = currentUser.name;
    document.getElementById('userEmail').textContent = currentUser.email;
    document.getElementById('userAvatar').textContent = currentUser.name.charAt(0);
    document.getElementById('pageSubtitle').textContent = 'مرحباً، ' + currentUser.name;
    
    // تهيئة التطبيق
    if (!appInitialized) {
        initApp();
        appInitialized = true;
    }
    
    updateDashboard();
}

function toggleUserMenu() {
    document.getElementById('userDropdown').classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('userDropdown');
    const userBtn = document.querySelector('.user-btn');
    if (dropdown && !dropdown.contains(e.target) && !userBtn.contains(e.target)) {
        dropdown.classList.add('hidden');
    }
});

function showSetupModal() {
    document.getElementById('setupModal').classList.remove('hidden');
}

async function initDatabase() {
    try {
        await DB.seedDatabase();
        closeModal('setupModal');
        showToast('تم إنشاء قاعدة البيانات بنجاح');
    } catch (error) {
        console.error('خطأ في إنشاء قاعدة البيانات:', error);
        showToast('حدث خطأ في إنشاء قاعدة البيانات', 'error');
    }
}

// ========== التنقل ==========

function switchView(viewName) {
    // تحديث التنقل
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.view === viewName) {
            item.classList.add('active');
        }
    });
    
    // تحديث المحتوى
    document.querySelectorAll('.view').forEach(view => view.classList.remove('active'));
    
    const targetView = document.getElementById(viewName + 'View');
    if (targetView) {
        targetView.classList.add('active');
    }
    
    // تحديث العنوان
    const titles = {
        dashboard: 'لوحة التحكم',
        residents: 'إدارة السكان',
        payments: 'المساهمات الشهرية',
        expenses: 'المصاريف',
        announcements: 'الإعلانات',
        maintenance: 'طلبات الصيانة',
        reports: 'التقارير المالية',
        settings: 'الإعدادات'
    };
    
    document.getElementById('pageTitle').textContent = titles[viewName] || 'لوحة التحكم';
    
    // تحديث البيانات
    switch (viewName) {
        case 'dashboard': updateDashboard(); break;
        case 'residents': renderResidents(); break;
        case 'payments': renderPayments(); break;
        case 'expenses': renderExpenses(); break;
        case 'announcements': renderAnnouncements(); break;
        case 'maintenance': renderMaintenance(); break;
        case 'reports': updateReports(); break;
        case 'settings': updateSettings(); break;
    }
}

function toggleMoreMenu() {
    document.getElementById('moreMenu').classList.toggle('hidden');
}

// ========== لوحة التحكم ==========

async function updateDashboard() {
    try {
        const stats = await DB.getStatistics();
        
        document.getElementById('totalResidents').textContent = stats.totalResidents;
        document.getElementById('totalIncome').textContent = stats.totalIncome.toLocaleString();
        document.getElementById('pendingPayments').textContent = stats.pendingPayments;
        document.getElementById('pendingMaintenance').textContent = stats.pendingMaintenance;
        
        // المدفوعات الحديثة
        const payments = await DB.getAllRecords('payments');
        const recentPayments = payments.filter(p => p.status === 'paid').slice(-5).reverse();
        const paymentsContainer = document.getElementById('recentPayments');
        
        if (recentPayments.length === 0) {
            paymentsContainer.innerHTML = '<p class="empty-message">لا توجد مدفوعات حديثة</p>';
        } else {
            paymentsContainer.innerHTML = '';
            for (const payment of recentPayments) {
                const resident = await DB.getRecord('residents', payment.residentId);
                paymentsContainer.innerHTML += `
                    <div class="list-item">
                        <div class="list-item-info">
                            <h4>${resident ? resident.fullName : '-'}</h4>
                            <p>شقة ${resident ? resident.apartmentNumber : '-'} • ${payment.receiptNumber || ''}</p>
                        </div>
                        <span style="font-weight:600;color:var(--success)">${parseFloat(payment.amount).toLocaleString()} درهم</span>
                    </div>
                `;
            }
        }
        
        // طلبات الصيانة الحديثة
        const maintenance = await DB.getAllRecords('maintenance');
        const recentMaintenance = maintenance.slice(-5).reverse();
        const maintenanceContainer = document.getElementById('recentMaintenance');
        
        if (recentMaintenance.length === 0) {
            maintenanceContainer.innerHTML = '<p class="empty-message">لا توجد طلبات صيانة</p>';
        } else {
            maintenanceContainer.innerHTML = '';
            const statusLabels = { pending: 'قيد الانتظار', in_progress: 'جاري', completed: 'مكتمل' };
            const statusClasses = { pending: 'yellow', in_progress: 'blue', completed: 'green' };
            
            for (const m of recentMaintenance) {
                const resident = m.residentId ? await DB.getRecord('residents', m.residentId) : null;
                maintenanceContainer.innerHTML += `
                    <div class="list-item">
                        <div class="list-item-info">
                            <h4>${m.title}</h4>
                            <p>${resident ? resident.fullName : '-'} - شقة ${resident ? resident.apartmentNumber : '-'}</p>
                        </div>
                        <span class="badge ${statusClasses[m.status]}">${statusLabels[m.status]}</span>
                    </div>
                `;
            }
        }
        
        // تحديث الرسم البياني
        updateChart('chartBars', stats.totalIncome, stats.totalExpenses);
        
        // تحديث شارة الإشعارات
        const announcements = await DB.getAllRecords('announcements');
        document.getElementById('notifBadge').textContent = announcements.length;
        
    } catch (error) {
        console.error('خطأ في تحديث لوحة التحكم:', error);
    }
}

function updateChart(containerId, income, expenses) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    const maxValue = Math.max(income, expenses, 1);
    const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو'];
    
    container.innerHTML = months.map(() => {
        const incomeHeight = Math.max((income / maxValue) * 100, 5);
        const expenseHeight = Math.max((expenses / maxValue) * 100, 5);
        return `
            <div class="chart-bar-group">
                <div class="chart-bar-pair">
                    <div class="chart-bar green" style="height:${incomeHeight}px"></div>
                    <div class="chart-bar red" style="height:${expenseHeight}px"></div>
                </div>
            </div>
        `;
    }).join('');
}

// ========== السكان ==========

let allResidents = [];

async function renderResidents() {
    try {
        allResidents = await DB.getAllRecords('residents');
        const searchTerm = document.getElementById('residentSearch')?.value?.toLowerCase() || '';
        const filter = document.getElementById('residentFilter')?.value || '';
        
        let filtered = allResidents;
        
        if (searchTerm) {
            filtered = filtered.filter(r => 
                r.fullName?.toLowerCase().includes(searchTerm) ||
                r.apartmentNumber?.includes(searchTerm) ||
                r.phone?.includes(searchTerm) ||
                r.nationalId?.includes(searchTerm)
            );
        }
        
        if (filter === 'active') {
            filtered = filtered.filter(r => r.isActive);
        } else if (filter === 'inactive') {
            filtered = filtered.filter(r => !r.isActive);
        }
        
        document.getElementById('residentsCount').textContent = `${allResidents.length} ساكن مسجل`;
        
        const list = document.getElementById('residentsList');
        
        if (filtered.length === 0) {
            list.innerHTML = '<p class="empty-message">لا يوجد سكان</p>';
            return;
        }
        
        list.innerHTML = filtered.map(r => `
            <div class="list-item">
                <div class="list-item-main">
                    <div class="list-item-avatar"><i class="fas fa-user"></i></div>
                    <div class="list-item-info">
                        <h4>${r.fullName}</h4>
                        <p>شقة ${r.apartmentNumber} • ${r.phone} • ${r.familyMembers || 1} أفراد</p>
                    </div>
                </div>
                <div class="list-item-actions">
                    <button class="icon-btn" onclick="editResident('${r.id}')" style="background:#dbeafe;color:var(--primary)"><i class="fas fa-edit"></i></button>
                    <button class="icon-btn" onclick="confirmDeleteResident('${r.id}')" style="background:#fee2e2;color:var(--danger)"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('خطأ في تحميل السكان:', error);
        showToast('حدث خطأ في تحميل البيانات', 'error');
    }
}

function searchResidents() {
    renderResidents();
}

function filterResidents() {
    renderResidents();
}

function sortResidents() {
    renderResidents();
}

function openResidentModal(resident = null) {
    document.getElementById('residentModalTitle').textContent = resident ? 'تعديل بيانات الساكن' : 'إضافة ساكن جديد';
    document.getElementById('residentId').value = resident ? resident.id : '';
    document.getElementById('residentName').value = resident ? resident.fullName : '';
    document.getElementById('apartmentNumber').value = resident ? resident.apartmentNumber : '';
    document.getElementById('familyMembers').value = resident ? resident.familyMembers || 1 : 1;
    document.getElementById('residentPhone').value = resident ? resident.phone : '';
    document.getElementById('nationalId').value = resident ? resident.nationalId : '';
    document.getElementById('residentNotes').value = resident ? resident.notes || '' : '';
    document.getElementById('residentModal').classList.remove('hidden');
}

async function editResident(id) {
    const resident = await DB.getRecord('residents', id);
    if (resident) {
        openResidentModal(resident);
    }
}

async function saveResident(e) {
    e.preventDefault();
    
    const id = document.getElementById('residentId').value;
    const resident = {
        id: id || DB.generateId(),
        fullName: document.getElementById('residentName').value,
        apartmentNumber: document.getElementById('apartmentNumber').value,
        familyMembers: parseInt(document.getElementById('familyMembers').value) || 1,
        phone: document.getElementById('residentPhone').value,
        nationalId: document.getElementById('nationalId').value,
        notes: document.getElementById('residentNotes').value,
        isActive: true
    };
    
    try {
        if (id) {
            await DB.updateResident(resident);
            showToast('تم تحديث بيانات الساكن');
        } else {
            // التحقق من عدم تكرار رقم البطاقة
            const existing = await DB.getResidentByNationalId(resident.nationalId);
            if (existing) {
                showToast('رقم البطاقة الوطنية مسجل مسبقاً', 'error');
                return;
            }
            await DB.addResident(resident);
            showToast('تم إضافة الساكن بنجاح');
        }
        
        closeModal('residentModal');
        renderResidents();
        
    } catch (error) {
        console.error('خطأ في حفظ الساكن:', error);
        showToast('حدث خطأ في حفظ البيانات', 'error');
    }
}

function confirmDeleteResident(id) {
    showConfirm('هل أنت متأكد من حذف هذا الساكن؟ سيتم حذف جميع المدفوعات وطلبات الصيانة المرتبطة به.', async () => {
        try {
            await DB.deleteResident(id);
            showToast('تم حذف الساكن بنجاح');
            renderResidents();
        } catch (error) {
            console.error('خطأ في حذف الساكن:', error);
            showToast('حدث خطأ في الحذف', 'error');
        }
    });
}

// ========== المدفوعات ==========

async function renderPayments() {
    try {
        const payments = await DB.getAllRecords('payments');
        const month = parseInt(document.getElementById('paymentMonth')?.value || new Date().getMonth() + 1);
        const year = parseInt(document.getElementById('paymentYear')?.value || new Date().getFullYear());
        const status = document.getElementById('paymentStatus')?.value || '';
        
        let filtered = payments.filter(p => p.month === month && p.year === year);
        if (status) {
            filtered = filtered.filter(p => p.status === status);
        }
        
        const totalPaid = filtered.filter(p => p.status === 'paid').reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
        const totalPending = filtered.filter(p => p.status !== 'paid').reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
        
        document.getElementById('totalPaid').textContent = totalPaid.toLocaleString();
        document.getElementById('totalPending').textContent = totalPending.toLocaleString();
        
        const allResidents = await DB.getAllRecords('residents');
        const rate = allResidents.length > 0 ? Math.round((filtered.filter(p => p.status === 'paid').length / allResidents.length) * 100) : 0;
        document.getElementById('collectionRate').textContent = rate + '%';
        
        document.getElementById('paymentsCount').textContent = `${filtered.length} دفعة`;
        
        const list = document.getElementById('paymentsList');
        
        if (filtered.length === 0) {
            list.innerHTML = '<p class="empty-message">لا توجد مدفوعات مسجلة</p>';
            return;
        }
        
        const statusLabels = { paid: 'مدفوع', pending: 'قيد الانتظار', overdue: 'متأخر' };
        const statusClasses = { paid: 'green', pending: 'yellow', overdue: 'red' };
        
        list.innerHTML = '';
        
        for (const payment of filtered) {
            const resident = await DB.getRecord('residents', payment.residentId);
            list.innerHTML += `
                <div class="list-item">
                    <div class="list-item-main">
                        <div class="list-item-avatar" style="background:${payment.status === 'paid' ? '#dcfce7' : '#fef3c7'};color:${payment.status === 'paid' ? '#059669' : '#d97706'}">
                            <i class="fas fa-${payment.status === 'paid' ? 'check' : 'clock'}"></i>
                        </div>
                        <div class="list-item-info">
                            <h4>${resident ? resident.fullName : '-'}</h4>
                            <p>شقة ${resident ? resident.apartmentNumber : '-'} • ${payment.receiptNumber || ''}</p>
                        </div>
                    </div>
                    <div style="text-align:left;">
                        <p style="font-weight:600;margin-bottom:4px">${parseFloat(payment.amount).toLocaleString()} درهم</p>
                        <span class="badge ${statusClasses[payment.status]}">${statusLabels[payment.status]}</span>
                        ${payment.status === 'paid' ? `<button class="icon-btn" onclick="downloadReceipt('${payment.id}')" style="margin-top:8px;background:#dcfce7;color:#059669"><i class="fas fa-download"></i></button>` : ''}
                    </div>
                </div>
            `;
        }
        
    } catch (error) {
        console.error('خطأ في تحميل المدفوعات:', error);
    }
}

function filterPayments() {
    renderPayments();
}

async function openPaymentModal() {
    const residents = await DB.getAllRecords('residents');
    const select = document.getElementById('paymentResident');
    select.innerHTML = '<option value="">اختر الساكن</option>';
    residents.filter(r => r.isActive).forEach(r => {
        select.innerHTML += `<option value="${r.id}">${r.fullName} - شقة ${r.apartmentNumber}</option>`;
    });
    
    const now = new Date();
    document.getElementById('paymentMonthSelect').value = now.getMonth() + 1;
    document.getElementById('paymentYearSelect').value = now.getFullYear();
    document.getElementById('paymentDate').value = now.toISOString().split('T')[0];
    
    const contribution = await DB.getSetting('monthlyContribution') || 500;
    document.getElementById('paymentAmount').value = contribution;
    document.getElementById('paymentNotes').value = '';
    
    document.getElementById('paymentModal').classList.remove('hidden');
}

async function savePayment(e) {
    e.preventDefault();
    
    const payment = {
        residentId: document.getElementById('paymentResident').value,
        month: parseInt(document.getElementById('paymentMonthSelect').value),
        year: parseInt(document.getElementById('paymentYearSelect').value),
        amount: parseFloat(document.getElementById('paymentAmount').value),
        date: document.getElementById('paymentDate').value,
        notes: document.getElementById('paymentNotes').value,
        status: 'paid'
    };
    
    try {
        await DB.addPayment(payment);
        closeModal('paymentModal');
        renderPayments();
        showToast('تم تسجيل الدفعة بنجاح');
    } catch (error) {
        console.error('خطأ في حفظ الدفعة:', error);
        showToast('حدث خطأ في تسجيل الدفعة', 'error');
    }
}

async function downloadReceipt(paymentId) {
    const payment = await DB.getRecord('payments', paymentId);
    if (!payment) return;
    
    const resident = await DB.getRecord('residents', payment.residentId);
    const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    
    const receiptText = `
════════════════════════════════════════
           وصل أداء المساهمة الشهرية
════════════════════════════════════════

رقم الوصل: ${payment.receiptNumber}
التاريخ: ${new Date(payment.date).toLocaleDateString('ar-MA')}

────────────────────────────────────────
الساكن: ${resident ? resident.fullName : '-'}
رقم الشقة: ${resident ? resident.apartmentNumber : '-'}
────────────────────────────────────────

الشهر: ${monthNames[payment.month - 1]} ${payment.year}
المبلغ: ${parseFloat(payment.amount).toLocaleString()} درهم

${payment.notes ? `ملاحظات: ${payment.notes}` : ''}

════════════════════════════════════════
           شكراً لتعاونكم
════════════════════════════════════════
    `.trim();
    
    const blob = new Blob([receiptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt-${payment.receiptNumber}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('تم تحميل الوصل');
}

// ========== المصاريف ==========

async function renderExpenses() {
    try {
        const expenses = await DB.getAllRecords('expenses');
        const category = document.getElementById('expenseCategory')?.value || '';
        const month = document.getElementById('expenseMonth')?.value || '';
        
        let filtered = expenses;
        if (category) {
            filtered = filtered.filter(e => e.category === category);
        }
        if (month) {
            filtered = filtered.filter(e => new Date(e.date).getMonth() + 1 === parseInt(month));
        }
        
        const total = filtered.reduce((sum, e) => sum + parseFloat(e.amount || 0), 0);
        document.getElementById('totalExpenses').textContent = total.toLocaleString();
        document.getElementById('expensesCount').textContent = `${filtered.length} مصروف`;
        
        // تصنيفات المصاريف
        const categories = {
            electricity: { name: 'الكهرباء', icon: '⚡', total: 0 },
            water: { name: 'الماء', icon: '💧', total: 0 },
            cleaning: { name: 'النظافة', icon: '🧹', total: 0 },
            maintenance: { name: 'الصيانة', icon: '🔧', total: 0 },
            elevator: { name: 'المصعد', icon: '🛗', total: 0 },
            other: { name: 'أخرى', icon: '📦', total: 0 }
        };
        
        expenses.forEach(e => {
            if (categories[e.category]) {
                categories[e.category].total += parseFloat(e.amount || 0);
            }
        });
        
        const catContainer = document.getElementById('expenseCategories');
        catContainer.innerHTML = Object.entries(categories)
            .filter(([_, c]) => c.total > 0)
            .map(([key, c]) => `
                <div class="expense-cat">
                    <div class="expense-cat-icon">${c.icon}</div>
                    <div class="expense-cat-info">
                        <p>${c.name}</p>
                        <span>${c.total.toLocaleString()}</span>
                    </div>
                </div>
            `).join('') || '';
        
        const list = document.getElementById('expensesList');
        
        if (filtered.length === 0) {
            list.innerHTML = '<p class="empty-message">لا توجد مصاريف مسجلة</p>';
            return;
        }
        
        list.innerHTML = filtered.map(e => `
            <div class="list-item">
                <div class="list-item-info">
                    <h4>${categories[e.category]?.icon || '📦'} ${e.description}</h4>
                    <p>${categories[e.category]?.name || e.category} • ${new Date(e.date).toLocaleDateString('ar-MA')}</p>
                </div>
                <div style="text-align:left;">
                    <span style="font-weight:600;color:var(--danger)">${parseFloat(e.amount).toLocaleString()} درهم</span>
                    <div style="margin-top:8px">
                        <button class="icon-btn" onclick="deleteExpense('${e.id}')" style="background:#fee2e2;color:var(--danger)"><i class="fas fa-trash"></i></button>
                    </div>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('خطأ في تحميل المصاريف:', error);
    }
}

function filterExpenses() {
    renderExpenses();
}

function openExpenseModal() {
    document.getElementById('expenseForm').reset();
    document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('expenseModal').classList.remove('hidden');
}

async function saveExpense(e) {
    e.preventDefault();
    
    const expense = {
        category: document.getElementById('expenseCategorySelect').value,
        description: document.getElementById('expenseDescription').value,
        amount: parseFloat(document.getElementById('expenseAmount').value),
        date: document.getElementById('expenseDate').value
    };
    
    try {
        await DB.addExpense(expense);
        closeModal('expenseModal');
        renderExpenses();
        showToast('تم إضافة المصروف بنجاح');
    } catch (error) {
        console.error('خطأ في حفظ المصروف:', error);
        showToast('حدث خطأ في حفظ المصروف', 'error');
    }
}

async function deleteExpense(id) {
    showConfirm('هل أنت متأكد من حذف هذا المصروف؟', async () => {
        try {
            await DB.deleteExpense(id);
            renderExpenses();
            showToast('تم حذف المصروف');
        } catch (error) {
            showToast('حدث خطأ في الحذف', 'error');
        }
    });
}

// ========== الإعلانات ==========

async function renderAnnouncements() {
    try {
        const announcements = await DB.getAllRecords('announcements');
        document.getElementById('announcementsCount').textContent = `${announcements.length} إعلان`;
        
        const list = document.getElementById('announcementsList');
        
        if (announcements.length === 0) {
            list.innerHTML = '<p class="empty-message">لا توجد إعلانات</p>';
            return;
        }
        
        const typeIcons = { general: 'fa-info-circle', urgent: 'fa-exclamation-triangle', maintenance: 'fa-wrench' };
        const typeLabels = { general: 'عام', urgent: 'مستعجل', maintenance: 'صيانة' };
        
        list.innerHTML = announcements.sort((a, b) => new Date(b.date) - new Date(a.date)).map(a => `
            <div class="announcement-item">
                <div class="announcement-icon ${a.type}"><i class="fas ${typeIcons[a.type]}"></i></div>
                <div class="announcement-content">
                    <h4>${a.title} <span class="badge ${a.type === 'urgent' ? 'red' : a.type === 'maintenance' ? 'yellow' : 'blue'}">${typeLabels[a.type]}</span></h4>
                    <p>${a.content}</p>
                    <span class="date">${new Date(a.date).toLocaleDateString('ar-MA')}</span>
                    <button class="icon-btn" onclick="deleteAnnouncement('${a.id}')" style="margin-top:8px;background:#fee2e2;color:var(--danger)"><i class="fas fa-trash"></i></button>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('خطأ في تحميل الإعلانات:', error);
    }
}

function openAnnouncementModal() {
    document.getElementById('announcementForm').reset();
    document.getElementById('announcementModal').classList.remove('hidden');
}

async function saveAnnouncement(e) {
    e.preventDefault();
    
    const announcement = {
        title: document.getElementById('announcementTitle').value,
        type: document.getElementById('announcementType').value,
        content: document.getElementById('announcementContent').value
    };
    
    try {
        await DB.addAnnouncement(announcement);
        closeModal('announcementModal');
        renderAnnouncements();
        showToast('تم نشر الإعلان بنجاح');
    } catch (error) {
        showToast('حدث خطأ في نشر الإعلان', 'error');
    }
}

async function deleteAnnouncement(id) {
    showConfirm('هل أنت متأكد من حذف هذا الإعلان؟', async () => {
        try {
            await DB.deleteAnnouncement(id);
            renderAnnouncements();
            showToast('تم حذف الإعلان');
        } catch (error) {
            showToast('حدث خطأ في الحذف', 'error');
        }
    });
}

// ========== الصيانة ==========

async function renderMaintenance() {
    try {
        const requests = await DB.getAllRecords('maintenance');
        
        document.getElementById('pendingCount').textContent = requests.filter(r => r.status === 'pending').length;
        document.getElementById('inProgressCount').textContent = requests.filter(r => r.status === 'in_progress').length;
        document.getElementById('completedCount').textContent = requests.filter(r => r.status === 'completed').length;
        document.getElementById('maintenanceCount').textContent = `${requests.length} طلب`;
        
        const statusFilter = document.getElementById('maintenanceStatus')?.value || '';
        const priorityFilter = document.getElementById('maintenancePriority')?.value || '';
        
        let filtered = requests;
        if (statusFilter) filtered = filtered.filter(r => r.status === statusFilter);
        if (priorityFilter) filtered = filtered.filter(r => r.priority === priorityFilter);
        
        const list = document.getElementById('maintenanceList');
        
        if (filtered.length === 0) {
            list.innerHTML = '<p class="empty-message">لا توجد طلبات صيانة</p>';
            return;
        }
        
        const statusLabels = { pending: 'قيد الانتظار', in_progress: 'جاري التنفيذ', completed: 'مكتمل' };
        const statusClasses = { pending: 'yellow', in_progress: 'blue', completed: 'green' };
        const priorityLabels = { low: 'منخفض', normal: 'عادي', high: 'مرتفع', urgent: 'مستعجل' };
        const priorityClasses = { low: 'gray', normal: 'blue', high: 'orange', urgent: 'red' };
        
        list.innerHTML = '';
        
        for (const m of filtered) {
            const resident = m.residentId ? await DB.getRecord('residents', m.residentId) : null;
            list.innerHTML += `
                <div class="maintenance-item">
                    <div class="maintenance-header">
                        <span class="badge ${priorityClasses[m.priority]}">${priorityLabels[m.priority]}</span>
                        <span class="badge ${statusClasses[m.status]}">${statusLabels[m.status]}</span>
                    </div>
                    <div class="maintenance-title">${m.title}</div>
                    <div class="maintenance-desc">${m.description}</div>
                    <div class="maintenance-info">
                        <span><i class="fas fa-user"></i> ${resident ? resident.fullName : '-'}</span>
                        <span><i class="fas fa-home"></i> شقة ${resident ? resident.apartmentNumber : '-'}</span>
                    </div>
                    ${m.status !== 'completed' ? `
                        <div class="maintenance-actions">
                            ${m.status === 'pending' ? `<button class="primary-btn" onclick="updateMaintenanceStatus('${m.id}', 'in_progress')">بدء التنفيذ</button>` : ''}
                            ${m.status === 'in_progress' ? `<button class="primary-btn" style="background:var(--success)" onclick="updateMaintenanceStatus('${m.id}', 'completed')">إتمام العمل</button>` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }
        
    } catch (error) {
        console.error('خطأ في تحميل طلبات الصيانة:', error);
    }
}

function filterMaintenance() {
    renderMaintenance();
}

async function openMaintenanceModal() {
    const residents = await DB.getAllRecords('residents');
    const select = document.getElementById('maintenanceResident');
    select.innerHTML = '<option value="">غير محدد</option>';
    residents.filter(r => r.isActive).forEach(r => {
        select.innerHTML += `<option value="${r.id}">${r.fullName} - شقة ${r.apartmentNumber}</option>`;
    });
    
    document.getElementById('maintenanceForm').reset();
    document.getElementById('maintenanceModal').classList.remove('hidden');
}

async function saveMaintenance(e) {
    e.preventDefault();
    
    const request = {
        title: document.getElementById('maintenanceTitle').value,
        description: document.getElementById('maintenanceDescription').value,
        location: document.getElementById('maintenanceLocation').value,
        residentId: document.getElementById('maintenanceResident').value,
        priority: document.getElementById('maintenancePriority').value,
        status: 'pending'
    };
    
    try {
        await DB.addMaintenanceRequest(request);
        closeModal('maintenanceModal');
        renderMaintenance();
        showToast('تم إرسال طلب الصيانة');
    } catch (error) {
        showToast('حدث خطأ في إرسال الطلب', 'error');
    }
}

async function updateMaintenanceStatus(id, status) {
    try {
        const request = await DB.getRecord('maintenance', id);
        request.status = status;
        if (status === 'completed') {
            request.completedAt = new Date().toISOString();
        }
        await DB.updateMaintenanceRequest(request);
        renderMaintenance();
        showToast('تم تحديث حالة الطلب');
    } catch (error) {
        showToast('حدث خطأ في تحديث الحالة', 'error');
    }
}

// ========== التقارير ==========

async function updateReports() {
    try {
        const stats = await DB.getStatistics();
        
        document.getElementById('reportIncome').textContent = stats.totalIncome.toLocaleString();
        document.getElementById('reportExpenses').textContent = stats.totalExpenses.toLocaleString();
        document.getElementById('reportBalance').textContent = stats.balance.toLocaleString();
        
        updateChart('reportChartBars', stats.totalIncome, stats.totalExpenses);
        
        // توزيع المصاريف
        const expenses = await DB.getAllRecords('expenses');
        const categories = {};
        expenses.forEach(e => {
            categories[e.category] = (categories[e.category] || 0) + parseFloat(e.amount || 0);
        });
        
        const catNames = {
            electricity: 'الكهرباء',
            water: 'الماء',
            cleaning: 'النظافة',
            maintenance: 'الصيانة',
            elevator: 'المصعد',
            other: 'أخرى'
        };
        
        const breakdown = document.getElementById('expenseBreakdown');
        breakdown.innerHTML = Object.entries(categories)
            .sort((a, b) => b[1] - a[1])
            .map(([cat, total]) => `
                <div class="breakdown-item">
                    <span>${catNames[cat] || cat}</span>
                    <strong>${total.toLocaleString()} درهم</strong>
                </div>
            `).join('');
        
    } catch (error) {
        console.error('خطأ في تحديث التقارير:', error);
    }
}

async function exportReportPDF() {
    const stats = await DB.getStatistics();
    const buildingName = await DB.getSetting('buildingName') || 'عمارة النور';
    
    const reportText = `
════════════════════════════════════════
           التقرير المالي السنوي
              ${buildingName}
════════════════════════════════════════

تاريخ التقرير: ${new Date().toLocaleDateString('ar-MA')}

────────────────────────────────────────
              الملخص المالي
────────────────────────────────────────

إجمالي السكان: ${stats.totalResidents}
إجمالي المداخيل: ${stats.totalIncome.toLocaleString()} درهم
إجمالي المصاريف: ${stats.totalExpenses.toLocaleString()} درهم
الرصيد: ${stats.balance.toLocaleString()} درهم

────────────────────────────────────────
               المدفوعات
────────────────────────────────────────

عدد المدفوعات: ${stats.totalPayments}
المستحقات المعلقة: ${stats.pendingPayments}

────────────────────────────────────────
               الصيانة
────────────────────────────────────────

طلبات قيد المعالجة: ${stats.pendingMaintenance}

════════════════════════════════════════
    `.trim();
    
    downloadFile(reportText, `report-${new Date().getFullYear()}.txt`);
    showToast('تم تصدير التقرير');
}

async function exportReportExcel() {
    const stats = await DB.getStatistics();
    const data = `البيانات,القيمة\nالسكان,${stats.totalResidents}\nالمداخيل,${stats.totalIncome}\nالمصاريف,${stats.totalExpenses}\nالرصيد,${stats.balance}`;
    downloadFile(data, `report-${new Date().getFullYear()}.csv`);
    showToast('تم تصدير التقرير');
}

function downloadFile(content, filename) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// ========== الإعدادات ==========

async function updateSettings() {
    const settings = await DB.getAllSettings();
    
    document.getElementById('settingsName').value = currentUser?.name || '';
    document.getElementById('settingsEmail').value = currentUser?.email || '';
    document.getElementById('buildingName').value = settings.buildingName || '';
    document.getElementById('buildingAddress').value = settings.buildingAddress || '';
    document.getElementById('totalFloors').value = settings.totalFloors || 5;
    document.getElementById('totalApartments').value = settings.totalApartments || 20;
    document.getElementById('monthlyContribution').value = settings.monthlyContribution || 500;
    
    // إحصائيات قاعدة البيانات
    const residents = await DB.getAllRecords('residents');
    const payments = await DB.getAllRecords('payments');
    const expenses = await DB.getAllRecords('expenses');
    
    document.getElementById('dbResidents').textContent = residents.length;
    document.getElementById('dbPayments').textContent = payments.length;
    document.getElementById('dbExpenses').textContent = expenses.length;
    
    const dataSize = new Blob([JSON.stringify({ residents, payments, expenses })]).size;
    document.getElementById('dbSize').textContent = (dataSize / 1024).toFixed(2) + ' KB';
}

async function updateAccount() {
    const name = document.getElementById('settingsName').value;
    const email = document.getElementById('settingsEmail').value;
    
    if (currentUser) {
        currentUser.name = name;
        currentUser.email = email;
        await DB.updateUser(currentUser);
        document.getElementById('userName').textContent = name;
        document.getElementById('userEmail').textContent = email;
        document.getElementById('userAvatar').textContent = name.charAt(0);
        showToast('تم تحديث الحساب بنجاح');
    }
}

async function saveBuildingSettings() {
    await DB.setSetting('buildingName', document.getElementById('buildingName').value);
    await DB.setSetting('buildingAddress', document.getElementById('buildingAddress').value);
    await DB.setSetting('totalFloors', parseInt(document.getElementById('totalFloors').value));
    await DB.setSetting('totalApartments', parseInt(document.getElementById('totalApartments').value));
    await DB.setSetting('monthlyContribution', parseFloat(document.getElementById('monthlyContribution').value));
    showToast('تم حفظ الإعدادات بنجاح');
}

function showChangePassword() {
    document.getElementById('changePasswordModal').classList.remove('hidden');
}

async function changePassword(e) {
    e.preventDefault();
    
    const current = document.getElementById('currentPassword').value;
    const newPass = document.getElementById('newPassword').value;
    const confirm = document.getElementById('confirmPassword').value;
    
    if (!DB.verifyPassword(current, currentUser.password)) {
        showToast('كلمة المرور الحالية غير صحيحة', 'error');
        return;
    }
    
    if (newPass !== confirm) {
        showToast('كلمة المرور الجديدة غير متطابقة', 'error');
        return;
    }
    
    currentUser.password = DB.hashPassword(newPass);
    await DB.updateUser(currentUser);
    
    closeModal('changePasswordModal');
    showToast('تم تغيير كلمة المرور بنجاح');
}

async function backupData() {
    const data = await DB.exportAllData();
    const json = JSON.stringify(data, null, 2);
    downloadFile(json, `syndic-backup-${new Date().toISOString().split('T')[0]}.json`);
    showToast('تم إنشاء النسخة الاحتياطية');
}

async function handleRestore(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            await DB.importAllData(data);
            showToast('تم استعادة النسخة الاحتياطية');
            updateDashboard();
        } catch (error) {
            showToast('خطأ في قراءة الملف', 'error');
        }
    };
    reader.readAsText(file);
}

function confirmClearData() {
    showConfirm('هل أنت متأكد من مسح جميع البيانات؟ هذا الإجراء لا يمكن التراجع عنه!', async () => {
        await DB.clearAllData();
        await DB.seedDatabase();
        showToast('تم مسح البيانات وإعادة تهيئة النظام');
        logout();
    });
}

// ========== الأدوات المساعدة ==========

function closeModal(modalId) {
    document.getElementById(modalId).classList.add('hidden');
}

function showConfirm(message, onConfirm) {
    document.getElementById('confirmMessage').textContent = message;
    document.getElementById('confirmBtn').onclick = () => {
        closeModal('confirmModal');
        onConfirm();
    };
    document.getElementById('confirmModal').classList.remove('hidden');
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMsg = document.getElementById('toastMessage');
    const icon = toast.querySelector('i');
    
    toastMsg.textContent = message;
    icon.className = type === 'error' ? 'fas fa-exclamation-circle' : 'fas fa-check-circle';
    icon.style.color = type === 'error' ? 'var(--danger)' : 'var(--success)';
    
    toast.classList.remove('hidden');
    setTimeout(() => toast.classList.add('hidden'), 3000);
}

function showNotifications() {
    showToast('لا توجد إشعارات جديدة');
}

function initApp() {
    // تهيئة التاريخ
    const now = new Date();
    document.getElementById('paymentMonth').value = now.getMonth() + 1;
    document.getElementById('paymentYear').value = now.getFullYear();
    document.getElementById('expenseMonth').value = '';
}

// إغلاق النوافذ المنبثقة عند النقر خارجها
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.add('hidden');
        }
    });
});
