const verifyOTPForm = document.getElementById('verifyOTPForm');
const resetPasswordForm = document.getElementById('resetPasswordForm');

const otpMessage = document.getElementById('otpMessage');
const resetMessage = document.getElementById('resetMessage');
const resendOtpBtn = document.getElementById('resendOtpBtn');
const resendMessage = document.getElementById('resendMessage');

const email = sessionStorage.getItem('resetEmail');

let resetToken = null;

// Check whether an email exists in the current reset session.
if (!email) {
    window.location.href = '/forgot-password.html';
}

// RESEND OTP
if (resendOtpBtn) {
    resendOtpBtn.addEventListener('click', async () => {
        if (!email) return;
        resendOtpBtn.disabled = true;
        if (resendMessage) {
            resendMessage.textContent = 'Sending new OTP...';
            resendMessage.style.color = '#176b49';
        }

        try {
            const response = await fetch('/api/password/request-otp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });

            const data = await response.json();
            if (resendMessage) {
                resendMessage.textContent = data.message || 'A new OTP has been sent to your email.';
                resendMessage.style.color = response.ok ? 'green' : 'red';
            }
        } catch (err) {
            if (resendMessage) {
                resendMessage.textContent = 'Unable to resend OTP. Please try again.';
                resendMessage.style.color = 'red';
            }
        } finally {
            setTimeout(() => {
                resendOtpBtn.disabled = false;
            }, 5000);
        }
    });
}

// STEP 1: VERIFY OTP
verifyOTPForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const otp = document.getElementById('otp').value.trim();

    otpMessage.textContent = 'Verifying OTP...';
    otpMessage.style.color = '#176b49';

    try {
        const response = await fetch('/api/password/verify-otp', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email,
                otp
            })
        });

        const data = await response.json();

        if (!response.ok) {
            otpMessage.textContent = data.message || 'OTP verification failed.';
            otpMessage.style.color = 'red';
            return;
        }

        resetToken = data.resetToken;

        otpMessage.textContent = 'OTP verified successfully!';
        otpMessage.style.color = 'green';

        document.getElementById('otp').disabled = true;
        verifyOTPForm.querySelector('button').disabled = true;

        resetPasswordForm.hidden = false;

    } catch (error) {
        otpMessage.textContent = 'Unable to connect to the server.';
        otpMessage.style.color = 'red';
    }
});


// STEP 2: RESET PASSWORD
resetPasswordForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (newPassword.length < 8) {
        resetMessage.textContent = 'Password must contain at least 8 characters.';
        resetMessage.style.color = 'red';
        return;
    }

    if (newPassword !== confirmPassword) {
        resetMessage.textContent = 'Passwords do not match.';
        resetMessage.style.color = 'red';
        return;
    }

    resetMessage.textContent = 'Updating password...';
    resetMessage.style.color = '#176b49';

    try {
        const response = await fetch('/api/password/reset-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email,
                resetToken,
                newPassword
            })
        });

        const data = await response.json();

        if (!response.ok) {
            resetMessage.textContent = data.message || 'Password reset failed.';
            resetMessage.style.color = 'red';
            return;
        }

        resetMessage.textContent = 'Password reset successful! Redirecting to login...';
        resetMessage.style.color = 'green';

        sessionStorage.removeItem('resetEmail');

        setTimeout(() => {
            window.location.href = '/login.html';
        }, 2000);

    } catch (error) {
        resetMessage.textContent = 'Unable to connect to the server.';
        resetMessage.style.color = 'red';
    }
});