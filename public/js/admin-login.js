const adminLoginForm = document.getElementById('adminLoginForm');
const message = document.getElementById('message');

adminLoginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const identifier = document.getElementById('identifier').value.trim();
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/api/auth/admin-login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                identifier,
                password
            })
        });

        const data = await response.json();

        if (!response.ok) {
            message.textContent = data.message || 'Admin login failed.';
            message.style.color = 'red';
            return;
        }

        if (data.user.role !== 'admin') {
            message.textContent = 'This account is not an administrator.';
            message.style.color = 'red';
            return;
        }

        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        message.textContent = 'Admin login successful!';
        message.style.color = 'green';

        setTimeout(() => {
            window.location.href = '/admin-dashboard.html';
        }, 1000);

    } catch (error) {
        message.textContent = 'Unable to connect to the server.';
        message.style.color = 'red';
    }
});