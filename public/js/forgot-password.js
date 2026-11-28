const forgotPasswordForm = document.getElementById('forgotPasswordForm');
const message = document.getElementById('message');

forgotPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = document.getElementById('email').value.trim();

    message.textContent = 'Sending verification code...';
    message.style.color = '#176b49';

    try {
        const response = await fetch('/api/password/request-otp', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (!response.ok) {
            message.textContent = data.message || 'Unable to send OTP.';
            message.style.color = 'red';
            return;
        }

        sessionStorage.setItem('resetEmail', email);

        message.textContent = data.message;
        message.style.color = 'green';

        setTimeout(() => {
            window.location.href = '/reset-password.html';
        }, 1500);

    } catch (error) {
        message.textContent = 'Unable to connect to the server.';
        message.style.color = 'red';
    }
});