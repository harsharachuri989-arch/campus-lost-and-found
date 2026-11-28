// CHECK LOGIN
const token = localStorage.getItem('token');

if (!token) {
    window.location.href = 'login.html';
}

// GET FORM ELEMENTS
const reportForm = document.getElementById('reportForm');
const imageInput = document.getElementById('image');
const imagePreview = document.getElementById('imagePreview');
const imagePreviewContainer = document.getElementById('imagePreviewContainer');
const message = document.getElementById('message');

// SHOW MESSAGE
function showMessage(text, type) {
    message.textContent = text;
    message.className = type;
}

// IMAGE PREVIEW
imageInput.addEventListener('change', () => {
    const file = imageInput.files[0];

    if (!file) {
        imagePreviewContainer.style.display = 'none';
        return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
        alert('Please select a JPG, PNG or WEBP image.');
        imageInput.value = '';
        imagePreviewContainer.style.display = 'none';
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert('Image size must be less than 5 MB.');
        imageInput.value = '';
        imagePreviewContainer.style.display = 'none';
        return;
    }

    imagePreview.src = URL.createObjectURL(file);
    imagePreviewContainer.style.display = 'block';
});

// SUBMIT ITEM REPORT
reportForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData();

    formData.append('type', document.getElementById('type').value);
    formData.append('itemName', document.getElementById('itemName').value.trim());
    formData.append('category', document.getElementById('category').value);
    formData.append('description', document.getElementById('description').value.trim());
    formData.append('location', document.getElementById('location').value.trim());
    formData.append('date', document.getElementById('date').value);

    if (imageInput.files.length > 0) {
        formData.append('image', imageInput.files[0]);
    }

    const submitButton = reportForm.querySelector('button[type="submit"]');

    submitButton.disabled = true;
    submitButton.textContent = 'Submitting...';

    try {
        const response = await fetch('/api/items', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.message || 'Unable to submit report.', 'error');
            return;
        }

        showMessage('Report submitted successfully! Redirecting...', 'success');

reportForm.reset();
imagePreviewContainer.style.display = 'none';
imagePreview.src = '';

// Redirect to student dashboard after submission
setTimeout(() => {
    window.location.href = 'student-dashboard.html';
}, 1000);

    } catch (error) {
        console.error('Report submission error:', error);
        showMessage('Unable to connect to the server.', 'error');

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'Submit Report';
    }
});

// LOGOUT
const logoutBtn = document.getElementById('logoutBtn');

if (logoutBtn) {
    logoutBtn.addEventListener('click', (event) => {
        event.preventDefault();

        localStorage.removeItem('token');
        localStorage.removeItem('user');

        window.location.href = 'login.html';
    });
}