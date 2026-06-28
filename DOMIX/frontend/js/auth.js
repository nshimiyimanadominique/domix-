const API_URL = 'http://localhost:5000/api';

// Auth Logic
const auth = {
    register: async (userData) => {
        try {
            const res = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(userData)
            });
            const data = await res.json();


            if (data.success) {
                const alertBox = document.getElementById('auth-alert');
                if (alertBox) {
                    alertBox.style.display = 'block';
                    alertBox.className = 'alert-info glass-card';
                    // Construct a mock verification link for the user to click since we're simulating emails
                    const verifyLink = `${window.location.origin}/verify.html?token=${data.verificationToken}`;
                    alertBox.innerHTML = `
                        Registration successful! <br>
                        <small style="color: var(--text-muted);">Please verify your email before login.</small>
                        <div style="display:flex; gap:10px; flex-wrap:wrap; margin-top:14px; justify-content:center;">
                          <a href="${verifyLink}" class="btn-primary" style="text-decoration:none; padding: 8px 18px; border-radius: 12px;">Verify Now</a>
                          <a href="/home" class="btn-outline" style="text-decoration:none; padding: 8px 18px; border-radius: 12px;">Go to Home</a>

                        </div>
                    `;
                }

                // Force home navigation after successful registration
                window.location.assign('/home');
            } else {

                // Show error and prevent stuck state
                const alertBox = document.getElementById('auth-alert') || document.createElement('div');
                alertBox.id = 'auth-alert';
                alertBox.style.display = 'block';
                alertBox.className = 'alert-error glass-card';
                alertBox.innerText = data.message || 'Registration failed';

                // Ensure it's inserted in the auth card if present
                const authCard = document.querySelector('.auth-card');
                if (authCard && !authCard.contains(alertBox)) {
                    authCard.prepend(alertBox);
                }
            }
        } catch (err) {
            console.error(err);
        }
    },

    login: async (email, password, twoFactorCode) => {
        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, twoFactorCode })
            });
            const data = await res.json();

            if (data.twoFactorRequired) {
                document.getElementById('2fa-group').style.display = 'block';
                return alert('Please enter your 2FA code.');
            }

            if (data.success) {
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));
                // Redirect to protected home page
                window.location.assign('/home');

            } else {
                if (data.message.includes('verify your email')) {
                    const alertBox = document.getElementById('auth-alert') || document.createElement('div');
                    alertBox.id = 'auth-alert';
                    alertBox.style.display = 'block';
                    alertBox.className = 'alert-error glass-card';
                    alertBox.innerText = data.message;
                    if (!document.getElementById('auth-alert')) {
                        document.querySelector('.auth-card').prepend(alertBox);
                    }
                } else {
                    alert(data.message);
                }
            }
        } catch (err) {
            console.error(err);
        }
    },

    logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = 'login.html';
    },

checkAuth: async () => {
        const token = localStorage.getItem('token');

        const isAuthPage = window.location.pathname.includes('login.html') ||
            window.location.pathname.includes('register.html') ||
            window.location.pathname.includes('verify.html');

        if (!token) {
            if (!isAuthPage) window.location.href = '/login';
            return null;
        }

        // Validate token server-side so expired/invalid tokens don’t keep the user on protected pages
        try {
            const res = await fetch(`${API_URL}/auth/me`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!res.ok) {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                if (!isAuthPage) window.location.href = '/login';
                return null;
            }

            const json = await res.json();
            // backend returns { success: true, data: user }
            if (json?.data) localStorage.setItem('user', JSON.stringify(json.data));
            return token;
        } catch (e) {
            // Network error: keep existing state, but log it.
            console.error('checkAuth failed', e);
            return token;
        }
    }
};

// Form Listeners
if (document.getElementById('login-form')) {
    document.getElementById('login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const twoFactorCode = document.getElementById('twoFactorCode')?.value;
        auth.login(email, password, twoFactorCode);
    });
}

if (document.getElementById('register-form')) {
    document.getElementById('register-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        auth.register({ username, email, password });
    });
}

// Global Check
auth.checkAuth();

