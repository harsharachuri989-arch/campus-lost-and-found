const registerForm = document.getElementById('registerForm');

function showPopup(text, type) {
    const oldPopup = document.querySelector('.notification-popup');

    if (oldPopup) {
        oldPopup.remove();
    }

    const popup = document.createElement('div');
    popup.className = `notification-popup ${type}`;

    const icon = type === 'success' ? '✓' : '!';
    popup.textContent = `${icon} ${text}`;

    document.body.appendChild(popup);

    setTimeout(() => {
        popup.remove();
    }, 5000);
}

registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const registrationNumber = document.getElementById('registrationNumber').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (password !== confirmPassword) {
        showPopup('Passwords do not match!', 'error');
        return;
    }

    const button = registerForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Creating account...';

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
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
            showPopup(data.message || 'Registration failed!', 'error');
            return;
        }

        showPopup('Account created successfully! Redirecting to login...', 'success');

        registerForm.reset();

        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1800);

    } catch (error) {
        showPopup('Unable to connect to the server!', 'error');

    } finally {
        button.disabled = false;
        button.textContent = 'Create Account';
    }
});
