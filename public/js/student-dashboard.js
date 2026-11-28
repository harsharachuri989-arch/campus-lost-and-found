const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

const studentName = document.getElementById('studentName');
const totalReports = document.getElementById('totalReports');
const totalClaims = document.getElementById('totalClaims');
const reportedItems = document.getElementById('reportedItems');
const myClaims = document.getElementById('myClaims');


// ======================================
// AUTHENTICATION CHECK
// ======================================

if (!token || !user || user.role !== 'student') {

    window.location.replace('/login.html');

} else {

    const name =
        user.name ||
        `${user.firstName || ''} ${user.lastName || ''}`.trim() ||
        'Student';

    const email = user.email || 'Email unavailable';

    studentName.textContent = name;


    // ======================================
    // PROFILE MENU
    // ======================================

    const profileTrigger = document.getElementById('studentProfileTrigger');
    const accountDropdown = document.getElementById('studentAccountDropdown');
    const accountArea = document.getElementById('studentAccountArea');

    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join('') || 'S';

    document.getElementById('studentAvatar').textContent = initials;
    document.getElementById('studentAccountAvatar').textContent = initials;
    document.getElementById('accountStudentName').textContent = name;
    document.getElementById('accountStudentEmail').textContent = email;


    profileTrigger.addEventListener('click', (event) => {

        event.stopPropagation();

        const isOpen = accountDropdown.classList.toggle('show');

        profileTrigger.setAttribute('aria-expanded', isOpen);

    });


    document.addEventListener('click', (event) => {

        if (!accountArea.contains(event.target)) {

            accountDropdown.classList.remove('show');

            profileTrigger.setAttribute('aria-expanded', 'false');

        }

    });


    // ======================================
    // HELPER FUNCTIONS
    // ======================================

    function escapeHTML(value) {

        return String(value ?? '').replace(/[&<>"']/g, character => {

            const entities = {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            };

            return entities[character];

        });

    }


    function formatDate(dateStr) {

        if (!dateStr) return 'N/A';

        const date = new Date(dateStr);

        if (Number.isNaN(date.getTime())) return escapeHTML(dateStr);

        return date.toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

    }


    function getReportStatus(status) {

        const statuses = {
            approved: 'Approved',
            pending: 'Pending',
            claimed: 'Claimed',
            rejected: 'Rejected',
            returned: 'Returned'
        };

        return statuses[status] || status || 'Unknown';

    }


    function getClaimStatus(status) {

        const statuses = {
            pending: 'Pending Verification',
            approved: 'Claim Approved',
            rejected: 'Claim Rejected',
            received: 'Item Received'
        };

        return statuses[status] || status || 'Unknown';

    }


    // ======================================
    // LOAD DASHBOARD DATA
    // ======================================

    async function loadDashboard() {

        try {

            const response = await fetch('/api/dashboard', {

                headers: {
                    'Authorization': `Bearer ${token}`
                }

            });


            if (response.status === 401) {

                localStorage.removeItem('token');
                localStorage.removeItem('user');

                window.location.replace('/login.html');

                return;

            }


            const data = await response.json();

            if (!response.ok) {

                throw new Error(data.message || 'Unable to load dashboard');

            }


            const dashboard = data.dashboard || {};


            // STATISTICS
            totalReports.textContent = dashboard.totalReportedItems ?? 0;

            totalClaims.textContent = dashboard.totalClaims ?? 0;


            // ======================================
            // REPORTED ITEMS
            // ======================================

            if (!dashboard.reportedItems || dashboard.reportedItems.length === 0) {

                reportedItems.innerHTML = `

                    <div class="dashboard-empty-state">

                        <div class="empty-state-icon">📦</div>

                        <h3>No reported items yet</h3>

                        <p>
                            Items you report will appear here.
                            Start by reporting a lost or found item.
                        </p>

                        <a href="/report.html" class="empty-state-button">
                            Report an Item →
                        </a>

                    </div>

                `;

            } else {

                reportedItems.innerHTML = `

                    <div class="student-item-grid">

                        ${dashboard.reportedItems.map(item => {

                            const status = escapeHTML(item.status || 'pending');

                            const type = escapeHTML(item.type || 'item');

                            const image = item.image
                                ? `<img class="student-item-image"
                                        src="${escapeHTML(item.image)}"
                                        alt="${escapeHTML(item.itemName)}"
                                        loading="lazy">`
                                : `<div class="student-item-no-image">
                                        <span>📦</span>
                                        <p>No image available</p>
                                   </div>`;

                            return `

                                <article class="student-item-card">

                                    <div class="student-item-card-top">

                                        <span class="student-item-type">
                                            ${type.toUpperCase()}
                                        </span>

                                        <span class="student-status-badge status-${status}">
                                            ${escapeHTML(getReportStatus(status))}
                                        </span>

                                    </div>

                                    ${image}

                                    <div class="student-item-details">

                                        <h3>${escapeHTML(item.itemName)}</h3>

                                        <p>
                                            <strong>Category:</strong>
                                            ${escapeHTML(item.category || 'N/A')}
                                        </p>

                                        <p>
                                            <strong>Location:</strong>
                                            ${escapeHTML(item.location || 'N/A')}
                                        </p>

                                        <p>
                                            <strong>Date:</strong>
                                            ${formatDate(item.date)}
                                        </p>

                                        <p class="student-item-description">
                                            ${escapeHTML(item.description || 'No description provided.')}
                                        </p>

                                    </div>

                                </article>

                            `;

                        }).join('')}

                    </div>

                `;

            }


            // ======================================
            // CLAIMS
            // ======================================

            if (!dashboard.myClaims || dashboard.myClaims.length === 0) {

                myClaims.innerHTML = `

                    <div class="dashboard-empty-state">

                        <div class="empty-state-icon">🔍</div>

                        <h3>No claims submitted yet</h3>

                        <p>
                            When you submit a claim for a found item,
                            its progress will appear here.
                        </p>

                        <a href="/browse.html" class="empty-state-button">
                            Browse Found Items →
                        </a>

                    </div>

                `;

            } else {

                myClaims.innerHTML = `

                    <div class="student-item-grid">

                        ${dashboard.myClaims.map(claim => {

                            const status = escapeHTML(claim.status || 'pending');

                            const item = claim.item;

                            let statusMessage = '';

                            if (status === 'approved') {

                                statusMessage = `

                                    <div class="claim-information claim-approved-message">
                                        Your claim has been approved.
                                        Please visit the admin desk to collect your item.
                                    </div>

                                `;

                            } else if (status === 'received' && claim.handoverDate) {

                                statusMessage = `

                                    <div class="claim-information claim-received-message">
                                        ✓ Item successfully handed over.
                                        <br>
                                        <strong>Received on:</strong>
                                        ${formatDate(claim.handoverDate)}
                                    </div>

                                `;

                            } else if (status === 'rejected') {

                                statusMessage = `

                                    <div class="claim-information claim-rejected-message">
                                        Your claim was not approved.
                                        Check the administrator's note below if available.
                                    </div>

                                `;

                            } else {

                                statusMessage = `

                                    <div class="claim-information claim-pending-message">
                                        Your claim is waiting for administrator verification.
                                    </div>

                                `;

                            }


                            return `

                                <article class="student-item-card student-claim-card">

                                    <div class="student-item-card-top">

                                        <span class="student-status-badge status-${status}">
                                            ${escapeHTML(getClaimStatus(status))}
                                        </span>

                                    </div>

                                    <div class="student-item-details">

                                        <h3>
                                            ${escapeHTML(item ? item.itemName : 'Item removed')}
                                        </h3>

                                        ${item ? `

                                            <p>
                                                <strong>Category:</strong>
                                                ${escapeHTML(item.category || 'N/A')}
                                            </p>

                                            <p>
                                                <strong>Location:</strong>
                                                ${escapeHTML(item.location || 'N/A')}
                                            </p>

                                        ` : ''}

                                        <div class="claim-proof">

                                            <strong>My Claim Proof</strong>

                                            <p>
                                                ${escapeHTML(claim.claimDescription || 'No claim description provided.')}
                                            </p>

                                        </div>

                                        ${statusMessage}

                                        ${claim.adminRemark ? `

                                            <div class="claim-admin-note">
                                                <strong>Administrator's Note</strong>
                                                <p>${escapeHTML(claim.adminRemark)}</p>
                                            </div>

                                        ` : ''}

                                        <p class="claim-submitted-date">
                                            Submitted: ${formatDate(claim.createdAt)}
                                        </p>

                                    </div>

                                </article>

                            `;

                        }).join('')}

                    </div>

                `;

            }

        } catch (error) {

            console.error('Dashboard error:', error);

            reportedItems.innerHTML = `

                <div class="dashboard-error-state">
                    Unable to load reported items. ${escapeHTML(error.message)}
                </div>

            `;

            myClaims.innerHTML = `

                <div class="dashboard-error-state">
                    Unable to load claims. Please refresh the page.
                </div>

            `;

        }

    }


    // LOAD DATA
    loadDashboard();

}