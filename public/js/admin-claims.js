// CHECK ADMIN LOGIN
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || '{}');

if (!token || user.role !== 'admin') {
    window.location.href = '/admin-login.html';
}

const claimsContainer = document.getElementById('claimsContainer');
const message = document.getElementById('message');

// DISPLAY MESSAGE
function showMessage(text, type) {
    if (!message) return;

    message.textContent = text;
    message.className = type;
}

// FORMAT DATE
function formatDate(dateStr) {
    if (!dateStr) return 'N/A';

    const date = new Date(dateStr);

    if (Number.isNaN(date.getTime())) return dateStr;

    return date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// CREATE TEXT DETAILS SAFELY
function createDetail(label, value) {
    const paragraph = document.createElement('p');

    const strong = document.createElement('strong');
    strong.textContent = label + ': ';

    paragraph.append(
        strong,
        document.createTextNode(value || 'N/A')
    );

    return paragraph;
}

// LOAD STUDENT CLAIMS
async function loadClaims() {
    try {
        const response = await fetch('/api/claims', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to load claims.');
        }

        claimsContainer.innerHTML = '';

        if (!data.claims || data.claims.length === 0) {
            const emptyMessage = document.createElement('p');

            emptyMessage.className = 'claims-empty';
            emptyMessage.textContent = 'No student claims available.';

            claimsContainer.appendChild(emptyMessage);
            return;
        }

        data.claims.forEach(claim => {

            // CREATE CLAIM CARD
            const card = document.createElement('div');
            card.className = 'admin-claim-card';

            // STATUS BADGE
            const statusBadge = document.createElement('span');
            statusBadge.className = `claim-status ${claim.status}`;

            const statusNames = {
                pending: 'PENDING REVIEW',
                approved: 'APPROVED',
                rejected: 'REJECTED',
                received: 'RECEIVED'
            };

            statusBadge.textContent =
                statusNames[claim.status] || claim.status;

            // ITEM NAME
            const itemName = document.createElement('h3');
            itemName.textContent =
                claim.item?.itemName || 'Unknown Item';

            // STUDENT DETAILS
            const studentName =
                claim.claimedBy?.name ||
                claim.claimedBy?.email ||
                'Unknown';

            const details = document.createElement('div');
            details.className = 'claim-details';

            details.append(
                createDetail('Student', studentName),
                createDetail('Claim Description', claim.claimDescription)
            );

            card.append(statusBadge, itemName, details);

            // ADMIN REMARK
            if (claim.adminRemark) {
                card.appendChild(
                    createDetail('Admin Note', claim.adminRemark)
                );
            }

            // HANDOVER DATE
            if (claim.status === 'received' && claim.handoverDate) {
                const handover = createDetail(
                    'Handover Completed',
                    formatDate(claim.handoverDate)
                );

                handover.className = 'handover-date';
                card.appendChild(handover);
            }

            // ACTION BUTTONS
            const actions = document.createElement('div');
            actions.className = 'claim-actions';

            // PENDING: APPROVE + REJECT
            if (claim.status === 'pending') {

                const approveButton = document.createElement('button');
                approveButton.textContent = 'Approve';
                approveButton.className = 'claim-approve-btn';

                approveButton.addEventListener('click', () => {
                    updateClaimStatus(claim._id, 'approved');
                });

                const rejectButton = document.createElement('button');
                rejectButton.textContent = 'Reject';
                rejectButton.className = 'claim-reject-btn';

                rejectButton.addEventListener('click', () => {
                    updateClaimStatus(claim._id, 'rejected');
                });

                actions.append(approveButton, rejectButton);
            }

            // APPROVED: REJECT + MARK AS RECEIVED
            else if (claim.status === 'approved') {

                const rejectButton = document.createElement('button');
                rejectButton.textContent = 'Reject';
                rejectButton.className = 'claim-reject-btn';

                rejectButton.addEventListener('click', () => {
                    updateClaimStatus(claim._id, 'rejected');
                });

                const receivedButton = document.createElement('button');
                receivedButton.textContent = 'Mark as Received';
                receivedButton.className = 'claim-received-btn';

                receivedButton.addEventListener('click', () => {
                    markClaimReceived(claim._id);
                });

                actions.append(rejectButton, receivedButton);
            }

            // ADD ACTIONS TO CARD
            if (actions.children.length > 0) {
                card.appendChild(actions);
            }

            claimsContainer.appendChild(card);
        });

    } catch (error) {
        showMessage(error.message, 'error');
    }
}

// APPROVE OR REJECT CLAIM
async function updateClaimStatus(claimId, status) {

    if (!confirm(`Are you sure you want to ${status} this claim?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/claims/${claimId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to update claim.');
        }

        showMessage(data.message, 'success');

        await loadClaims();

    } catch (error) {
        showMessage(error.message, 'error');
    }
}

// MARK CLAIM AS RECEIVED
async function markClaimReceived(claimId) {

    if (!confirm('Confirm that the student has physically received this item?')) {
        return;
    }

    try {
        const response = await fetch(`/api/claims/${claimId}/handover`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to confirm handover.');
        }

        showMessage(data.message, 'success');

        await loadClaims();

    } catch (error) {
        showMessage(error.message, 'error');
    }
}

// INITIAL LOAD
loadClaims();