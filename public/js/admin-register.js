const adminRegisterForm = document.getElementById('adminRegisterForm');
const message = document.getElementById('message');

adminRegisterForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const registrationNumber = document.getElementById('registrationNumber').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const setupKey = document.getElementById('setupKey').value;

    try {
        const token = localStorage.getItem('token');
        const headers = {
            'Content-Type': 'application/json'
        };

        if (setupKey) {
            headers['x-admin-setup-key'] = setupKey;
        }

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch('/api/auth/admin-register', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                firstName,
                lastName,
                registrationNumber,
                email,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            message.textContent = data.message || 'Admin registration failed.';
            message.style.color = 'red';
            return;
        }

        message.textContent = 'Admin account created successfully!';
        message.style.color = 'green';

        adminRegisterForm.reset();

        setTimeout(() => {
            window.location.href = '/admin-login.html';
        }, 1500);

    } catch (error) {
        message.textContent = 'Unable to connect to the server.';
        message.style.color = 'red';
    }
});