// member.js
// =============================================
// Member page script for Xpose Fitness
// - Auth guard (members only)
// - Populate dashboard/profile/settings/bills/notifications
// - Simple client-side actions (view, delete, filter, export placeholders)
// - Uses Firebase v12 modular SDK (Auth + Firestore)
// NOTE: Client-side checks improve UX only — enforce rules via Firebase Security Rules.
// =============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// -----------------------
// Firebase config & init
// -----------------------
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

// -----------------------
// Local state
// -----------------------
let currentMemberEmail = "";
let currentMemberDocId = ""; // Firestore doc ID for the member record

// -------------------------------------------------
// 1) AUTH CHECK - only allow 'Member' role to stay
//    on this page. Redirect others to index.html.
// -------------------------------------------------
onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists() && userDoc.data().role === 'Member') {
        const userData = userDoc.data();

        // store email for later member lookup
        currentMemberEmail = userData.email;

        // update small header widgets
        const headerName = document.getElementById('header-name');
        if (headerName) headerName.innerText = userData.fullName || "Member";

        const pageTitle = document.getElementById('page-title');
        if (pageTitle) pageTitle.innerText = `Welcome back, ${userData.fullName || "Member"}!`;

        // avatar URL (UI Avatars used for placeholder)
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(userData.fullName)}&background=random`;
        if (document.getElementById('header-avatar')) document.getElementById('header-avatar').src = avatarUrl;
        if (document.getElementById('prof-img-lg')) document.getElementById('prof-img-lg').src = avatarUrl;
        if (document.getElementById('set-avatar-img')) document.getElementById('set-avatar-img').src = avatarUrl;

        // fetch member details from 'members' collection
        await findMemberDetails();
      } else {
        // Not authorized or missing role -> redirect
        alert("Access Denied: Members only.");
        window.location.href = 'index.html';
      }
    } catch (err) {
      console.error("Auth state handling error:", err);
      window.location.href = 'index.html';
    }
  } else {
    // user not logged in -> redirect to login
    window.location.href = "index.html";
  }
});

// -----------------------
// 2) GLOBAL ACTIONS (exposed to window for HTML)
// -----------------------
window.handleLogout = () => {
  if (confirm("Logout?")) {
    signOut(auth).then(() => window.location.href = "index.html");
  }
};

/**
 * showSection(sectionId)
 * Simple view manager: toggles .active class on views and sidebar links.
 * Expects HTML IDs like #view-dashboard and #nav-dashboard.
 */
window.showSection = (sectionId) => {
  document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(el => el.classList.remove('active'));

  const view = document.getElementById(`view-${sectionId}`);
  if (view) view.classList.add('active');

  const nav = document.getElementById(`nav-${sectionId}`);
  if (nav) nav.classList.add('active');
};

// -----------------------
// BILL RECEIPT ACTIONS & FILTERING (client-side placeholders)
// -----------------------
window.exportCSV = () => {
  // TODO: implement real CSV export using bill data
  alert("Exporting billing history to CSV...");
};

window.deleteBill = (id) => {
  // Client-side removal placeholder (does not delete from Firestore).
  if (confirm("Are you sure you want to delete receipt " + id + "?")) {
    const rows = document.querySelectorAll('#bills-table-body tr');
    rows.forEach(r => { if (r.cells[0].innerText.includes(id)) r.style.display = 'none'; });
    alert("Receipt deleted.");
    // If you want deletion to persist, call deleteDoc on the bills collection
  }
};

window.viewReceiptBill = (id) => {
  // Placeholder for showing a receipt modal or redirect to PDF
  alert("Viewing Bill Receipt: " + id);
};

// filterBills: simple table row filter (status + search text)
window.filterBills = () => {
  const statusFilter = document.getElementById('bill-status-filter').value;
  const searchText = (document.getElementById('bill-search-filter').value || '').toLowerCase();
  const rows = document.querySelectorAll('#bills-table-body tr');

  let visibleCount = 0;

  rows.forEach(row => {
    // cells: 0=id, 1=date, 2=amount, 3=status
    const idText = (row.cells[0].textContent || '').toLowerCase();
    const amountText = (row.cells[2].textContent || '').toLowerCase();
    const statusText = (row.cells[3].textContent || '').trim();

    // treat empty filter as "show all"
    const statusMatch = (!statusFilter || statusFilter === 'Status' || statusFilter === 'All') ? true : (statusText.includes(statusFilter));
    const searchMatch = (!searchText) ? true : (idText.includes(searchText) || amountText.includes(searchText));

    if (statusMatch && searchMatch) {
      row.style.display = '';
      visibleCount++;
    } else {
      row.style.display = 'none';
    }
  });

  const resultsEl = document.getElementById('results-text');
  if (resultsEl) resultsEl.innerText = `Showing ${visibleCount} results`;
};

// -----------------------
// NOTIFICATION ACTIONS (placeholders)
// -----------------------
window.payBill = (id) => { alert(`Redirecting to payment gateway for invoice #${id}...`); };
window.viewBill = (id) => { alert(`Opening invoice PDF #${id}...`); };
window.viewReceipt = (id) => { alert(`Opening payment receipt #${id}...`); };
window.markAsRead = (btn) => { btn.innerText = "Read"; btn.style.opacity = "0.5"; btn.disabled = true; };

// -----------------------
// TOGGLE RENEWAL UI
// -----------------------
window.toggleRenewal = () => {
  const chk = document.getElementById('renew-toggle');
  const label = document.getElementById('renew-label');
  const text = document.getElementById('renew-text');
  if (chk && label && text) {
    if (chk.checked) {
      label.innerText = "ON";
      label.classList.add('on');
      text.innerText = "Auto-renews on Oct 31"; // TODO: use real renewal date from Firestore
    } else {
      label.innerText = "OFF";
      label.classList.remove('on');
      text.innerText = "Manual renewal required";
    }
  }
};

// -----------------------
// 3) FETCH MEMBER DATA
//    - findMemberDetails() queries "members" collection by email
//    - updateUI() fills DOM fields
// -----------------------
async function findMemberDetails() {
  try {
    if (!currentMemberEmail) return;

    // Search for the member document matching the logged-in user's email
    const q = query(collection(db, "members"), where("email", "==", currentMemberEmail));
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      // take the first matching doc
      const docSnap = querySnapshot.docs[0];
      const m = docSnap.data();
      currentMemberDocId = docSnap.id;

      updateUI(m, docSnap.id);
      await loadBills(docSnap.id);                // load bills for the member
      await loadBillingNotifications();          // load notification list (client-side mocked)
    } else {
      // No member doc yet — show partial UI and pre-fill email in settings form
      const nameEl = document.getElementById('prof-name-lg');
      if (nameEl) nameEl.innerText = "Complete Your Profile";

      const emailInput = document.getElementById('set-email');
      if (emailInput) emailInput.value = currentMemberEmail;
    }
  } catch (e) {
    console.error("findMemberDetails error:", e);
  }
}

// Populate UI fields from member doc
function updateUI(m, id) {
  if (!m) return;

  const nameLg = document.getElementById('prof-name-lg');
  if (nameLg) nameLg.innerText = m.fullName || '';

  const idEl = document.getElementById('prof-id-display');
  if (idEl) idEl.innerText = `ID: MEM-${id.substring(0, 6).toUpperCase()}`;

  if (m.bio && document.getElementById('prof-bio')) document.getElementById('prof-bio').innerText = m.bio;

  const planName = m.package || "No Active Plan";
  const dashPlanName = document.getElementById('dash-plan-name');
  if (dashPlanName) dashPlanName.innerText = planName;

  const dashPlanId = document.getElementById('dash-plan-id');
  if (dashPlanId) dashPlanId.innerText = `#MEM-${id.substring(0, 4).toUpperCase()}`;

  // Prefill settings form
  if (document.getElementById('set-fullname')) document.getElementById('set-fullname').value = m.fullName || "";
  if (document.getElementById('set-email')) document.getElementById('set-email').value = m.email || "";
  if (document.getElementById('set-phone')) document.getElementById('set-phone').value = m.phone || "";
  if (document.getElementById('set-address')) document.getElementById('set-address').value = m.address || "";
  if (m.bio && document.getElementById('set-bio')) document.getElementById('set-bio').value = m.bio;
}

// -----------------------
// 4) LOAD BILLS
//    - reads 'bills' collection where memberId == id
//    - if empty, shows fallback mock data (amounts 1000-2000 range)
// -----------------------
async function loadBills(id) {
  const tableBody = document.getElementById('bills-table-body');
  const resultsText = document.getElementById('results-text');

  if (!tableBody) return;

  try {
    const q = query(collection(db, "bills"), where("memberId", "==", id));
    const snap = await getDocs(q);

    tableBody.innerHTML = '';

    let bills = [];
    if (snap.empty) {
      // Fallback mock data (higher amount range)
      bills = [
        { id: '#INV-2023-001', date: 'Nov 15, 2023', amount: '1200.00', status: 'Paid' },
        { id: '#INV-2023-002', date: 'Oct 15, 2023', amount: '1500.00', status: 'Paid' },
        { id: '#INV-2023-003', date: 'Sep 15, 2023', amount: '1850.00', status: 'Pending' },
        { id: '#INV-2023-004', date: 'Aug 15, 2023', amount: '2000.00', status: 'Failed' }
      ];
    } else {
      snap.forEach(docRef => {
        const d = docRef.data();
        bills.push({
          id: `#INV-${docRef.id.substring(0, 6).toUpperCase()}`,
          date: d.createdAt ? new Date(d.createdAt.seconds * 1000).toLocaleDateString() : 'N/A',
          amount: d.total || '0.00',
          status: d.status || 'Pending'
        });
      });
    }

    // render rows
    bills.forEach(b => {
      let statusClass = 'st-pending';
      let dotColor = '#eab308';

      if (b.status === 'Paid') { statusClass = 'st-paid'; dotColor = '#22c55e'; }
      if (b.status === 'Failed') { statusClass = 'st-failed'; dotColor = '#ef4444'; }

      tableBody.innerHTML += `
        <tr>
            <td style="padding-left:30px; font-weight:700;">${b.id}</td>
            <td style="color:#9ca3af;">${b.date}</td>
            <td style="font-weight:700;">₹${b.amount}</td>
            <td><span class="status-badge ${statusClass}"><div class="dot" style="background:${dotColor};"></div> ${b.status}</span></td>
            <td class="action-cell" style="padding-right:30px;">
                <i class="fa-solid fa-eye action-icon" onclick="window.viewReceiptBill('${b.id}')" title="View"></i>
                <i class="fa-solid fa-download action-icon" title="Download"></i>
                <i class="fa-solid fa-trash action-icon icon-trash strict-red" onclick="window.deleteBill('${b.id}')" title="Delete"></i>
            </td>
        </tr>`;
    });

    if (resultsText) resultsText.innerText = `Showing 1-${bills.length} of ${bills.length} results`;
  } catch (err) {
    console.error("loadBills error:", err);
    tableBody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:20px;">Error loading bills.</td></tr>';
    if (resultsText) resultsText.innerText = `Showing 0 results`;
  }
}

// -----------------------
// 5) LOAD BILLING NOTIFICATIONS
//    - Client-side mocked list of 5 notifications with actions
//    - In production, read from a notifications collection and render similarly
// -----------------------
async function loadBillingNotifications() {
  const list = document.getElementById('notification-list-content');
  if (!list) return;

  // Mocked notifications (structured)
  const notifications = [
    {
      type: 'alert',
      title: 'Overdue Payment Alert',
      text: 'Action Required: Outstanding balance for <b>Invoice #INV-2024-005</b> is 5 days overdue.',
      date: '2 days ago',
      actionBtn: '<button class="btn-act btn-act-red" onclick="window.payBill(\'INV-2024-005\')">Pay Now</button>'
    },
    {
      type: 'success',
      title: 'New Invoice Generated',
      text: 'The invoice for your <b>June 2024 Membership</b> is now available. Total: <b>₹5999</b>.',
      date: 'June 15, 2024 • 09:00 AM',
      actionBtn: '<button class="btn-act btn-act-green" onclick="window.viewBill(\'INV-2024-006\')"><i class="fa-solid fa-eye"></i> View Bill</button>'
    },
    {
      type: 'info',
      title: 'Payment Confirmation',
      text: 'Thank you! We received your payment of <b>₹5999</b>. Ref: #TXN-8921.',
      date: 'May 28, 2024 • 02:45 PM',
      actionBtn: '<button class="btn-act btn-act-outline" onclick="window.viewReceipt(\'TXN-8921\')"><i class="fa-solid fa-file-invoice"></i> View Receipt</button>'
    },
    {
      type: 'info',
      title: 'Invoice Generated',
      text: 'The invoice for your <b>May 2024 Membership</b> was generated.',
      date: 'May 15, 2024',
      actionBtn: '<button class="btn-act btn-act-outline" onclick="window.viewBill(\'INV-2024-004\')">View Bill</button>'
    },
    {
      type: 'info',
      title: 'Payment Confirmation',
      text: 'Payment of <b>₹5999</b> processed successfully.',
      date: 'April 29, 2024',
      actionBtn: '<button class="btn-act btn-act-outline" onclick="window.viewReceipt(\'TXN-8800\')">View Receipt</button>'
    }
  ];

  // Build HTML for notifications
  let html = '';
  notifications.forEach(n => {
    let cardClass = 'notif-card';
    let iconHtml = '';
    let dotHtml = '';

    if (n.type === 'alert') {
      cardClass += ' type-alert';
      iconHtml = '<i class="fa-solid fa-triangle-exclamation"></i>';
      dotHtml = '<span class="n-dot" style="color:#ef4444; font-size:20px; line-height:0;">•</span>';
    } else if (n.type === 'success') {
      cardClass += ' type-success';
      iconHtml = '<i class="fa-solid fa-file-invoice"></i>';
      dotHtml = '<span class="n-dot" style="color:#22c55e; font-size:20px; line-height:0;">•</span>';
    } else {
      cardClass += ' type-info'; // default
      iconHtml = '<i class="fa-solid fa-check"></i>';
    }

    html += `
      <div class="${cardClass}">
        <div class="n-header">
          <div class="n-icon">${iconHtml}</div>
          <div class="n-content">
            <h4>${n.title} ${dotHtml}</h4>
            <p>${n.text}</p>
            <div class="n-footer">
              <div class="n-date"><i class="fa-regular fa-calendar"></i> ${n.date}</div>
              <div class="n-actions">${n.actionBtn}<button class="btn-act btn-act-outline" onclick="window.markAsRead(this)">Mark as Read</button></div>
            </div>
          </div>
        </div>
      </div>`;
  });

  list.innerHTML = html;
}

// -----------------------
// 6) SAVE SETTINGS (Personal details)
//    - Updates the 'members' doc or create one if missing
//    - Also updates the users collection to keep display name in sync
// -----------------------
const btnSavePersonal = document.getElementById('btn-save-personal');
if (btnSavePersonal) {
  btnSavePersonal.addEventListener('click', async (e) => {
    const originalText = btnSavePersonal.innerText;
    btnSavePersonal.innerText = "Saving...";
    btnSavePersonal.disabled = true;

    const newName = (document.getElementById('set-fullname') || {}).value || '';
    const newPhone = (document.getElementById('set-phone') || {}).value || '';
    const newAddress = (document.getElementById('set-address') || {}).value || '';
    const newBio = (document.getElementById('set-bio') || {}).value || '';

    try {
      if (currentMemberDocId) {
        // Update existing member doc
        await updateDoc(doc(db, "members", currentMemberDocId), {
          fullName: newName,
          phone: newPhone,
          address: newAddress,
          bio: newBio,
          updatedAt: serverTimestamp()
        });
      } else {
        // Create new member doc and capture ID
        const ref = await addDoc(collection(db, "members"), {
          fullName: newName,
          email: currentMemberEmail,
          phone: newPhone,
          address: newAddress,
          bio: newBio,
          role: 'Member',
          createdAt: serverTimestamp()
        });
        currentMemberDocId = ref.id;
      }

      // Keep 'users' collection display name in sync for header
      if (auth.currentUser) {
        await updateDoc(doc(db, "users", auth.currentUser.uid), { fullName: newName });
      }

      alert("Saved!");
      // Refresh to re-read data & UI (could be optimized to update DOM only)
      window.location.reload();
    } catch (err) {
      console.error("save settings error:", err);
      alert("Error: " + (err.message || err));
    } finally {
      btnSavePersonal.innerText = originalText;
      btnSavePersonal.disabled = false;
    }
  });
}
