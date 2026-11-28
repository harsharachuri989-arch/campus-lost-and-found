// CHECK ADMIN AUTHENTICATION
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');

if (!token || user.role !== 'admin') {
    window.location.href = '/admin-login.html';
}

const totalStudents = document.getElementById('totalStudents');
const totalItems = document.getElementById('totalItems');
const totalLostItems = document.getElementById('totalLostItems');
const totalFoundItems = document.getElementById('totalFoundItems');
const pendingClaims = document.getElementById('pendingClaims');
const approvedClaims = document.getElementById('approvedClaims');
const rejectedClaims = document.getElementById('rejectedClaims');
const adminMessage = document.getElementById('adminMessage');

// DISPLAY NOTIFICATION MESSAGE
function showMessage(text, type = 'error') {
    if (!adminMessage) return;

    adminMessage.textContent = text;
    adminMessage.style.color = type === 'success' ? '#176344' : '#b42318';
    adminMessage.style.marginTop = '15px';
    adminMessage.style.fontWeight = 'bold';
}

// FETCH DASHBOARD STATISTICS
async function loadAdminDashboard() {
    try {
        const response = await fetch('/api/admin/dashboard', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 401 || response.status === 403) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/admin-login.html';
            return;
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to load dashboard statistics.');
        }

        const stats = data.statistics || {};

        if (totalStudents) totalStudents.textContent = stats.totalStudents ?? 0;
        if (totalItems) totalItems.textContent = stats.totalItems ?? 0;
        if (totalLostItems) totalLostItems.textContent = stats.totalLostItems ?? 0;
        if (totalFoundItems) totalFoundItems.textContent = stats.totalFoundItems ?? 0;
        if (pendingClaims) pendingClaims.textContent = stats.pendingClaims ?? 0;
        if (approvedClaims) approvedClaims.textContent = stats.approvedClaims ?? 0;
        if (rejectedClaims) rejectedClaims.textContent = stats.rejectedClaims ?? 0;

    } catch (error) {
        console.error('Admin dashboard error:', error);
        showMessage(error.message, 'error');
    }
}

// LOAD STATISTICS ON PAGE LOAD
loadAdminDashboard();