import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyC8TFitMZgSTmxTTIaeCznwN2CpzWoQ6Bc",
    authDomain: "booksdev-3de79.firebaseapp.com",
    databaseURL: "https://booksdev-3de79-default-rtdb.firebaseio.com",
    projectId: "booksdev-3de79",
    storageBucket: "booksdev-3de79.firebasestorage.app",
    messagingSenderId: "39273829148",
    appId: "1:39273829148:web:cbb6d02d4597025e09a0d9",
    measurementId: "G-5Q3BCRZEBZ"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Theme Toggle
const themeToggleBtn = document.getElementById('theme-toggle');
if (themeToggleBtn) {
    if (localStorage.getItem('color-theme') === 'dark' || (!('color-theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }

    themeToggleBtn.addEventListener('click', function() {
        if (document.documentElement.classList.contains('dark')) {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('color-theme', 'light');
        } else {
            document.documentElement.classList.add('dark');
            localStorage.setItem('color-theme', 'dark');
        }
    });
}

// Authentication Logic
const loginBtn = document.getElementById('login-btn');
if (loginBtn) {
    loginBtn.addEventListener('click', () => {
        signInWithPopup(auth, provider).then((result) => {
            // Check auth state listener to redirect
        }).catch((error) => {
            console.error("Login Error", error);
        });
    });
}

const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        signOut(auth).then(() => {
            window.location.href = '/';
        });
    });
}

// Auth State Observer
onAuthStateChanged(auth, async (user) => {
    const path = window.location.pathname;

    if (user) {
        if (path === '/' || path === '/index.html') {
            window.location.href = '/dashboard';
            return;
        }

        // Get ID token and sync with backend
        const token = await user.getIdToken();
        localStorage.setItem('authToken', token);

        if (path === '/dashboard' || path === '/upgrade') {
            document.body.classList.remove('hidden');

            // Fetch User Profile from Backend
            try {
                const response = await fetch('/api/user', {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (response.status === 404) {
                    // Sync new user
                    await fetch('/api/auth', {
                        method: 'POST',
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                    window.location.reload();
                    return;
                }

                const userData = await response.json();

                // Update UI based on Plan
                const userInfoEl = document.getElementById('user-info');
                if (userInfoEl) userInfoEl.textContent = user.displayName || user.email;

                const planBadge = document.getElementById('plan-badge');
                if (planBadge) {
                    planBadge.textContent = userData.plan;
                    if (userData.plan === 'PRO') {
                        planBadge.classList.replace('bg-gray-500', 'bg-yellow-500');
                    }
                }

                if (path === '/dashboard') {
                    if (userData.plan === 'FREE') {
                        document.getElementById('upgrade-banner').classList.remove('hidden');
                        document.getElementById('pro-reports-overlay').classList.remove('hidden');
                    } else if (userData.plan === 'PRO') {
                        const downloadBtn = document.getElementById('download-report-btn');
                        if (downloadBtn) {
                            downloadBtn.classList.remove('hidden');
                            downloadBtn.addEventListener('click', () => {
                                alert('Generating and downloading your unlimited Pro report...');
                            });
                        }
                        const contactOptions = document.getElementById('pro-contact-options');
                        if (contactOptions) {
                            contactOptions.classList.remove('hidden');
                        }
                    }
                }

            } catch (err) {
                console.error("Error fetching user data", err);
            }
        }
    } else {
        if (path === '/dashboard' || path === '/upgrade') {
            window.location.href = '/';
        }
    }
});