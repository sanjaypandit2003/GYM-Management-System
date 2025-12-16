// admin.js
// Admin dashboard main JS
// - Initializes Firebase (Auth + Firestore)
// - Controls navigation between views, CRUD for members/products/diets, and UI interactions
// - Keep admin-specific security rules on Firebase to prevent unauthorized access (DON'T rely solely on client-side checks)

/* ===========================
   Firebase imports (modular SDK)
   - Using ES module imports from CDN (v12.6.0)
   =========================== */
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, addDoc, getDocs, deleteDoc, updateDoc, query, orderBy } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

/* ===========================
   Firebase configuration + initialization
   - Replace config values if you change Firebase project
   =========================== */
const firebaseConfig = {
    apiKey: "AIzaSyDO4o2pvwycLiKJh4hi6Fo6KtC3-tvIdkM",
    authDomain: "gymmanagement-4082c.firebaseapp.com",
    projectId: "gymmanagement-4082c",
    storageBucket: "gymmanagement-4082c.firebasestorage.app",
    messagingSenderId: "959044357392",
    appId: "1:959044357392:web:48809142b58cab9fdca995"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* Track current user UID for later writes */
let currentUserUid = null;

/* ===========================
   AUTH & HEADER
   - onAuthStateChanged: if user logged in, fetch their profile
   - update UI only for Admin role (client-side guard only; secure on server)
   =========================== */
onAuthStateChanged(auth, async (user) => {
    if (user) {
        currentUserUid = user.uid;

        // Read user document from Firestore
        const docRef = doc(db, "users", user.uid);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();

            // Role fallback - if role missing, assume 'User'
            const role = data.role || 'User'; 
            
            if (role === 'Admin') {
                // Populate header and profile fields for admin
                document.getElementById('header-name').innerText = data.fullName || 'Admin';
                document.getElementById('header-avatar').src = `https://ui-avatars.com/api/?name=${data.fullName}&background=random`;
                document.getElementById('welcome-message').innerText = `Welcome back, ${data.fullName}!`;
                
                if(document.getElementById('prof-name')) {
                    document.getElementById('prof-name').value = data.fullName || '';
                    document.getElementById('prof-email').value = data.email || '';
                    document.getElementById('prof-contact').value = data.contact || '';
                }

                // Load initial dashboard stats
                loadDashboardStats(); 
            } else {
                // Non-admin: redirect or show restricted message
                // IMPORTANT: client-side redirect is convenience only — enforce rules in Firebase security rules.
                // window.location.href = "index.html";
            }
        }
    } else { 
        // Not logged in => redirect to login page
        window.location.href = "index.html"; 
    }
});

/* Logout helper exposed to global scope (used by HTML) */
window.handleLogout = function() {
    if(confirm("Logout?")) signOut(auth).then(() => window.location.href = "index.html");
};

/* ===========================
   NAVIGATION
   - showSection switches visible view and triggers data loads for each view
   =========================== */
window.showSection = function(sectionId) {
    // hide all sections and remove active nav classes
    document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-links a').forEach(el => el.classList.remove('active'));

    // map logical section to nav item id
    const navMap = {
        'dashboard': 'nav-dashboard',
        'login-management': 'nav-login',
        'add-member': 'nav-add-member',
        'update-member': 'nav-update-member',
        'create-bill': 'nav-create-bill',
        'assign-package': 'nav-assign-package',
        'assign-notification': 'nav-assign-notification',
        'report-export': 'nav-report-export',
        'supplement-store': 'nav-supplement-store',
        'diet-details': 'nav-diet-details' 
    };

    if(document.getElementById(`view-${sectionId}`)) {
        document.getElementById(`view-${sectionId}`).classList.add('active');
        if(navMap[sectionId]) document.getElementById(navMap[sectionId]).classList.add('active');
        
        // Trigger view-specific loads / recalculations
        if(sectionId === 'dashboard') loadDashboardStats();
        if(sectionId === 'login-management') loadLoginAccounts();
        if(sectionId === 'update-member') loadMembers();
        if(sectionId === 'create-bill') calculateTotal();
        if(sectionId === 'assign-notification') loadNotifications();
        if(sectionId === 'report-export') loadReports();
        if(sectionId === 'supplement-store') loadSupplements(); 
        if(sectionId === 'diet-details') loadDietPlans(); 
    }
};

/* ===========================
   PROFILE LOGIC
   - Saves updates to admin profile (fullName, contact)
   =========================== */
const profileForm = document.getElementById('profileForm');
if(profileForm) {
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newName = document.getElementById('prof-name').value;
        const newContact = document.getElementById('prof-contact').value;
        try {
            await updateDoc(doc(db, "users", currentUserUid), { fullName: newName, contact: newContact });
            alert("Profile Updated!");
            document.getElementById('header-name').innerText = newName;
            document.getElementById('welcome-message').innerText = `Welcome back, ${newName}!`;
        } catch(e) { alert("Error: " + e.message); }
    });
}

/* simple stub for toggling notifications in UI; further server logic can be added */
window.toggleNotification = async function(type) { console.log(`Notification ${type} toggled.`); };

/* ===========================
   DIET DETAILS (CRUD)
   - loadDietPlans: lists plans
   - selectDietPlan: populates the form to edit
   - clearDietForm: resets the form for creating a new plan
   - dietPlanForm submit: create or update
   - deleteDietPlan: delete selected plan
   =========================== */
window.loadDietPlans = async function() {
    const list = document.getElementById('diet-plans-list');
    list.innerHTML = '<div style="color:#666; text-align:center;">Loading...</div>';
    try {
        const q = await getDocs(collection(db, "diet_plans"));
        list.innerHTML = '';
        if(q.empty) { list.innerHTML = '<div style="color:#666; text-align:center;">No diet plans found.</div>'; return; }
        
        q.forEach(doc => {
            const d = doc.data();
            const div = document.createElement('div');
            div.className = 'diet-plan-item';
            div.onclick = () => selectDietPlan(doc.id, d);
            div.innerHTML = `<div class="diet-header"><h4>${d.name}</h4><span class="kcal-tag">${d.calories} kcal</span></div><div class="diet-desc">${d.description || 'No description.'}</div>`;
            list.appendChild(div);
        });
    } catch(e) { console.error(e); list.innerHTML = '<div style="color:red; text-align:center;">Error loading plans.</div>'; }
};

window.selectDietPlan = function(id, data) {
    // mark active list item (event.currentTarget is used here)
    document.querySelectorAll('.diet-plan-item').forEach(el => el.classList.remove('active'));
    // event is implicit in the onclick handler; if you call selectDietPlan programmatically pass the element or set focus differently
    try { event.currentTarget.classList.add('active'); } catch(e) {/* ignore if event missing */}

    // populate form for editing
    document.getElementById('diet-plan-id').value = id;
    document.getElementById('diet-name').value = data.name;
    document.getElementById('diet-cal').value = data.calories;
    document.getElementById('diet-desc').value = data.description || '';
    document.getElementById('diet-bk').value = data.breakfast || '';
    document.getElementById('diet-ln').value = data.lunch || '';
    document.getElementById('diet-dn').value = data.dinner || '';

    document.getElementById('btn-delete-diet').style.display = 'flex'; 
    document.querySelector('.diet-form-header').innerText = "Edit Plan: " + data.name;
};

window.clearDietForm = function() {
    document.getElementById('dietPlanForm').reset();
    document.getElementById('diet-plan-id').value = '';
    document.getElementById('btn-delete-diet').style.display = 'none';
    document.querySelector('.diet-form-header').innerText = "Create New Diet Plan";
    document.querySelectorAll('.diet-plan-item').forEach(el => el.classList.remove('active'));
};

const dietPlanForm = document.getElementById('dietPlanForm');
if(dietPlanForm) {
    dietPlanForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('diet-plan-id').value;
        const planData = {
            name: document.getElementById('diet-name').value,
            calories: document.getElementById('diet-cal').value,
            description: document.getElementById('diet-desc').value,
            breakfast: document.getElementById('diet-bk').value,
            lunch: document.getElementById('diet-ln').value,
            dinner: document.getElementById('diet-dn').value,
            updatedAt: new Date()
        };

        try {
            if(id) {
                // update existing plan
                await updateDoc(doc(db, "diet_plans", id), planData);
                alert("Plan Updated!");
            } else {
                // create new plan
                await addDoc(collection(db, "diet_plans"), { ...planData, createdAt: new Date() });
                alert("Plan Created!");
            }
            loadDietPlans();
            clearDietForm();
        } catch(err) { alert(err.message); }
    });
}

window.deleteDietPlan = async function() {
    const id = document.getElementById('diet-plan-id').value;
    if(!id) return alert("No diet plan selected.");
    if(confirm("Delete this diet plan?")) {
        await deleteDoc(doc(db, "diet_plans", id));
        alert("Deleted!");
        loadDietPlans();
        clearDietForm();
    }
};

/* ===========================
   DASHBOARD STATS
   - Aggregates simple stats from members & bills collections
   - NOTE: For production use, prefer server-side aggregation or Cloud Functions for performance on large datasets
   =========================== */
async function loadDashboardStats() {
    try {
        const memSnapshot = await getDocs(collection(db, "members"));
        const totalMembers = memSnapshot.size;
        let activeCount = 0;
        memSnapshot.forEach(doc => { if (doc.data().paymentStatus === 'Paid') activeCount++; });

        const billSnapshot = await getDocs(collection(db, "bills"));
        let totalRevenue = 0;
        billSnapshot.forEach(doc => {
            // store amounts consistently in DB (number) to avoid parsing here; this parser handles strings like "₹1,000.00"
            let amount = parseFloat((doc.data().total || '0').toString().replace(/[^0-9.-]+/g,""));
            if (!isNaN(amount)) totalRevenue += amount;
        });

        document.getElementById('stat-total-members').innerText = totalMembers;
        document.getElementById('stat-active-members').innerText = activeCount;
        document.getElementById('stat-revenue').innerText = "₹" + totalRevenue.toLocaleString();
    } catch (error) { console.error(error); }
}

/* Reset only the UI stats display (does not delete DB data) */
window.clearDashboardData = async function() {
    if(confirm("Clear dashboard stats display?")) {
        document.getElementById('stat-total-members').innerText = "0";
        document.getElementById('stat-active-members').innerText = "0";
        document.getElementById('stat-revenue').innerText = "₹0";
    }
};

/* ===========================
   MANAGE LOGIN ACCOUNTS
   - loadLoginAccounts: shows all users with role/status and actions to edit/delete
   =========================== */
window.loadLoginAccounts = async function() {
    const tableBody = document.getElementById('login-table-body');
    const searchVal = (document.getElementById('login-search').value || '').toLowerCase();
    tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 20px;">Loading users...</td></tr>';

    try {
        const querySnapshot = await getDocs(collection(db, "users"));
        tableBody.innerHTML = ''; 

        if(querySnapshot.empty) {
            tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No registered users found.</td></tr>';
            return;
        }

        querySnapshot.forEach((docSnap) => {
            const user = docSnap.data();
            const email = (user.email || 'No Email').toLowerCase();
            
            // Filter by email search string
            if(email.includes(searchVal)) {
                const uid = docSnap.id;
                const role = user.role || 'User';
                const status = user.status || 'Active';
                
                // Choose simple badge colors for role (inline styles to keep CSS minimal here)
                let roleColor = '#f59e0b'; // default (User)
                let roleBg = 'rgba(245, 158, 11, 0.2)';
                
                if (role === 'Admin') { roleColor = '#2563eb'; roleBg = 'rgba(37, 99, 235, 0.2)'; }
                if (role === 'Member') { roleColor = '#8b5cf6'; roleBg = 'rgba(139, 92, 246, 0.2)'; }

                const row = `
                    <tr>
                        <td>${user.email}</td>
                        <td><span style="padding:4px 10px; border-radius:12px; font-size:12px; background:${roleBg}; color:${roleColor}; font-weight:600;">${role}</span></td>
                        <td><span class="status-badge status-active">${status}</span></td>
                        <td style="text-align: right;">
                            <button class="action-btn-icon" onclick="openEditUserModal('${uid}', '${role}', '${status}')"><i class="fa-solid fa-pen"></i></button>
                            <button class="action-btn-icon action-delete" onclick="deleteUser('${uid}')"><i class="fa-solid fa-trash"></i></button>
                        </td>
                    </tr>`;
                tableBody.innerHTML += row;
            }
        });
        
        if(tableBody.innerHTML === '') {
             tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No users match your search.</td></tr>';
        }

    } catch (error) { 
        console.error("Error loading logins:", error); 
        tableBody.innerHTML = '<tr><td colspan="4" style="text-align:center; color:red;">Error fetching data.</td></tr>';
    }
};

/* Delete a user document by id (confirm first) */
window.deleteUser = async function(id) { 
    if(confirm("Delete?")) {
        await deleteDoc(doc(db, "users", id));
        loadLoginAccounts(); 
    }
};

/* Open edit user modal and populate fields */
window.openEditUserModal = function(id, r, s) { 
    document.getElementById('edit-user-id').value = id; 
    const roleSelect = document.getElementById('edit-user-role');
    if(roleSelect) roleSelect.value = r; 
    document.getElementById('editUserModal').style.display = 'block'; 
};

const editUserForm = document.getElementById('editUserForm');
if(editUserForm) {
    editUserForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const uid = document.getElementById('edit-user-id').value;
        await updateDoc(doc(db, "users", uid), {
            role: document.getElementById('edit-user-role').value,
            status: document.getElementById('edit-user-status').value
        });
        document.getElementById('editUserModal').style.display = 'none';
        loadLoginAccounts();
    });
}

/* ===========================
   ADD MEMBER
   - Adds documents to 'members' collection
   =========================== */
const addMemberForm = document.getElementById('addMemberForm');
if(addMemberForm) {
    addMemberForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await addDoc(collection(db, "members"), {
                fullName: document.getElementById('m-name').value,
                email: document.getElementById('m-email').value,
                phone: document.getElementById('m-phone').value,
                paymentStatus: document.getElementById('m-payment').value,
                createdAt: new Date()
            });
            alert("Member Added!");
            addMemberForm.reset();
            showSection('dashboard');
        } catch(e) { alert(e.message); }
    });
}

/* ===========================
   UPDATE / DELETE MEMBERS
   - loadMembers lists members with simple search filter
   =========================== */
window.loadMembers = async function() {
    const tableBody = document.getElementById('member-table-body');
    const searchVal = (document.getElementById('member-search').value || '').toLowerCase();
    tableBody.innerHTML = '';
    const q = await getDocs(collection(db, "members"));
    q.forEach((doc) => {
        const m = doc.data();
        if((m.fullName||'').toLowerCase().includes(searchVal)) {
            const row = `<tr><td>${m.fullName}</td><td>${m.email}</td><td>${m.phone}</td><td>${m.paymentStatus}</td><td style="text-align:right;"><button class="action-btn-icon action-delete" onclick="deleteMember('${doc.id}')"><i class="fa-solid fa-trash"></i></button></td></tr>`;
            tableBody.innerHTML += row;
        }
    });
};

window.deleteMember = async function(id) { 
    if(confirm("Delete?")) {
        await deleteDoc(doc(db, "members", id));
        loadMembers();
    }
};

/* ===========================
   SUPPLEMENT STORE (Products)
   - loadSupplements lists products and shows samples if collection empty
   - add & delete product functions
   =========================== */
window.loadSupplements = async function() {
    const tableBody = document.getElementById('supp-table-body');
    const searchVal = (document.getElementById('supp-search').value || '').toLowerCase();
    tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Loading...</td></tr>';
    try {
        const q = await getDocs(collection(db, "supplements"));
        tableBody.innerHTML = '';
        if(q.empty) { 
            // show example row so UI doesn't look empty (developer convenience)
            const samples = [{name:"Whey Protein",cat:"Supplement",price:4500,stock:100,sup:"NutriCorp"}];
            samples.forEach(p => {
                tableBody.innerHTML += `<tr><td><strong>${p.name}</strong></td><td>${p.cat}</td><td>₹${p.price}</td><td>${p.stock}</td><td>${p.sup}</td><td style="text-align:right;"><i class="fa-solid fa-trash action-btn-icon"></i></td></tr>`;
            });
            return;
        }
        q.forEach(doc => {
            const p = doc.data();
            if((p.name||'').toLowerCase().includes(searchVal)) {
                tableBody.innerHTML += `<tr><td><strong>${p.name}</strong></td><td>${p.category}</td><td>₹${p.price}</td><td>${p.stock}</td><td>${p.supplier}</td><td style="text-align:right;"><button class="action-btn-icon action-delete" onclick="deleteProduct('${doc.id}')"><i class="fa-solid fa-trash"></i></button></td></tr>`;
            }
        });
    } catch(e) { console.error(e); tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:red;">Error loading products.</td></tr>'; }
};

window.openAddProductModal = function() { document.getElementById('addProductModal').style.display = 'block'; };

window.deleteProduct = async function(id) { 
    if(confirm("Delete?")) {
        await deleteDoc(doc(db, "supplements", id));
        loadSupplements();
    }
};

const addProdForm = document.getElementById('addProductForm');
if(addProdForm) {
    addProdForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
            await addDoc(collection(db, "supplements"), {
                name: document.getElementById('prod-name').value,
                category: document.getElementById('prod-category').value,
                price: document.getElementById('prod-price').value,
                stock: document.getElementById('prod-stock').value,
                supplier: document.getElementById('prod-supplier').value,
                createdAt: new Date()
            });
            alert("Added!");
            addProdForm.reset();
            closeModal('addProductModal');
            loadSupplements();
        } catch(e) { alert(e.message); }
    });
}

/* ===========================
   REPORT EXPORT
   - record generation in report_logs and show a simple history
   =========================== */
const reportForm = document.getElementById('reportForm');
if(reportForm) {
    reportForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        try { 
            await addDoc(collection(db, "report_logs"), { type: document.getElementById('rep-type').value, generatedAt: new Date() }); 
            alert("Generated!"); 
            loadReports(); 
        } catch(e) { alert(e.message); }
    });
}

async function loadReports() {
    const list = document.getElementById('report-history-list');
    list.innerHTML = '';
    // order by generatedAt descending
    const q = await getDocs(query(collection(db, "report_logs"), orderBy("generatedAt", "desc")));
    q.forEach(doc => {
        const r = doc.data();
        // generatedAt is a Timestamp when created by Firestore; guard with toDate() if available
        const dateStr = r.generatedAt && r.generatedAt.toDate ? r.generatedAt.toDate().toLocaleDateString() : new Date(r.generatedAt).toLocaleDateString();
        list.innerHTML += `<div class="history-item"><div class="h-info"><h4>${r.type}</h4><p>${dateStr}</p></div><div class="h-action"><i class="fa-solid fa-download"></i></div></div>`;
    });
}

/* ===========================
   ASSIGN NOTIFICATION
   - Save simple notification configs in notification_configs collection
   =========================== */
window.saveNotification = async function() {
    const name = document.getElementById('notif-name').value;
    try { 
        await addDoc(collection(db, "notification_configs"), { name, recipients: document.getElementById('notif-recipients').value, createdAt: new Date() }); 
        alert("Saved!"); 
        loadNotifications(); 
    } catch(e) { alert(e.message); }
};

window.loadNotifications = async function() {
    const list = document.getElementById('notification-list');
    list.innerHTML = '';
    const q = await getDocs(collection(db, "notification_configs"));
    q.forEach(doc => {
        list.innerHTML += `<div class="notif-item"><div class="notif-info"><h4>${doc.data().name}</h4></div><div class="notif-actions"><i class="fa-solid fa-trash" onclick="deleteNotification('${doc.id}')"></i></div></div>`;
    });
};

window.deleteNotification = async function(id) { 
    if(confirm("Delete?")) {
        await deleteDoc(doc(db, "notification_configs", id));
        loadNotifications();
    }
};

/* ===========================
   BILLING & ASSIGN FEE
   - Autocomplete member search for bills and assignment
   - Bill rows management + calculation
   =========================== */
/* BILL - member search (autocomplete) */
const billMemberSearch = document.getElementById('bill-member-search');
const billResults = document.getElementById('bill-member-results');
if(billMemberSearch) {
    billMemberSearch.addEventListener('keyup', async (e) => {
        const term = (e.target.value || '').toLowerCase();
        if(term.length < 2) { billResults.style.display = 'none'; return; }
        const q = await getDocs(collection(db, "members"));
        billResults.innerHTML = '';
        q.forEach(doc => {
            const m = doc.data();
            if(m.fullName && m.fullName.toLowerCase().includes(term)) {
                const div = document.createElement('div');
                div.className = 'search-result-item';
                div.innerText = m.fullName;
                div.onclick = () => {
                    billMemberSearch.value = m.fullName;
                    document.getElementById('selected-bill-member-id').value = doc.id;
                    billResults.style.display = 'none';
                };
                billResults.appendChild(div);
            }
        });
        billResults.style.display = 'block';
    });
}

/* Calculate totals for bill items
   - expects each .item-row to have .item-qty, .item-price, .item-total
   - updates #bill-final-total (and #bill-subtotal if present)
*/
window.calculateTotal = function() {
    let subtotal = 0;
    document.querySelectorAll('.item-row').forEach(row => {
        const q = parseFloat(row.querySelector('.item-qty').value) || 0;
        const p = parseFloat(row.querySelector('.item-price').value) || 0;
        subtotal += q * p;
        row.querySelector('.item-total').innerText = `₹${(q*p).toFixed(2)}`;
    });

    // If #bill-subtotal exists in DOM update it; otherwise just update final total
    const subEl = document.getElementById('bill-subtotal');
    if(subEl) subEl.innerText = `₹${subtotal.toFixed(2)}`;
    document.getElementById('bill-final-total').innerText = `₹${subtotal.toFixed(2)}`;
};

/* Add / remove dynamic item rows in bill UI */
window.addNewItemRow = function() {
    const div = document.createElement('div');
    div.className = 'bill-items-grid item-row';
    div.innerHTML = `<input type="text" class="bill-row-input item-desc" value="Item"><input type="number" class="bill-row-input item-qty" value="1" onchange="calculateTotal()"><input type="number" class="bill-row-input item-price" value="0" onchange="calculateTotal()"><div class="item-total" style="color:white;">₹0.00</div><div class="remove-item-btn" onclick="removeRow(this)"><i class="fa-solid fa-trash"></i></div>`;
    document.getElementById('bill-items-container').appendChild(div);
};
window.removeRow = function(btn) { btn.closest('.item-row').remove(); calculateTotal(); };

/* Save bill document to 'bills' collection. For production include line items & member references. */
window.generateBill = async function() {
    try { 
        await addDoc(collection(db, "bills"), { total: document.getElementById('bill-final-total').innerText, createdAt: new Date() }); 
        alert("Bill Saved!"); 
        showSection('dashboard'); 
    } catch(e) { alert(e.message); }
};

/* ASSIGN FEE PACKAGE - member autocomplete similar to billing */
let selectedPackage = null;
const assignSearchInput = document.getElementById('assign-member-search');
const assignResultsBox = document.getElementById('assign-member-results');
if(assignSearchInput) {
    assignSearchInput.addEventListener('keyup', async (e) => {
        const term = (e.target.value || '').toLowerCase();
        if(term.length < 2) { assignResultsBox.style.display = 'none'; return; }
        const q = await getDocs(collection(db, "members"));
        assignResultsBox.innerHTML = '';
        q.forEach(doc => {
            const m = doc.data();
            if(m.fullName && m.fullName.toLowerCase().includes(term)) {
                const div = document.createElement('div');
                div.className = 'search-result-item';
                div.innerText = m.fullName;
                div.onclick = () => {
                    assignSearchInput.value = m.fullName;
                    document.getElementById('selected-assign-member-id').value = doc.id;
                    assignResultsBox.style.display = 'none';
                    document.getElementById('assign-member-preview').style.display = 'flex';
                    document.getElementById('assign-preview-name').innerText = m.fullName;
                    document.getElementById('assign-preview-id').innerText = `ID: ${doc.id.substring(0,8)}`;
                    document.getElementById('assign-preview-img').src = `https://ui-avatars.com/api/?name=${m.fullName}&background=random`;
                };
                assignResultsBox.appendChild(div);
            }
        });
        assignResultsBox.style.display = 'block';
    });
}

/* Select a fee package (UI + local state) */
window.selectPackage = function(el, pkgName, price) {
    document.querySelectorAll('.package-option').forEach(opt => opt.classList.remove('selected'));
    el.classList.add('selected');
    selectedPackage = { name: pkgName, price: price };
    document.getElementById('selected-pkg-display').style.display = 'block';
    document.getElementById('display-pkg-name').innerText = pkgName;
    document.getElementById('display-pkg-price').innerText = `₹${price}`;
};

/* Confirm assignment writes the selected package to the member document */
window.confirmAssignment = async function() {
    const memId = document.getElementById('selected-assign-member-id').value;
    if(!memId || !selectedPackage) return alert("Select member & package");
    try {
        await updateDoc(doc(db, "members", memId), { package: selectedPackage.name, updatedAt: new Date() });
        alert("Assigned!"); showSection('dashboard');
    } catch(e) { alert(e.message); }
};

/* ===========================
   UTIL / MODALS
   - closeModal: hide modal by id
   =========================== */
window.closeModal = function(id) { document.getElementById(id).style.display = 'none'; };

/* ===========================
   TODOs & Notes
   - Consider using server-side functions or cloud functions for heavy aggregations (revenue, large lists)
   - Normalize numeric values (prices/amounts) in Firestore as numbers rather than strings to simplify calculations
   - Add pagination for large collections (limit + startAfter) rather than fetching all documents with getDocs
   - Add input validation and better error handling in UI for production use
   - Secure Firestore with proper rules limiting writes/reads based on auth.uid and role
   =========================== */
