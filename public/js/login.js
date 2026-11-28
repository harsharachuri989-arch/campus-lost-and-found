const loginForm = document.getElementById('loginForm');
const message = document.getElementById('message');

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const identifier = document.getElementById('identifier').value.trim();
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('/api/auth/login', {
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
            message.textContent = data.message || 'Login failed.';
            message.style.color = 'red';
            return;
        }

        // Save login information
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));

        message.textContent = 'Login successful!';
        message.style.color = 'green';

        setTimeout(() => {
            if (data.user.role === 'admin') {
                window.location.href = 'admin-dashboard.html';
            } else {
                window.location.href = 'student-dashboard.html';
            }
        }, 1000);

    } catch (error) {
        message.textContent = 'Unable to connect to the server.';
        message.style.color = 'red';
    }
});

