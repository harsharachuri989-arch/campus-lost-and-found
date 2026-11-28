const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

const container = document.getElementById('pendingItemsContainer');
const message = document.getElementById('message');

// CHECK ADMIN AUTHENTICATION
if (!token || !user || user.role !== 'admin') {
    window.location.replace('/admin-login.html');
} else {

    // DISPLAY MESSAGES
    function showMessage(text, type) {
        if (!message) return;

        message.textContent = text;
        message.className = type;
    }

    // CREATE REPORT INFORMATION
    function createDetail(label, value) {
        const paragraph = document.createElement('p');
        const strong = document.createElement('strong');

        strong.textContent = `${label}: `;
        paragraph.append(strong, document.createTextNode(value || 'N/A'));

        return paragraph;
    }

    // CREATE REPORT CARD
    function createItemCard(item) {
        const card = document.createElement('article');
        card.className = 'admin-item-card';

        const details = document.createElement('div');
        details.className = 'admin-item-details';

        const title = document.createElement('h3');
        title.textContent = item.itemName || 'Unnamed Item';

        details.append(
            title,
            createDetail('Type', item.type),
            createDetail('Category', item.category),
            createDetail('Description', item.description),
            createDetail('Location', item.location),
            createDetail(
                'Reported by',
                item.reportedBy?.name || item.reportedBy?.email || 'Student'
            )
        );

        card.appendChild(details);

        // ITEM IMAGE
        if (item.image) {
            const image = document.createElement('img');

            image.src = item.image;
            image.alt = item.itemName || 'Reported item';
            image.className = 'admin-item-image';
            image.loading = 'lazy';

            card.appendChild(image);
        }

        // ACTION BUTTONS
        const actions = document.createElement('div');
        actions.className = 'admin-item-actions';

        const approveButton = document.createElement('button');
        approveButton.type = 'button';
        approveButton.textContent = 'Approve';
        approveButton.className = 'primary-btn';

        const rejectButton = document.createElement('button');
        rejectButton.type = 'button';
        rejectButton.textContent = 'Reject';
        rejectButton.className = 'secondary-btn';

        approveButton.addEventListener('click', () => {
            updateItemStatus(item._id, 'approved', approveButton, rejectButton);
        });

        rejectButton.addEventListener('click', () => {
            updateItemStatus(item._id, 'rejected', approveButton, rejectButton);
        });

        actions.append(approveButton, rejectButton);
        card.appendChild(actions);

        return card;
    }

    // LOAD PENDING REPORTS
    async function loadPendingItems() {
        container.innerHTML = '<p>Loading reports...</p>';

        try {
            const response = await fetch('/api/items/admin/pending', {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (response.status === 401 || response.status === 403) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                window.location.replace('/admin-login.html');
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || 'Unable to load reports.');
            }

            container.innerHTML = '';

            if (!Array.isArray(data.items) || data.items.length === 0) {
                const emptyState = document.createElement('div');
                emptyState.className = 'admin-items-empty';

                const heading = document.createElement('h3');
                heading.textContent = 'No Pending Reports';

                const description = document.createElement('p');
                description.textContent =
                    'There are currently no reports waiting for approval.';

                emptyState.append(heading, description);
                container.appendChild(emptyState);

                return;
            }

            data.items.forEach(item => {
                container.appendChild(createItemCard(item));
            });

        } catch (error) {
            container.innerHTML = '';
            showMessage(error.message, 'error');
        }
    }

    // APPROVE OR REJECT A REPORT
    async function updateItemStatus(itemId, status, approveButton, rejectButton) {
        const confirmed = confirm(
            `Are you sure you want to ${status} this report?`
        );

        if (!confirmed) return;

        approveButton.disabled = true;
        rejectButton.disabled = true;

        try {
            const response = await fetch(`/api/items/${itemId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ status })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Unable to update report.');
            }

            showMessage(
                data.message || `Report ${status} successfully.`,
                'success'
            );

            await loadPendingItems();

        } catch (error) {
            showMessage(error.message, 'error');

            approveButton.disabled = false;
            rejectButton.disabled = false;
        }
    }

    // INITIAL LOAD
    loadPendingItems();
}