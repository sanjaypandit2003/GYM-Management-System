// app.js
// =======================================
// Firebase Auth + Firestore Login System
// Handles login, registration, UI switching,
// role-based redirection, and form validation.
// =======================================


// --------------------------------------------------------
// 1. Import Firebase SDK modules (v12.6.0 modular version)
// --------------------------------------------------------
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// --------------------------------------------------------
// 2. Firebase Configuration Settings
// Replace with your own if moving to a new project.
// --------------------------------------------------------
const firebaseConfig = {
    apiKey: "AIzaSyDO4o2pvwycLiKJh4hi6Fo6KtC3-tvIdkM",
    authDomain: "gymmanagement-4082c.firebaseapp.com",
    projectId: "gymmanagement-4082c",
    storageBucket: "gymmanagement-4082c.firebasestorage.app",
    messagingSenderId: "959044357392",
    appId: "1:959044357392:web:48809142b58cab9fdca995"
};


// --------------------------------------------------------
// 3. Initialize Firebase Services (App, Auth, Firestore)
// --------------------------------------------------------
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


// --------------------------------------------------------
// 4. Store the selected login role (Admin, Member, etc.)
// Determined by the tab user clicks on login screen.
// --------------------------------------------------------
let currentLoginRole = 'Admin';


// --------------------------------------------------------
// 5. UI Helper Functions (attached to window for HTML use)
// --------------------------------------------------------

// Switch between Admin / Member login tab
window.setLoginRole = function(element, role) {
    let tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => tab.classList.remove('active'));

    element.classList.add('active');
    currentLoginRole = role;

    console.log("Role selected:", currentLoginRole);
};

// Show registration screen
window.showRegister = function() {
    document.getElementById('login-section').classList.remove('active');
    document.getElementById('register-section').classList.add('active');

    document.getElementById('role-tabs').style.display = 'none';
    document.getElementById('back-to-login').style.display = 'block';

    document.getElementById('header-subtitle').innerText = "Create a new account";
    clearMessages();
};

// Go back to login screen
window.showLogin = function() {
    document.getElementById('register-section').classList.remove('active');
    document.getElementById('login-section').classList.add('active');

    document.getElementById('role-tabs').style.display = 'flex';
    document.getElementById('back-to-login').style.display = 'none';

    document.getElementById('header-subtitle').innerText = "Login to your account";
    clearMessages();
};

// Toggle password visibility
window.togglePassword = function(fieldId) {
    const field = document.getElementById(fieldId);
    field.type = (field.type === 'password') ? 'text' : 'password';
};


// --------------------------------------------------------
// Helper message displays
// --------------------------------------------------------
function showError(msg) {
    const el = document.getElementById('error-display');
    if(el) {
        el.innerText = msg;
        el.style.display = 'block';
        setTimeout(() => el.style.display = 'none', 5000);
    }
}

function showSuccess(msg) {
    const el = document.getElementById('success-display');
    if(el) {
        el.innerText = msg;
        el.style.display = 'block';
        setTimeout(() => el.style.display = 'none', 5000);
    }
}

function clearMessages() {
    const err = document.getElementById('error-display');
    const succ = document.getElementById('success-display');
    if(err) err.style.display = 'none';
    if(succ) succ.style.display = 'none';
}


// --------------------------------------------------------
// 6. FORM EVENT LISTENERS
// --------------------------------------------------------

// ========================================================
// REGISTRATION LOGIC
// Creates Firebase Auth user and Firestore user profile
// ========================================================
const registerForm = document.getElementById('registerForm');

if(registerForm) {
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessages();

        // Collect form data
        const role = document.getElementById('reg-role').value;
        const name = document.getElementById('reg-name').value;
        const email = document.getElementById('reg-email').value;
        const password = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm').value;

        // Validate passwords
        if (password !== confirm) {
            showError("Passwords do not match!");
            return;
        }

        try {
            // Create user in Firebase Auth
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Save profile to Firestore
            await setDoc(doc(db, "users", user.uid), {
                fullName: name,
                email: email,
                role: role,
                createdAt: new Date()
            });

            showSuccess(`Account created for ${role}! Redirecting...`);

            // Auto-return to login screen
            setTimeout(() => {
                window.showLogin();
            }, 2000);

        } catch (error) {
            showError(error.message);
        }
    });
}


// ========================================================
// LOGIN LOGIC
// Authenticates user & redirects based on FIRESTORE role
// Prevents role mismatch (Admin trying to log in as Member)
// ========================================================
const loginForm = document.getElementById('loginForm');

if(loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearMessages();

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        try {
            // Login with Firebase Authentication
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Fetch Firestore user data
            const userDoc = await getDoc(doc(db, "users", user.uid));

            if (userDoc.exists()) {
                const userData = userDoc.data();

                // BLOCK ROLE MISMATCH LOGIN
                if (userData.role === currentLoginRole) {

                    // --- Redirect based on true stored role ---
                    if(currentLoginRole === 'Admin') window.location.href = "admin.html";
                    else if(currentLoginRole === 'Member') window.location.href = "member.html";
                    else window.location.href = "user.html";

                } else {
                    showError(`Access Denied: You are registered as a ${userData.role}, not a ${currentLoginRole}.`);
                }

            } else {
                showError("User data not found in database.");
            }

        } catch (error) {
            showError("Login Failed: " + error.message);
        }
    });
}
