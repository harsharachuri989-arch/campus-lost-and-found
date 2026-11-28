// GET HTML ELEMENTS
const itemsContainer = document.getElementById("itemsContainer");
const allItemsContainer = document.getElementById("allItemsContainer");

const categoryFilter = document.getElementById("categoryFilter");
const typeFilter = document.getElementById("typeFilter");
const searchInput = document.getElementById("searchInput");

// CLAIM MODAL ELEMENTS
const claimModal = document.getElementById("claimModal");
const claimForm = document.getElementById("claimForm");
const claimItemId = document.getElementById("claimItemId");
const claimModalItemName = document.getElementById("claimModalItemName");
const claimDescription = document.getElementById("claimDescription");
const closeClaimModalBtn = document.getElementById("closeClaimModalBtn");
const claimModalMessage = document.getElementById("claimModalMessage");

// STORE ITEMS FROM MONGODB
let allItems = [];

// CURRENT USER SESSION
const currentUser = JSON.parse(localStorage.getItem('user') || 'null');
const authToken = localStorage.getItem('token');

// FETCH ITEMS FROM BACKEND
async function fetchItems() {
    try {
        let endpoint = '/api/items';
        const headers = {};

        // Administrators can view all reports including pending and rejected
        if (currentUser?.role === 'admin' && authToken) {
            endpoint = '/api/items/admin/all';
            headers.Authorization = `Bearer ${authToken}`;
        }

        const response = await fetch(endpoint, { headers });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Unable to fetch items');
        }

        allItems = data.items || [];
        filterItems();

    } catch (error) {
        console.error('Error loading items:', error);

        if (allItemsContainer) {
            allItemsContainer.innerHTML =
                '<p style="grid-column: 1 / -1; text-align: center; color: #b42318;">Unable to load items. Please try again later.</p>';
        }
    }
}

// FORMAT DATE CLEANLY
function formatDate(dateString) {
    if (!dateString) return 'Date not specified';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return dateString;
    return date.toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
}

// DISPLAY ITEMS
function displayItems(items) {

    if (itemsContainer) {
        itemsContainer.innerHTML = '';
    }

    if (allItemsContainer) {
        allItemsContainer.innerHTML = '';
    }

    if (items.length === 0) {
        const emptyMsg = '<p style="grid-column: 1 / -1; text-align: center; color: #64756c; padding: 30px;">No reported items match your criteria.</p>';
        if (allItemsContainer) allItemsContainer.innerHTML = emptyMsg;
        if (itemsContainer) itemsContainer.innerHTML = emptyMsg;
        return;
    }

    items.forEach(item => {
        const card = document.createElement("div");
        card.className = "item-card";

        // Status badge
        const statusBadge = document.createElement("span");
        statusBadge.className = "item-status";

        if (currentUser?.role === 'admin') {
            statusBadge.textContent = `${(item.type || '').toUpperCase()} • ${(item.status || 'APPROVED').toUpperCase()}`;
            if (item.status === 'pending') {
                statusBadge.style.background = '#fff4db';
                statusBadge.style.color = '#8a5b00';
            } else if (item.status === 'rejected') {
                statusBadge.style.background = '#ffe3e0';
                statusBadge.style.color = '#b42318';
            } else if (item.status === 'claimed') {
                statusBadge.style.background = '#e3effc';
                statusBadge.style.color = '#155da1';
            }
        } else {
            statusBadge.textContent = item.status === 'claimed' ? 'CLAIMED' : (item.type || '').toUpperCase();
            if (item.status === 'claimed') {
                statusBadge.style.background = '#e3effc';
                statusBadge.style.color = '#155da1';
            }
        }

        // Image
        let imageElement = null;
        if (item.image) {
            imageElement = document.createElement("img");
            imageElement.src = item.image;
            imageElement.alt = item.itemName || 'Reported item';
            imageElement.style.width = "100%";
            imageElement.style.height = "190px";
            imageElement.style.objectFit = "cover";
            imageElement.style.borderRadius = "10px";
            imageElement.style.marginBottom = "12px";
        }

        // Details
        const name = document.createElement("h3");
        name.textContent = item.itemName || 'Unnamed Item';

        const category = document.createElement("p");
        category.innerHTML = `<strong>Category:</strong> ${item.category || 'N/A'}`;

        const location = document.createElement("p");
        location.innerHTML = `<strong>Location:</strong> ${item.location || 'N/A'}`;

        const date = document.createElement("p");
        date.innerHTML = `<strong>Date:</strong> ${formatDate(item.date)}`;

        const description = document.createElement("p");
        description.textContent = item.description || '';

        card.appendChild(statusBadge);
        if (imageElement) card.appendChild(imageElement);
        card.appendChild(name);
        card.appendChild(category);
        card.appendChild(location);
        card.appendChild(date);
        card.appendChild(description);

        // Show reporter info for admins
        if (currentUser?.role === 'admin' && item.reportedBy) {
            const reporter = document.createElement("p");
            reporter.style.fontSize = "12px";
            reporter.style.color = "#174b36";
            reporter.style.fontWeight = "bold";
            reporter.textContent = `Reported by: ${item.reportedBy.name || item.reportedBy.email || 'Student'}`;
            card.appendChild(reporter);
        }

        // CLAIM BUTTON (Only for found items that are approved)
        if (item.type === 'found' && item.status === 'approved') {
            const currentUserId = currentUser?.id || currentUser?._id;
            const reporterId = typeof item.reportedBy === 'object' ? (item.reportedBy?._id || item.reportedBy?.id) : item.reportedBy;
            const isReporter = currentUserId && reporterId && String(currentUserId) === String(reporterId);

            if (isReporter) {
                const reporterNote = document.createElement("p");
                reporterNote.style.fontSize = "12px";
                reporterNote.style.color = "#657168";
                reporterNote.style.fontStyle = "italic";
                reporterNote.style.marginTop = "10px";
                reporterNote.textContent = "(You reported this item)";
                card.appendChild(reporterNote);
            } else if (currentUser?.role !== 'admin') {
                const claimBtn = document.createElement("button");
                claimBtn.className = "primary-btn";
                claimBtn.style.width = "100%";
                claimBtn.style.marginTop = "14px";
                claimBtn.style.cursor = "pointer";
                claimBtn.style.border = "none";
                claimBtn.style.textAlign = "center";
                claimBtn.textContent = "Claim This Item";

                claimBtn.addEventListener("click", () => {
                    openClaimModal(item);
                });

                card.appendChild(claimBtn);
            }
        }

        if (itemsContainer) {
            itemsContainer.appendChild(card.cloneNode(true));
        }

        if (allItemsContainer) {
            allItemsContainer.appendChild(card);
        }
    });
}

// OPEN CLAIM MODAL
function openClaimModal(item) {
    if (!currentUser || !authToken) {
        alert("Please log in as a student to claim this item.");
        window.location.href = "/login.html";
        return;
    }

    if (currentUser.role !== 'student') {
        alert("Only students can submit claims.");
        return;
    }

    if (!claimModal) return;

    claimItemId.value = item._id;
    claimModalItemName.textContent = `Item: ${item.itemName} (${item.location})`;
    claimDescription.value = '';
    claimModalMessage.textContent = '';
    claimModal.style.display = 'flex';
}

// CLOSE CLAIM MODAL
function closeClaimModal() {
    if (!claimModal) return;
    claimModal.style.display = 'none';
    claimItemId.value = '';
    claimDescription.value = '';
    claimModalMessage.textContent = '';
}

if (closeClaimModalBtn) {
    closeClaimModalBtn.addEventListener('click', closeClaimModal);
}

if (claimModal) {
    claimModal.addEventListener('click', (event) => {
        if (event.target === claimModal) {
            closeClaimModal();
        }
    });
}

// SUBMIT CLAIM FORM
if (claimForm) {
    claimForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        const itemId = claimItemId.value;
        const description = claimDescription.value.trim();

        if (!itemId || !description) {
            claimModalMessage.textContent = 'Please provide details proving ownership.';
            claimModalMessage.style.color = '#b42318';
            return;
        }

        const submitBtn = claimForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting Claim...';

        try {
            const response = await fetch('/api/claims', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${authToken}`
                },
                body: JSON.stringify({
                    itemId,
                    claimDescription: description
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Unable to submit claim.');
            }

            claimModalMessage.textContent = 'Claim submitted successfully! The admin will review it.';
            claimModalMessage.style.color = '#176344';

            setTimeout(() => {
                closeClaimModal();
                fetchItems();
            }, 1600);

        } catch (error) {
            claimModalMessage.textContent = error.message;
            claimModalMessage.style.color = '#b42318';
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Submit Claim';
        }
    });
}

// FILTER ITEMS BY CATEGORY, TYPE AND KEYWORD SEARCH
function filterItems() {
    const category = categoryFilter?.value || '';
    const type = typeFilter?.value || '';
    const search = searchInput?.value.trim().toLowerCase() || '';

    const filteredItems = allItems.filter(item => {
        const matchesCategory = !category || item.category === category;
        const matchesType = !type || item.type === type;
        const matchesSearch = !search ||
            (item.itemName && item.itemName.toLowerCase().includes(search)) ||
            (item.description && item.description.toLowerCase().includes(search)) ||
            (item.location && item.location.toLowerCase().includes(search));

        return matchesCategory && matchesType && matchesSearch;
    });

    displayItems(filteredItems);
}

// FILTER EVENT LISTENERS
if (categoryFilter) {
    categoryFilter.addEventListener("change", filterItems);
}

if (typeFilter) {
    typeFilter.addEventListener("change", filterItems);
}

if (searchInput) {
    searchInput.addEventListener("input", filterItems);
}

// LOAD DATABASE ITEMS ON INITIAL LOAD
fetchItems();
