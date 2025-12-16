// ===========================
//  user.js
//  Core Frontend Logic for Xpose Fitness Hub Dashboard
//  Includes Firebase Auth Handling, Profile Rendering,
//  View Switching, and Mock Data as fallback.
// ===========================


// ---------------------------
// Firebase Module Imports
// ---------------------------
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore, doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// ---------------------------
// Firebase Configuration
// ---------------------------
// (These credentials connect the dashboard to your Firebase project)
const firebaseConfig = {
    apiKey: "AIzaSyDO4o2pvwycLiKJh4hi6Fo6KtC3-tvIdkM",
    authDomain: "gymmanagement-4082c.firebaseapp.com",
    projectId: "gymmanagement-4082c",
    storageBucket: "gymmanagement-4082c.firebasestorage.app",
    messagingSenderId: "959044357392",
    appId: "1:959044357392:web:48809142b58cab9fdca995"
};


// ---------------------------
// Firebase Initialization
// ---------------------------
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);


// Global variable to store the logged-in user's data
let currentUserData = {};


// ---------------------------
// MOCK USER DATA (fallback)
// Used when Firebase data is missing or incomplete.
// Replace/remove this in production.
// ---------------------------
const mockUserProfileData = {
    fullName: "Manoj Kumar",
    memberId: "MEM-YM001",
    planName: "Standard Member",
    planFee: "₹4,999/mo",
    planStartDate: "Jan 01, 2025",
    planRenewalDate: "Feb 01, 2025",

    workoutsCompleted: 16,
    attendanceScore: 4.9,
    membershipAge: "5 Mo",

    bio: "Dedicated member committed to achieving personal fitness goals. Focused on consistency and progress in strength and endurance training.",
    focusAreas: ["Weight Loss", "Strength", "Cardio", "Yoga"],

    email: "manoj.kumar@example.com",
    phone: "+91 98765 43210",
    address: "Mumbai, India",

    // Shown in profile "Workout History (Last 3)"
    workoutHistory: [
        { date: "Oct 24", type: "Strength Training", duration: "45 min", volume: "3,200 kg", intensity: "High" },
        { date: "Oct 22", type: "Cardio Session", duration: "30 min", distance: "5.2 km", pace: "5’45”/km" },
        { date: "Oct 20", type: "HIIT Circuit", duration: "35 min", calories: "420 kcal", heartRate: "145 bpm" },
    ]
};


// ========================================================
// Renders Workout History (Top 3) inside Profile → History Section
// ========================================================
function renderWorkoutHistory() {
    const listContainer = document.getElementById('workout-history-list');
    if (!listContainer) return;

    listContainer.innerHTML = ''; // Clear previous entries

    // Loop each workout entry and render nicely
    mockUserProfileData.workoutHistory.forEach(history => {
        let metaHtml = '';

        // Build summary metadata
        if (history.volume) metaHtml += `<span class="meta">${history.volume} Volume</span>`;
        if (history.distance) metaHtml += `<span class="meta">${history.distance} Distance</span>`;
        if (history.pace) metaHtml += `<span class="meta">${history.pace} Pace</span>`;
        if (history.calories) metaHtml += `<span class="meta">${history.calories} Cal</span>`;
        if (history.heartRate) metaHtml += `<span class="meta">${history.heartRate} HR</span>`;
        if (history.intensity) metaHtml += `<span class="meta">${history.intensity} Intensity</span>`;

        const formattedMeta = metaHtml
            .replace(/<span class="meta">/g, '')
            .replace(/<\/span>/g, ' • ')
            .slice(0, -3);

        // Create the workout card element
        const item = document.createElement('div');
        item.className = 'workout-item';
        item.style.cssText =
            'padding: 15px; background-color: var(--color-surface); margin-bottom: 10px; ' +
            'display: flex; justify-content: space-between; align-items: center; ' +
            'border-radius: 8px; cursor: pointer;';

        // HTML content inside card
        item.innerHTML = `
            <div style="display: flex; align-items: center;">
                <div style="margin-right: 15px; text-align: center;">
                    <div style="font-size: 16px; font-weight: 600;">${history.date}</div>
                    <small style="color: var(--color-text-secondary);">FULL</small>
                </div>
                <div>
                    <span class="title" style="display: block;">${history.type}</span>
                    <span class="meta" style="font-size: 12px; color: var(--color-text-secondary);">
                        ${history.duration} • ${formattedMeta}
                    </span>
                </div>
            </div>
            <i class="fas fa-chevron-right" style="color: var(--color-text-secondary);"></i>
        `;

        // Click event for workout details
        item.onclick = () => alert(`Viewing details for ${history.type} on ${history.date}`);

        listContainer.appendChild(item);
    });
}


// ========================================================
// Populate Profile UI with Dynamic User Data
// ========================================================
function populateProfile(userData) {
    if (!userData) return;

    // Basic Header Info
    document.getElementById('profile-avatar-large').innerText =
        userData.fullName.charAt(0).toUpperCase();
    document.getElementById('profile-name').innerHTML =
        `${userData.fullName} <span class="status-tag">ACTIVE</span>`;
    document.getElementById('profile-member-id').innerText = userData.memberId || 'N/A';
    document.getElementById('profile-plan-name').innerText = userData.planName || 'N/A';

    // Stats
    document.getElementById('stat-workouts').innerText = userData.workoutsCompleted || '0';
    document.getElementById('stat-score').innerText = userData.attendanceScore || '0.0';
    document.getElementById('stat-membership-age').innerHTML =
        userData.membershipAge || '0 <small>Mo</small>';

    // Bio Section
    document.getElementById('bio-textarea').value = userData.bio || 'No bio provided.';
    document.getElementById('focus-tags').innerHTML =
        (userData.focusAreas || []).map(tag => `<span class="profile-tag">${tag}</span>`).join('');

    // Membership Card
    document.getElementById('current-plan-name').innerText = userData.planName;
    document.getElementById('plan-start-date').innerText = userData.planStartDate;
    document.getElementById('plan-renewal-date').innerText = userData.planRenewalDate;
    document.getElementById('plan-fee').innerHTML = userData.planFee;

    // Contact Inputs
    document.getElementById('email-input').value = userData.email;
    document.getElementById('phone-input').value = userData.phone;
    document.getElementById('address-input').value = userData.address;

    // Workout History
    renderWorkoutHistory();
}


// ========================================================
// Toggle Between VIEW MODE and EDIT MODE in Profile
// ========================================================
window.toggleEditMode = function (isEditing) {
    const editableFields = document.querySelectorAll(
        '#bio-textarea, #email-input, #phone-input, #address-input'
    );
    const editBtn = document.getElementById('edit-profile-btn');
    const saveBtn = document.getElementById('save-profile-btn');

    editableFields.forEach(field => {
        field.readOnly = !isEditing;
        field.style.borderColor = isEditing ? 'var(--color-accent)' : '#30363d';
    });

    // Switch button visibility
    editBtn.style.display = isEditing ? 'none' : 'inline-block';
    saveBtn.style.display = isEditing ? 'inline-block' : 'none';
};


// ========================================================
// Save Profile (Editable Fields Only)
// ========================================================
window.saveProfile = async function () {
    toggleEditMode(false); // Return to view mode

    // Collect new values
    const updatedData = {
        bio: document.getElementById('bio-textarea').value,
        email: document.getElementById('email-input').value,
        phone: document.getElementById('phone-input').value,
        address: document.getElementById('address-input').value,
    };

    // Merge with global user data
    currentUserData = { ...currentUserData, ...updatedData };

    // Update UI again
    populateProfile(currentUserData);

    // Save to Firebase (Mock)
    try {
        const user = auth.currentUser;
        if (user) {
            // Real Firebase update (currently mocked)
            // await updateDoc(doc(db, "users", user.uid), updatedData);
            console.log("Profile updated (MOCK):", updatedData);
            alert("Profile successfully updated!");
        } else {
            alert("User not logged in. Cannot save profile.");
        }
    } catch (error) {
        console.error("Error saving profile:", error);
        alert("Failed to save profile. Please check the console.");
    }
};


// ========================================================
// Handles Switching Views - Dashboard, Profile, etc.
// ========================================================
window.switchView = function (viewId) {

    // All view containers
    const views = {
        'dashboard': document.getElementById('dashboard-view'),
        'profile': document.getElementById('profile-view'),
        'gym-details': document.getElementById('gym-details-view'),
        'search-records': document.getElementById('search-records-view'),
        'membership': document.getElementById('membership-view')
    };

    // Hide all views
    Object.values(views).forEach(v => v.style.display = 'none');

    // Remove active class from all sidebar links
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));

    // Show selected view
    if (views[viewId]) {
        views[viewId].style.display = 'block';

        // Find matching nav ID (nav-dashboard, nav-profile, etc.)
        const navId = `nav-${viewId.replace(/-/g, '')}`;
        const navLink = document.getElementById(navId);
        if (navLink) navLink.classList.add('active');
    }

    // When opening profile view, re-render latest data & disable edit mode
    if (viewId === 'profile') {
        populateProfile(currentUserData);
        toggleEditMode(false);
    }
};


// ========================================================
// Firebase Authentication Listener
// Runs whenever login state changes
// ========================================================
onAuthStateChanged(auth, async (user) => {

    // If logged out, redirect to login page
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    let firstName = "Manoj";
    let firstInitial = "M";

    try {
        // Fetch Firestore user document
        const docSnap = await getDoc(doc(db, "users", user.uid));

        if (docSnap.exists()) {
            const data = docSnap.data();

            // Extract name + initial
            firstName = data.fullName ? data.fullName.split(" ")[0] : "User";
            firstInitial = firstName.charAt(0).toUpperCase();

            // Merge Firebase data with fallback mock data
            currentUserData = { ...mockUserProfileData, ...data };
        } else {
            currentUserData = mockUserProfileData; // fallback
        }

        // Update Dashboard "Welcome back" name
        document.getElementById('username').innerText = firstName;

        // Update small profile avatar
        document.querySelectorAll('.profile-avatar').forEach(el => {
            el.innerText = firstInitial;
        });

        // Hide loading screen, show app
        document.getElementById('loading').style.display = 'none';
        document.getElementById('content').style.display = 'flex';

        // Default landing page
        switchView('dashboard');

    } catch (error) {
        console.error("Error fetching user data:", error);
    }
});


// ========================================================
// LOGOUT — Called from Sidebar Button
// ========================================================
window.logout = function () {
    signOut(auth)
        .then(() => window.location.href = "index.html")
        .catch(err => {
            console.error("Logout Error:", err);
            alert("Logout failed. Please try again.");
        });
};
