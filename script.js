/* ======================================================
   1. CORE DATABASE & STATE MANAGEMENT
   ====================================================== */
const db = {
    // ข้อมูลเริ่มต้น (ถ้ายังไม่มีใน LocalStorage จะใช้อันนี้)
    defaultUsers: [
        { username: 'user', password: 'password', name: 'ร้านอาหารบ้านสวน', role: 'user', packageName: 'Smart Standard' },
        { username: 'admin', password: 'password', name: 'Admin System', role: 'admin' }
    ],

    users: [],
    currentUser: null,


    // 👇 เพิ่มบรรทัดนี้: เพื่อโหลดงานจากความจำเครื่อง
    tasks: JSON.parse(localStorage.getItem('hygieTasksDB')) || [],

    // เริ่มต้นระบบ
    init: function() {
        console.log("System Initializing...");

        // 1. โหลดข้อมูล User
        const savedUsers = localStorage.getItem('hygieUsersDB');
        if (savedUsers) {
            this.users = JSON.parse(savedUsers);
        } else {
            this.users = this.defaultUsers;
            this.saveUsers();
        }

        // 2. โหลดงานจากความจำ (เช็คชื่อ KEY ให้ตรงกัน!)
        const savedTasks = localStorage.getItem('hygieTasksDB'); // ใช้ชื่อนี้ให้เหมือนกันทั้งระบบ
        if (savedTasks) {
            this.tasks = JSON.parse(savedTasks);
        } else {
            // ถ้าไม่มีงานในเครื่องเลย ให้ใช้ค่าเริ่มต้นที่เราตั้งไว้
            if (typeof getDefaultBackendTasks === "function") {
                this.tasks = getDefaultBackendTasks();
                this.saveTasksToStorage(); // บันทึกค่าเริ่มต้นลงเครื่องทันที
            } else {
                this.tasks = [];
            }
        }

        // 3. โหลด Session (คนที่ล็อกอินค้างไว้)
        const storedUser = localStorage.getItem('hygieUser');
        if (storedUser) {
            this.currentUser = JSON.parse(storedUser);
        }

        // 4. เช็คหน้าจอและแสดงผล
        const isDashboard = window.location.pathname.includes("dashboard.html");
        if (isDashboard) {
            if (!this.currentUser) {
                window.location.href = "index.html";
            } else {
                this.renderDashboard(); // เรียกวาดหน้าจอ (ซึ่งจะไปเรียก renderAdminTasks ต่อ)
            }
        }
    },

    // บันทึกงานลงเครื่อง (ใช้ชื่อเดียวกันกับตอนโหลด)
    saveTasksToStorage: function() {
        localStorage.setItem('hygieTasksDB', JSON.stringify(this.tasks));
        console.log("Tasks saved to storage!");
    },
    saveSession: function() {
        localStorage.setItem('hygieUser', JSON.stringify(this.currentUser));
    },

    logout: function() {
        this.currentUser = null;
        localStorage.removeItem('hygieUser');
        window.location.href = "index.html";
    },

    // ฟังก์ชันเลือกแสดงผล Dashboard ตาม Role
    renderDashboard: function() {
        if (this.currentUser.role === 'admin') {
            // ✅ เปลี่ยนจาก alert เป็นการเรียกฟังก์ชันแสดงงาน Admin
            if (typeof renderAdminTasks === "function") {
                renderAdminTasks();
            }
            // สั่งโชว์ Section Admin และซ่อนของ User (ถ้ามี ID นี้ใน HTML)
            const adminView = document.getElementById("view-admin");
            const userView = document.getElementById("view-customer");
            if (adminView) adminView.classList.remove("hidden");
            if (userView) userView.classList.add("hidden");

        } else {
            renderUserDashboard();
            // ✅ เพิ่มบรรทัดนี้: เพื่อให้หน้า User โชว์สถานะที่ Admin อัปเดตให้
            if (typeof renderUserTracking === "function") {
                renderUserTracking();
            }
        }
    },


    // อัปเดตเมนูบาร์หน้าแรก (เปลี่ยนปุ่ม Login เป็น ชื่อคน)
    updateNav: function() {
        const navAuth = document.getElementById("nav-auth-section");
        if (!navAuth) return;

        if (this.currentUser) {
            navAuth.innerHTML = `
                <a href="dashboard.html" class="btn-modern" style="text-decoration:none; color:white; background:#00C3AA; padding:8px 15px; border-radius:20px;">
                    <i class="fas fa-user-circle"></i> ${this.currentUser.name}
                </a>
            `;
        }
    }
};

/* ======================================================
   2. AUTHENTICATION (Login / Register)
   ====================================================== */

// เปิด Modal
window.openModal = function(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.remove("hidden");
}

// ปิด Modal
window.closeModal = function(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add("hidden");
}

// สลับโหมด Login <-> Register
window.toggleAuthMode = function() {
    const groupName = document.getElementById("group-name");
    const title = document.querySelector("#auth-modal h2");
    const btn = document.getElementById("auth-btn-submit");
    const toggleLink = document.getElementById("auth-toggle-link");

    if (groupName.classList.contains("hidden")) {
        // ไปหน้าสมัคร
        groupName.classList.remove("hidden");
        title.innerText = "สมัครสมาชิกใหม่";
        btn.innerText = "ยืนยันการสมัคร";
        toggleLink.innerHTML = "มีบัญชีอยู่แล้ว? <b>เข้าสู่ระบบ</b>";
    } else {
        // กลับหน้า Login
        groupName.classList.add("hidden");
        title.innerText = "เข้าสู่ระบบ";
        btn.innerText = "เข้าสู่ระบบ";
        toggleLink.innerHTML = "ยังไม่มีบัญชี? <b>สมัครสมาชิก</b>";
    }
}

// กดปุ่มยืนยัน (Login หรือ Register)
window.handleAuthSubmit = function(event) {
    event.preventDefault(); // ห้ามรีเฟรชหน้า

    const usernameInput = document.getElementById("auth-user");
    const passwordInput = document.getElementById("auth-pass");
    const nameInput = document.getElementById("auth-name");

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    const isRegister = !document.getElementById("group-name").classList.contains("hidden");

    if (isRegister) {
        // --- สมัครสมาชิก ---
        const name = nameInput.value.trim();
        if (!username || !password || !name) {
            alert("กรุณากรอกข้อมูลให้ครบ");
            return;
        }
        // เช็คว่าชื่อซ้ำไหม
        if (db.users.find(u => u.username === username)) {
            alert("ชื่อผู้ใช้นี้ถูกใช้งานแล้ว");
            return;
        }

        const newUser = {
            username,
            password,
            name,
            role: "user",
            packageName: "Basic",
            registeredAt: new Date().toISOString()
        };

        db.users.push(newUser);
        db.saveUsers();
        alert("สมัครสมาชิกสำเร็จ! กรุณาล็อกอิน");
        location.reload();

    } else {
        // --- ล็อกอิน ---
        const foundUser = db.users.find(u => u.username === username && u.password === password);

        if (foundUser) {
            db.currentUser = foundUser;
            db.saveSession();
            alert(`ยินดีต้อนรับคุณ ${foundUser.name}`);
            window.location.href = "dashboard.html";
        } else {
            alert("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
        }
    }
};

/* ======================================================
   3. USER DASHBOARD (หน้าหลังบ้านลูกค้า)
   ====================================================== */
function renderUserDashboard() {
    const mainContent = document.getElementById("main-content"); // ต้องมี div id="main-content" ใน dashboard.html
    const user = db.currentUser;

    // อัปเดต Sidebar ฝั่งซ้าย
    const uName = document.getElementById("u-name");
    const uAvatar = document.getElementById("u-avatar");
    if (uName) uName.innerText = user.name;
    if (uAvatar) uAvatar.innerText = user.name.charAt(0).toUpperCase();

    // ถ้าไม่มี mainContent ให้จบ (เช่น กรณีเป็น admin)
    if (!mainContent) return;

    // สร้างเนื้อหา Dashboard
    mainContent.innerHTML = `
        <div style="max-width: 1000px; margin: 0 auto;">
            <div style="margin-bottom: 30px;">
                <h1 style="font-size: 28px; color: #333;">สวัสดี, คุณ ${user.name} 👋</h1>
                <p style="color: #666;">ยินดีต้อนรับสู่ระบบจัดการ HygieGo</p>
            </div>

            <div class="user-stats-grid">
                <div class="stat-card">
                    <div class="stat-icon orange"><i class="fas fa-clock"></i></div>
                    <div class="stat-info"><h4>สถานะร้าน</h4><p>ปกติ</p></div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon blue"><i class="fas fa-box-open"></i></div>
                    <div class="stat-info"><h4>แพ็คเกจ</h4><p>${user.packageName || 'Free'}</p></div>
                </div>
            </div>

             <div class="dashboard-section" style="margin-top:30px;">
                <h3>เมนูจัดการ</h3>
                <div style="display:flex; gap:10px; margin-top:15px;">
                    <button onclick="location.href='index.html'" class="btn-modern" style="background:#fff; color:#333; border:1px solid #ddd;">
                        <i class="fas fa-home"></i> กลับหน้าหลัก
                    </button>
                    <button onclick="db.logout()" class="btn-modern" style="background:#ff4757; color:white;">
                        <i class="fas fa-sign-out-alt"></i> ออกจากระบบ
                    </button>
                </div>
            </div>
        </div>
    `;
}
// =========================================
// 🆕 MODERN TIMELINE (วางไว้ท้ายสุดของไฟล์)
// =========================================
function renderModernTracking() {
    const trackBox = document.getElementById("tracking-list");
    if (!trackBox) return;

    // ข้อมูลจำลองตามรูปที่คุณส่งมา
    const steps = [
        { icon: "fa-check", title: "ยื่นข้อมูลเบื้องต้น", desc: "ส่งเอกสารและข้อมูลร้านเรียบร้อยแล้ว", date: "15 พ.ย. 2024", status: "done" },
        { icon: "fa-check", title: "ตรวจสอบเอกสาร", desc: "เอกสารครบถ้วนและถูกต้อง", date: "17 พ.ย. 2024", status: "done" },
        { icon: "fa-check", title: "นัดหมายตรวจพื้นที่", desc: "กำหนดวันตรวจสอบ 25 ธันวาคม 2024", date: "20 พ.ย. 2024", status: "done" },
        { icon: "fa-clock", title: "ตรวจสอบพื้นที่จริง", desc: "กำลังรอการตรวจสอบจากผู้เชี่ยวชาญ", date: "25 ธ.ค. 2024", status: "active" } // สีฟ้า
    ];

    let html = "";
    steps.forEach((step, index) => {
        let statusClass = step.status; // done หรือ active
        let iconHtml = step.status === 'done' ? '<i class="fas fa-check"></i>' : '<i class="far fa-clock"></i>';

        // ถ้าเป็นขั้นตอน active (สีฟ้า) ให้เปลี่ยนไอคอนเป็นสีฟ้า
        let iconStyle = step.status === 'active' ? 'background:#eff6ff; color:#3b82f6; border-color:#3b82f6;' : '';
    });

    trackBox.innerHTML = html;
}

function updateNavAuth() {
    // รองรับทั้ง index.html (มี id) และหน้าอื่น (มี class)
    const navAuth =
        document.getElementById('nav-auth-section') ||
        document.querySelector('.nav-auth');

    if (!navAuth) return;

    if (db.currentUser) {
        navAuth.innerHTML = `
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="badge" style="font-size:12px;">
              ${db.currentUser.role.toUpperCase()}
            </span>
            <span style="color:white; opacity:0.9;">
              ${db.currentUser.name}
            </span>
            <a href="index.html" class="btn-login" style="text-decoration:none;">Dashboard</a>
            <button class="btn-login" onclick="logout()">ออกจากระบบ</button>
          </div>
        `;
    } else {
        navAuth.innerHTML = `<button class="btn-login" onclick="openModal('auth-modal')">เข้าสู่ระบบ</button>`;
    }
}


document.addEventListener("DOMContentLoaded", function() {
    const savedUser = localStorage.getItem("hygieUser");
    if (savedUser) {
        db.currentUser = JSON.parse(savedUser);
    }
    // ✅ อัปเดต Navbar ทุกหน้า
    if (typeof updateNavAuth === "function") updateNavAuth();

    // ✅ เช็คหน้าปัจจุบัน
    const path = window.location.pathname;
    if (window.location.pathname.includes("dashboard.html")) {
        if (typeof renderDashboardPage === "function") renderDashboardPage();

        // 👇 ต้องมีบรรทัดนี้ ข้อมูลถึงจะโผล่ใน id="tracking-list"
        if (typeof renderUserTracking === "function") renderUserTracking();
    }
    if (path.includes("dashboard.html")) {
        // ถ้าอยู่หน้า Dashboard ให้เรียกฟังก์ชันแสดงข้อมูล
        renderDashboardPage();
    } else if (db.currentUser && isHomePage()) {
        // ถ้าอยู่หน้าแรก ให้โชว์หน้า Dashboard จำลอง (ถ้ามี)
        updateUI();
    }
});


// ฟังก์ชันเช็คว่าตอนนี้อยู่หน้าหลักหรือไม่
function isHomePage() {
    const path = window.location.pathname;
    // ถ้าลงท้ายด้วย index.html หรือเป็น root (/) ถือว่าเป็นหน้าแรก
    return path.endsWith("index.html") || path.endsWith("/") || !path.includes(".html");
}

// --- 2. MODAL & HELPER ---
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }

function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// --- 3. AUTH LOGIC (แก้ใหม่) ---
function login() {
    updateNavAuth();
    const userInput = document.getElementById('login-user').value.toLowerCase().trim();
    if (!userInput) return alert("กรุณากรอกชื่อผู้ใช้");

    let role = 'user';
    let hasPaid = false;

    if (userInput === 'partner') {
        role = 'partner';
        hasPaid = true;
    }
    if (userInput === 'admin') {
        role = 'admin';
        hasPaid = true;
    }

    // ตั้งค่า User
    db.currentUser = {
        name: userInput.charAt(0).toUpperCase() + userInput.slice(1),
        role: role,
        hasPaid: hasPaid,
        queue: 'Q-' + Math.floor(Math.random() * 900 + 100)
    };

    // **บันทึกข้อมูลลงเครื่อง (เพื่อให้เปลี่ยนหน้าแล้วไม่หลุด)**
    localStorage.setItem("hygieUser", JSON.stringify(db.currentUser));

    // เช็คว่ากดมาจากหน้าไหน
    if (!isHomePage()) {
        // ถ้าอยู่หน้าอื่น (เช่น services, pricing) ให้เด้งกลับไปหน้าหลักเพื่อเข้า Dashboard
        window.location.href = "index.html";
    } else {
        // ถ้าอยู่หน้าหลักอยู่แล้ว ให้อัปเดตหน้าจอทันที
        updateUI();
        closeModal('auth-modal');
    }
}

function logout() {
    db.currentUser = null;
    localStorage.removeItem("hygieUser"); // ลบข้อมูลออกจากเครื่อง

    // รีเฟรชหน้าจอ (ถ้าอยู่หน้าหลักจะกลับเป็นหน้า Home, ถ้าอยู่หน้าอื่นก็รีเฟรชปกติ)
    if (isHomePage()) {
        location.reload();
    } else {
        window.location.href = "index.html";
    }
}

// --- 4. UI UPDATE (DASHBOARD) ---
function updateUI() {
    // ฟังก์ชันนี้ทำงานเฉพาะหน้า index.html ที่มี Dashboard เท่านั้น
    const homepage = document.getElementById('homepage-content');
    const dashboard = document.getElementById('system-dashboard');

    if (!homepage || !dashboard) return; // ถ้าหาไม่เจอ (เช่นอยู่หน้า pricing) ก็ไม่ต้องทำอะไร

    if (db.currentUser) {
        // ซ่อนหน้าแรก โชว์ Dashboard
        homepage.classList.add('hidden');
        document.getElementById('nav-auth-section').classList.add('hidden'); // ซ่อนปุ่ม Login
        dashboard.classList.remove('hidden');

        // อัปเดตข้อมูลใน Sidebar
        document.getElementById('u-name').innerText = db.currentUser.name;
        document.getElementById('u-avatar').innerText = db.currentUser.name.charAt(0);
        document.getElementById('role-badge').innerText = db.currentUser.role.toUpperCase();

        renderMenu();
        renderView(db.currentUser.role === 'admin' ? 'view-admin' : 'view-customer');
    }
}

// --- 5. RENDER MENU & VIEWS ---
function renderMenu() {
    const menu = document.getElementById('sidebar-menu');
    let html = '';

    if (db.currentUser.role === 'user') {
        html += `<a href="#" onclick="renderView('view-customer')" class="active"><i class="fas fa-home"></i> ภาพรวม</a>`;
        html += `<a href="#" onclick="renderView('view-chat')"><i class="fas fa-comments"></i> ติดต่อเจ้าหน้าที่</a>`;
    } else if (db.currentUser.role === 'partner') {
        html += `<a href="#" onclick="renderView('view-partner')" class="active"><i class="fas fa-briefcase"></i> งานที่รับได้</a>`;
    } else if (db.currentUser.role === 'admin') {
        html += `<a href="#" onclick="renderView('view-admin')" class="active"><i class="fas fa-chart-line"></i> ภาพรวม</a>`;
        html += `<a href="#" onclick="renderView('view-admin-tasks')"><i class="fas fa-list-check"></i> งาน Backend</a>`;
        html += `<a href="#" onclick="renderView('view-admin-queues')"><i class="fas fa-route"></i> คิว/ติดตามงาน</a>`;
        html += `<a href="#" onclick="renderView('view-chat')"><i class="fas fa-comments"></i> แชทลูกค้า</a>`;
    }

    menu.innerHTML = html;
}

function renderView(viewId) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    const target = document.getElementById(viewId);
    if (target) target.classList.remove('hidden');

    // เรียกโหลดข้อมูลให้ตรงกับหน้าที่เปิด
    if (viewId === 'view-admin') loadAdminData();
    if (viewId === 'view-admin-queues') renderAdminQueues();
    if (viewId === 'view-admin-tasks') renderAdminTasks();
    if (viewId === 'view-staff-mgmt') renderAdminTasks(); // ใช้ฟังก์ชันเดียวกันจัดการ
}


// --- 6. DATA LOADING MOCKUP ---
function loadCustomerData() {
    document.getElementById('user-queue').innerText = db.currentUser.queue;
    const pkgName =
        db.currentUser.packageName ||
        (db.currentUser.hasPaid ? "Smart Standard" : "Starter (Free)");

    document.getElementById('active-package').innerText = pkgName;

    document.getElementById('queue-status').innerText = db.currentUser.hasPaid ? "กำลังดำเนินการตรวจสอบ" : "รอการอัปเกรดแพ็คเกจ";
    document.getElementById('queue-status').style.color = db.currentUser.hasPaid ? "#00C3AA" : "#aaa";

    // Tracking Mockup
    const track = document.getElementById('tracking-list');
    track.innerHTML = `
        <div class="track-item">
            <div class="dot active"></div>
            <div><small>วันนี้</small><div>ส่งเอกสารเข้าระบบ</div></div>
        </div>
        <div class="track-item">
            <div class="dot ${db.currentUser.hasPaid ? 'active' : ''}"></div>
            <div><small>สถานะ</small><div>${db.currentUser.hasPaid ? 'ชำระเงินเรียบร้อย' : 'รอชำระเงิน'}</div></div>
        </div>
    `;
}

function loadPartnerJobs() {
    document.getElementById('partner-jobs').innerHTML = `
        <div class="card">
            <h3>ร้านก๋วยเตี๋ยวลุงหนวด (Q-102)</h3>
            <p>ต้องการตรวจมาตรฐานความสะอาด</p>
            <button class="btn-sm" onclick="alert('รับงานแล้ว')">รับงาน</button>
        </div>
    `;
}

function loadAdminData() {
    const revEl = document.getElementById('report-rev');
    const orderEl = document.getElementById('report-orders');
    const tableBody = document.getElementById('admin-table');

    if (!revEl || !orderEl || !tableBody) return;

    // 1. คำนวณรายได้และจำนวนงานจริงจาก db.orders
    const totalRev = db.orders.reduce((sum, o) => sum + o.price, 0);
    revEl.innerText = `฿${totalRev.toLocaleString()}`;
    orderEl.innerText = db.orders.length;

    // 2. แสดงรายการในตาราง Admin Dashboard
    tableBody.innerHTML = db.orders.map(o => `
        <tr>
            <td><strong>${o.queue}</strong></td>
            <td>${o.customer}</td>
            <td>${o.pkg}</td>
            <td><i class="far fa-user"></i> ${o.staff}</td>
            <td><span class="badge ${o.status.toLowerCase()}">${o.status}</span></td>
            <td><button class="btn-sm" onclick="alert('แก้ไข ${o.customer}')">Edit</button></td>
        </tr>
    `).join('');
}

function updateStatus(id, status) {
    const order = db.orders.find(o => o.id === id);
    if (!order) return alert("ไม่พบงาน");

    order.status = status;

    // อัปเดตหน้าจอทันที
    loadAdminData();
    if (document.getElementById('admin-queue-table')) renderAdminQueues();




    alert("อัปเดตสถานะสำเร็จ");
}

// --- 7. CHAT & PAYMENT ---
let botMode = true;

function toggleBot() {
    botMode = !botMode;
    document.getElementById('btn-bot-mode').innerText = botMode ? "AI Bot Mode" : "Human Mode";
}

// --- 7. CHAT SYSTEM (ปรับปรุงใหม่) ---

// ฟังก์ชันเปิด-ปิดหน้าต่างแชท
function toggleChatWindow() {
    const chatWidget = document.getElementById('chat-widget');
    chatWidget.classList.toggle('hidden');

    // ถ้าเปิดแชท ให้เคอร์เซอร์ไปรอที่ช่องพิมพ์ทันที
    if (!chatWidget.classList.contains('hidden')) {
        document.getElementById('chat-input').focus();
    }
}

// ฟังก์ชันกด Enter เพื่อส่ง
function handleChatEnter(e) {
    if (e.key === 'Enter') {
        sendMessage();
    }
}

// ฟังก์ชันส่งข้อความและ Bot ตอบกลับ
function sendMessage() {
    const input = document.getElementById('chat-input');
    const txt = input.value.trim();
    if (!txt) return;

    const chatBody = document.getElementById('chat-body');

    // 1. แสดงข้อความผู้ใช้
    chatBody.innerHTML += `<div class="chat-msg user-msg">${txt}</div>`;
    input.value = "";
    chatBody.scrollTop = chatBody.scrollHeight; // เลื่อนลงล่างสุด

    // 2. จำลอง Bot ตอบกลับ (Delay 0.8 วินาที)
    setTimeout(() => {
        let reply = "ขออภัยครับ ผมยังไม่เข้าใจคำถาม";

        // Logic ตอบคำถามง่ายๆ
        if (txt.includes("ราคา") || txt.includes("แพ็คเกจ")) {
            reply = "แพ็คเกจเริ่มต้น Smart Standard ราคา 9,900 บาท/ปี ครับ <br><a href='pricing.html' style='color:#00C3AA'>ดูรายละเอียด</a>";
        } else if (txt.includes("ติดต่อ") || txt.includes("โทร")) {
            reply = "ติดต่อเราได้ที่เบอร์ 02-123-4567 หรือ Line: @HygieGo ครับ";
        } else if (txt.includes("บริการ") || txt.includes("ทำอะไร")) {
            reply = "เราให้บริการตรวจสอบมาตรฐานความสะอาดและระบบจัดการร้านอาหารครับ";
        } else if (txt.includes("สวัสดี") || txt.includes("hi")) {
            reply = "สวัสดีครับ! สนใจสอบถามเรื่องอะไรดีครับ?";
        }

        chatBody.innerHTML += `<div class="chat-msg bot-msg">${reply}</div>`;
        chatBody.scrollTop = chatBody.scrollHeight;
    }, 800);
}

function processPayment() {
    alert("ชำระเงินสำเร็จ! กรุณาล็อกอินใหม่เพื่ออัปเดตสถานะ");
    closeModal('payment-modal');
    // อัปเกรด User ปัจจุบัน (ถ้าล็อกอินอยู่)
    if (db.currentUser) {
        db.currentUser.hasPaid = true;
        localStorage.setItem("hygieUser", JSON.stringify(db.currentUser));
        window.location.href = "index.html";
    }
}
// =============================
// ✅ ADMIN: BACKEND TASK MANAGER
// =============================
function getDefaultBackendTasks() {
    const base = [
        "ระบบ login&user",
        "ระบบแชท (การรับข้อความ real time database)",
        "ระบบติดตามประมวลผลสถานะ",
        "TransAi (Ai model)",
        "ระบบแพ็กเกจ (เงื่อนไข/สิทธิ)",
        "ระบบแจ้งเตือน (tigger/push)",
        "ระบบแชทบอท logic",
        "ระบบชำระเงิน (payment gateway, ความปลอดภัย)",
        "ระบบรายงานการดำเนินการ",
        "ระบบสำหรับแอดมิน",
        "ระบบสำหรับพาร์ทเนอร์ (จัดการข้อมูล)",
        "ระบบจองคิว (จัดการเวลา/conflict)"
    ];

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');

    return base.map((title, idx) => ({
        id: 1000 + idx,
        title,
        customer: "ร้านอาหารบ้านสวน", // 👈 ต้องมีชื่อลูกค้าเริ่มต้น ไม่งั้นในตารางจะไม่ขึ้นชื่อ!
        desc: "งานระบบเบื้องหลัง",
        status: "todo",
        priority: "mid",
        due: `${yyyy}-${mm}-${dd}`,
        createdAt: Date.now()
    }));
}

function saveTasksToStorage() {
    // ใช้ชื่อ Key ให้เหมือนกันทั้งระบบ (แนะนำ "hygieTasksDB")
    localStorage.setItem("hygieTasksDB", JSON.stringify(db.tasks));
}

function resetTasks() {
    if (!confirm("ต้องการรีเซ็ตงานเป็นค่าเริ่มต้นใช่ไหม?")) return;
    db.tasks = getDefaultBackendTasks();
    saveTasksToStorage();
    renderAdminTasks();
}

function ensureAdmin() {
    if (!db.currentUser || db.currentUser.role !== "admin") {
        alert("เฉพาะแอดมินเท่านั้น");
        return false;
    }
    return true;
}

function renderAdminTasks() {
    // 1. ตรวจสอบ ID ตาราง (ต้องตรงกับใน HTML)
    const list = document.getElementById("admin-task-list") || document.getElementById("admin-task-table");
    const staffView = document.getElementById('view-staff-mgmt');

    if (list) {
        if (db.tasks.length === 0) {
            list.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:20px; color:#999;">ยังไม่มีงานในระบบ</td></tr>`;
        } else {
            list.innerHTML = db.tasks.map(t => `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding:10px;">${t.id}</td>
                    <td style="padding:10px;"><strong>${t.customer}</strong><br><small>${t.title}</small></td>
                    <td style="padding:10px;"><span class="status-badge ${t.status}">${t.status}</span></td>
                    <td style="padding:10px;">${t.due || '-'}</td>
                    <td style="padding:10px;">
                        <button class="btn-sm" onclick="deleteTask(${t.id})" style="color:red; background:none; border:none; cursor:pointer;"><i class="fas fa-trash"></i></button>
                    </td>
                </tr>
            `).join('');
        }
    }

    // 2. ส่วนแสดงผล Staff Card (ถ้ามีหน้าเจ้าหน้าที่)
    if (staffView && !staffView.classList.contains('hidden')) {
        const staffGroups = {};
        db.tasks.forEach(t => {
            const staffName = t.staff || "ยังไม่ระบุ";
            if (!staffGroups[staffName]) staffGroups[staffName] = [];
            staffGroups[staffName].push(t.customer);
        });

        let html = `<div class="view-header"><h2><i class="fas fa-users-cog"></i> สรุปการดูแลของเจ้าหน้าที่</h2></div><div class="stats-grid">`;
        for (const name in staffGroups) {
            html += `
                <div class="card" style="background:white; padding:15px; border-radius:10px; box-shadow:0 2px 5px rgba(0,0,0,0.1);">
                    <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
                        <div class="avatar" style="background:#00C3AA; color:white; width:30px; height:30px; border-radius:50%; display:flex; align-items:center; justify-content:center;">${name.charAt(0)}</div>
                        <strong>${name}</strong>
                    </div>
                    <p style="font-size:13px;">ดูแลทั้งหมด ${staffGroups[name].length} ร้าน:</p>
                    <ul style="font-size:12px; padding-left:20px; color:#555;">
                        ${staffGroups[name].map(shop => `<li>${shop}</li>`).join('')}
                    </ul>
                </div>`;
        }
        html += `</div>`;
        staffView.innerHTML = html;
    }
}

function openTaskModal(id) {
    if (!ensureAdmin()) return;

    // 1. ล้างค่าทุกช่อง (เพิ่มการล้าง task-customer เข้าไป)
    document.getElementById("task-id").value = "";
    document.getElementById("task-customer").value = ""; // 👈 ต้องล้างตรงนี้ด้วย
    document.getElementById("task-title").value = "";
    document.getElementById("task-desc").value = "";
    document.getElementById("task-status").value = "todo";
    document.getElementById("task-priority").value = "mid";
    document.getElementById("task-due").value = "";

    if (id) {
        const t = db.tasks.find(x => x.id === id);
        if (!t) return;
        document.getElementById("task-id").value = t.id;
        document.getElementById("task-customer").value = t.customer || ""; // 👈 ดึงค่าลูกค้ามาแก้
        document.getElementById("task-title").value = t.title || "";
        document.getElementById("task-desc").value = t.desc || "";
        document.getElementById("task-status").value = t.status || "todo";
        document.getElementById("task-priority").value = t.priority || "mid";
        document.getElementById("task-due").value = t.due || "";
    }

    openModal("task-modal");
}

/* ======================================================
   ADMIN TASK MANAGEMENT (แก้ไขล่าสุด)
   ====================================================== */

function saveTask() {
    if (!ensureAdmin()) return;

    const idRaw = document.getElementById("task-id").value;
    const title = document.getElementById("task-title").value.trim();
    const desc = document.getElementById("task-desc").value.trim();
    const status = document.getElementById("task-status").value;
    const priority = document.getElementById("task-priority").value;
    const due = document.getElementById("task-due").value;
    const customer = document.getElementById("task-customer").value.trim();

    if (!title || !customer) return alert("กรุณากรอกข้อมูลให้ครบ (ชื่องานและชื่อลูกค้า)");

    if (idRaw && idRaw !== "") {
        // แก้ไขงานเดิม
        const id = Number(idRaw);
        const t = db.tasks.find(x => x.id === id);
        if (t) {
            Object.assign(t, { title, desc, status, priority, due, customer });
            console.log("Updated Task ID:", id);
        }
    } else {
        // เพิ่มงานใหม่
        const nextId = db.tasks.length ? Math.max(...db.tasks.map(x => x.id)) + 1 : 1000;
        db.tasks.push({
            id: nextId,
            title, desc, status, priority, due, customer,
            createdAt: Date.now()
        });
        console.log("Created New Task ID:", nextId);
    }

    db.saveTasksToStorage();
    closeModal("task-modal");
    
    // สำคัญ: เรียกฟังก์ชันวาดตารางใหม่
    if (typeof renderAdminTasks === "function") renderAdminTasks();
    if (typeof renderUserTracking === "function") renderUserTracking();
}

function deleteTask(id) {
    if (!ensureAdmin()) return;
    if (!confirm("ลบงานนี้ใช่ไหม?")) return;
    db.tasks = db.tasks.filter(t => t.id !== id);
    db.saveTasksToStorage();
    renderAdminTasks();
}

function quickStatus(id, status) {
    if (!ensureAdmin()) return;
    const t = db.tasks.find(x => x.id === id);
    if (t) {
        t.status = status;
        db.saveTasksToStorage();
        renderAdminTasks();
        if(typeof renderUserTracking === "function") renderUserTracking();
    }
}

// ฟังก์ชันเปิด Modal และล้างค่า (วางไว้ใช้ตอนกดปุ่ม "เพิ่มงาน")
window.openTaskModal = function(id = null) {
    const modal = document.getElementById("task-modal");
    if (!modal) return;
    
    // 1. ล้างค่าในฟอร์มให้สะอาดก่อนเสมอ
    document.getElementById("task-id").value = "";
    document.getElementById("task-title").value = "";
    document.getElementById("task-customer").value = "";
    document.getElementById("task-desc").value = "";
    document.getElementById("task-status").value = "todo";
    document.getElementById("task-priority").value = "mid";
    document.getElementById("task-due").value = "";

    // 2. ถ้ามี ID ส่งมา (แปลว่ากดปุ่ม แก้ไข) ให้ไปดึงข้อมูลมาใส่
    if (id) {
        const task = db.tasks.find(t => t.id === id);
        if (task) {
            document.getElementById("task-id").value = task.id;
            document.getElementById("task-customer").value = task.customer || "";
            document.getElementById("task-title").value = task.title || "";
            document.getElementById("task-desc").value = task.desc || "";
            document.getElementById("task-status").value = task.status || "todo";
            document.getElementById("task-priority").value = task.priority || "mid";
            document.getElementById("task-due").value = task.due || "";
        }
    }

    modal.classList.remove("hidden");
};

/* ======================================================
   USER TRACKING (ดึงงานจาก Admin มาโชว์)
   ====================================================== */
function renderUserTracking() {
    const container = document.getElementById("tracking-list"); 
    if (!container || !db.currentUser) return;

    // กรองเฉพาะงานที่ชื่อ customer ตรงกับชื่อคนที่ Login อยู่
    const myTasks = db.tasks.filter(t => t.customer === db.currentUser.name);

    if (myTasks.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:#999; padding:20px;">ยังไม่มีการอัปเดตสถานะงานในขณะนี้</p>`;
        return;
    }

    container.innerHTML = myTasks.map(t => `
        <div class="tracking-item" style="display:flex; justify-content:space-between; align-items:center; padding:15px; border-bottom:1px solid #eee;">
            <div>
                <div style="font-weight:600; color:#333;">${escapeHtml(t.title)}</div>
                <small style="color:#666;">กำหนดเสร็จ: ${t.due || 'รอกำหนดวัน'}</small>
            </div>
            <div style="text-align:right;">
                <span class="status-badge ${t.status}" style="font-size:12px; padding:4px 10px; border-radius:15px; background:${t.status === 'done' ? '#e8f5e9' : (t.status === 'doing' ? '#fff8e1' : '#f1f5f9')}; color:${t.status === 'done' ? '#2e7d32' : (t.status === 'doing' ? '#f57f17' : '#64748b')};">
                    ${t.status === 'done' ? '✅ สำเร็จ' : (t.status === 'doing' ? '🏗️ กำลังทำ' : '⏳ รอดำเนินการ')}
                </span>
            </div>
        </div>
    `).join('');
}

// --- ส่วนแสดงโครงสร้าง Dashboard หลัก ---
function renderAdminDashboard() {
    const dash = document.getElementById("system-dashboard");
    if (!dash) return;

    // เปลี่ยน Body Class เพื่อให้ CSS ทำงานถูกต้อง
    document.body.classList.add('system-mode');
    dash.classList.remove('hidden');

    dash.innerHTML = `
        <div class="admin-layout">
            <aside class="sidebar">
                <div class="sidebar-header">
                    <i class="fas fa-shield-alt"></i> HygieGo Admin
                </div>
                <nav class="sidebar-nav">
                    <a href="javascript:void(0)" class="nav-item active" onclick="window.switchAdminTab(this, 'Dashboard')">
                        <i class="fas fa-th-large"></i> Dashboard
                    </a>
                    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Customers')">
                        <i class="fas fa-users"></i> Customers
                    </a>
                    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Staff')">
                        <i class="fas fa-user-tie"></i> Staff
                    </a>
                </nav>
                <div class="sidebar-footer" onclick="db.logout()" style="cursor:pointer;">
                    <i class="fas fa-sign-out-alt"></i> ออกจากระบบ
                </div>
            </aside>
            <main class="main-content">
                <header class="admin-header">
                    <h2 id="admin-title">Dashboard Overview</h2>
                    <div class="admin-profile">
                        <span>แอดมินกาย</span>
                        <div class="avatar">A</div>
                    </div>
                </header>
                
                <div id="admin-main-view">
                    <section class="admin-stats">
                        <div class="stat-card"><h3>12</h3><p>รายการวันนี้</p></div>
                        <div class="stat-card"><h3>฿159,000</h3><p>รายได้รวม</p></div>
                        <div class="stat-card"><h3>45</h3><p>ลูกค้าทั้งหมด</p></div>
                    </section>

                    <div class="table-container">
                        <table class="admin-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Customer</th>
                                    <th>Package</th>
                                    <th>Status</th>
                                    <th>Staff</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="admin-table-body">
                                </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    `;

    // เรียกวาดข้อมูลตารางทันที
    window.renderAdminQueues();
}

// --- ฟังก์ชันวาดตาราง (Queues) ---
window.renderAdminQueues = function() {
    const tableBody = document.getElementById("admin-table-body");
    if (!tableBody) return;

    tableBody.innerHTML = ""; // ล้างหน้าเก่า

    db.orders.forEach((order) => {
        const row = document.createElement("tr");
        const statusClass = order.status === 'Done' ? 'status-done' : 'status-pending';
        const statusText = order.status === 'Done' ? 'สำเร็จ' : 'รอตรวจ';

        row.innerHTML = `
            <td>#${order.id}</td>
            <td><strong>${order.customer}</strong></td>
            <td>${order.pkg}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>${order.staff}</td>
            <td>
                <button class="btn-action edit" onclick="window.handleStatus(${order.id})">
                    <i class="fas fa-sync-alt"></i>
                </button>
                <button class="btn-action delete" onclick="window.handleDelete(${order.id})">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
};
// ฟังก์ชันสำหรับเปลี่ยนสถานะจริง
function updateStatus(id, newStatus) {
    const order = db.orders.find(o => o.id === id);
    if (order) {
        order.status = newStatus;
        alert(`อัปเดต ${order.customer} เป็น ${newStatus} เรียบร้อย`);
        loadAdminData(); // อัปเดตหน้า Dashboard ไปด้วย
    }
}

// ฟังก์ชันเสริมสำหรับอัปเดตสถานะจริง
function updateOrderStatus(orderId, newStatus) {
    const order = db.orders.find(o => o.id === orderId);
    if (order) {
        order.status = newStatus;
        alert(`อัปเดตสถานะของคิว ${order.queue} เป็น ${newStatus} แล้ว`);
        loadAdminData(); // โหลดหน้าหลักใหม่ให้ข้อมูลซิงค์กัน
    }
}

// ✅ เพิ่มฟังก์ชันใหม่ต่อท้ายไฟล์ script.js
function assignStaff(orderId) {
    const staffName = prompt("กรุณาระบุชื่อพนักงานที่รับผิดชอบงานนี้:");
    if (staffName) {
        const order = db.orders.find(o => o.id === orderId);
        if (order) {
            order.staff = staffName;
            renderAdminQueues(); // รีเฟรชตาราง
        }
    }
}

// ✅ แถม: ฟังก์ชันสำหรับกดปุ่ม "+ ระบุพนักงาน"
function assignStaff(orderId) {
    const staffName = prompt("กรุณาระบุชื่อพนักงานที่รับผิดชอบงานนี้:");
    if (staffName) {
        const order = db.orders.find(o => o.id === orderId);
        if (order) {
            order.staff = staffName;
            // บันทึกและรีเฟรชตาราง
            renderAdminQueues();
            alert(`มอบหมายงานให้ ${staffName} เรียบร้อย!`);
        }
    }
}
// =========================================
// 🆕 ฟังก์ชันสร้างไทม์ไลน์ (Modern Timeline)
// =========================================
function renderModernTracking() {
    const trackBox = document.getElementById("tracking-list");
    if (!trackBox) return;

    // จำลองสถานะปัจจุบัน (แก้ตรงนี้ได้เพื่อให้เปลี่ยนตามจริง)
    // 0=ลงทะเบียน, 1=ชำระเงิน, 2=ประเมิน, 3=รอตรวจ, 4=ใบรับรอง
    let currentStep = 1;

    // ตรวจสอบข้อมูลจริงจาก db ถ้ามี
    if (db.currentUser && db.currentUser.hasPaid) currentStep = 2;
    // ถ้าอยากให้ขยับไปขั้นตอนอื่น ลองแก้เลข currentStep ดูครับ

    const steps = [
        { icon: "fa-user-check", title: "ลงทะเบียนบัญชี", desc: "สร้างบัญชีเรียบร้อยแล้ว" },
        { icon: "fa-credit-card", title: "ชำระค่าบริการ", desc: "รอการยืนยันการชำระเงิน" },
        { icon: "fa-clipboard-list", title: "ประเมินตนเอง", desc: "ทำแบบประเมินในระบบ" },
        { icon: "fa-user-tie", title: "ผู้เชี่ยวชาญเข้าตรวจ", desc: "นัดหมายวันเข้าตรวจหน้างาน" },
        { icon: "fa-certificate", title: "รับใบรับรอง", desc: "ออกใบรับรอง E-Certificate" }
    ];

    let html = "";
    steps.forEach((step, index) => {
        let statusClass = "";
        let iconHtml = `<i class="fas ${step.icon}"></i>`;

        if (index < currentStep) {
            statusClass = "done"; // เสร็จแล้ว
            iconHtml = `<i class="fas fa-check"></i>`;
        } else if (index === currentStep) {
            statusClass = "active"; // กำลังทำ
        }

        html += `
        <div class="timeline-item ${statusClass}">
            <div class="timeline-line"></div>
            <div class="timeline-icon">${iconHtml}</div>
            <div class="timeline-content">
                <h4>${step.title}</h4>
                <p>${step.desc}</p>
            </div>
        </div>`;
    });

    trackBox.innerHTML = html;
}

// เรียกใช้งานตอนโหลดหน้า
document.addEventListener("DOMContentLoaded", () => {
    renderModernTracking();
});
// ถ้าโหลดหน้าแล้วไม่ขึ้น ให้เรียกซ้ำตอน Login สำเร็จด้วย
// =========================================
// 🆕 DOCUMENT LIST (วางไว้ท้ายสุดของไฟล์)
// =========================================
function renderDocuments() {
    const docBox = document.getElementById("document-list");
    if (!docBox) return;

    const docs = [
        { name: "ใบอนุญาตประกอบกิจการ", date: "15 พ.ย. 2024", status: "done" },
        { name: "แผนผังร้าน", date: "15 พ.ย. 2024", status: "done" },
        { name: "รายชื่อพนักงาน", date: "16 พ.ย. 2024", status: "done" },
        { name: "ระเบียบการทำความสะอาด", date: "รออัพโหลด", status: "pending" }
    ];

    let html = "";
    docs.forEach(doc => {
        let isDone = doc.status === 'done';

        // ไอคอน: ถ้าเสร็จเป็นติ๊กถูกเขียว, ถ้ายังเป็นนาฬิกาสีเทา
        let icon = isDone ?
            `<i class="fas fa-check-circle" style="color: #22c55e; font-size: 1.2rem;"></i>` :
            `<i class="far fa-clock" style="color: #94a3b8; font-size: 1.2rem;"></i>`;

        // ข้อความวันที่: ถ้าเสร็จแล้วโชว์ "อัพโหลด: ...", ถ้ายังโชว์สีเทา
        let dateText = isDone ?
            `<span style="color: #64748b; font-size: 0.85rem;">อัพโหลด: ${doc.date}</span>` :
            `<span style="color: #94a3b8; font-size: 0.85rem;">${doc.date}</span>`;

        html += `
        <div style="border: 1px solid #f1f5f9; border-radius: 8px; padding: 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: start;">
            <div>
                <div style="font-weight: 500; color: #1e293b; margin-bottom: 4px;">${doc.name}</div>
                ${dateText}
            </div>
            <div>${icon}</div>
        </div>
        `;
    });

    docBox.innerHTML = html;
}
// =========================================
// 1. ฟังก์ชัน Timeline (อันที่คุณส่งมา)
// =========================================
function renderModernTracking() {
    const trackBox = document.getElementById("tracking-list");
    if (!trackBox) return;

    const steps = [
        { icon: "fa-check", title: "ยื่นข้อมูลเบื้องต้น", desc: "ส่งเอกสารและข้อมูลร้านเรียบร้อยแล้ว", date: "15 พ.ย. 2024", status: "done" },
        { icon: "fa-check", title: "ตรวจสอบเอกสาร", desc: "เอกสารครบถ้วนและถูกต้อง", date: "17 พ.ย. 2024", status: "done" },
        { icon: "fa-check", title: "นัดหมายตรวจพื้นที่", desc: "กำหนดวันตรวจสอบ 25 ธันวาคม 2024", date: "20 พ.ย. 2024", status: "done" },
        { icon: "fa-clock", title: "ตรวจสอบพื้นที่จริง", desc: "กำลังรอการตรวจสอบจากผู้เชี่ยวชาญ", date: "25 ธ.ค. 2024", status: "active" }
    ];

    let html = "";
    steps.forEach((step) => {
        let statusClass = step.status;
        let iconHtml = step.status === 'done' ? '<i class="fas fa-check"></i>' : '<i class="far fa-clock"></i>';
        let iconStyle = step.status === 'active' ? 'background:#eff6ff; color:#3b82f6; border-color:#3b82f6;' : '';

        html += `
        <div class="timeline-item ${statusClass}">
            <div class="timeline-line"></div>
            <div class="timeline-icon" style="${iconStyle}">${iconHtml}</div>
            <div class="timeline-content" style="width:100%;">
                <div style="display:flex; justify-content:space-between;">
                    <h4>${step.title}</h4>
                    <span style="font-size:0.8rem; color:#94a3b8;">${step.date}</span>
                </div>
                <p>${step.desc}</p>
            </div>
        </div>`;
    });

    trackBox.innerHTML = html;
}

// =========================================
// 2. ฟังก์ชัน เอกสารที่ส่ง (✅ เพิ่มอันนี้ต่อท้ายครับ)
// =========================================
function renderDocuments() {
    const docBox = document.getElementById("document-list");
    if (!docBox) return;

    const docs = [
        { name: "ใบอนุญาตประกอบกิจการ", date: "15 พ.ย. 2024", status: "done" },
        { name: "แผนผังร้าน", date: "15 พ.ย. 2024", status: "done" },
        { name: "รายชื่อพนักงาน", date: "16 พ.ย. 2024", status: "done" },
        { name: "ระเบียบการทำความสะอาด", date: "รออัพโหลด", status: "pending" }
    ];

    let html = "";
    docs.forEach(doc => {
        let isDone = doc.status === 'done';
        let icon = isDone ?
            `<i class="fas fa-check-circle" style="color: #22c55e; font-size: 1.2rem;"></i>` :
            `<i class="far fa-clock" style="color: #94a3b8; font-size: 1.2rem;"></i>`;

        let dateText = isDone ?
            `<span style="color: #64748b; font-size: 0.85rem;">อัพโหลด: ${doc.date}</span>` :
            `<span style="color: #94a3b8; font-size: 0.85rem;">${doc.date}</span>`;

        html += `
        <div style="border: 1px solid #f1f5f9; border-radius: 8px; padding: 16px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: start;">
            <div>
                <div style="font-weight: 500; color: #1e293b; margin-bottom: 4px;">${doc.name}</div>
                ${dateText}
            </div>
            <div>${icon}</div>
        </div>`;
    });

    docBox.innerHTML = html;
}


function renderStaffManagement() {
    const container = document.getElementById('staff-list-container');
    if (!container) return;

    // 1. จัดกลุ่มข้อมูล (Group shops by staff name)
    const staffGroups = {};

    db.orders.forEach(order => {
        const staffName = order.staff || "ยังไม่ได้มอบหมาย";
        if (!staffGroups[staffName]) {
            staffGroups[staffName] = [];
        }
        staffGroups[staffName].push({
            shop: order.customer,
            pkg: order.pkg,
            status: order.status
        });
    });

    // 2. สร้าง HTML เพื่อแสดงผล
    let html = `<div class="stats-grid">`;

    for (const staff in staffGroups) {
        const shops = staffGroups[staff];
        html += `
            <div class="card staff-card">
                <div style="display:flex; align-items:center; gap:15px; border-bottom:1px solid #eee; padding-bottom:10px; margin-bottom:10px;">
                    <div class="avatar" style="width:50px; height:50px; background:var(--primary-teal); color:white; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:1.2rem;">
                        ${staff.charAt(0)}
                    </div>
                    <div>
                        <h4 style="margin:0; color:#333;">${staff}</h4>
                        <span style="font-size: 12px; color: #666;">รับผิดชอบทั้งหมด <strong>${shops.length}</strong> ร้าน</span>
                    </div>
                </div>
                
                <ul style="list-style:none; padding:0;">
                    ${shops.map(item => `
                        <li style="display:flex; justify-content:space-between; font-size:13px; margin-bottom:8px; padding:5px; background:#f9f9f9; border-radius:5px;">
                            <span><i class="fas fa-store" style="color:var(--primary-teal); margin-right:5px;"></i> ${item.shop}</span>
                            <span class="badge ${item.status.toLowerCase()}">${item.status}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
        `;
    }

    html += `</div>`;
    container.innerHTML = html;
}
// ฟังก์ชันสำหรับแสดงรายการคำสั่งซื้อในหน้า Admin
function renderOrders() {
    const tableBody = document.getElementById("admin-table-body");
    if (!tableBody) return;

    tableBody.innerHTML = ""; // ล้างข้อมูลเก่าก่อน

    db.orders.forEach((order) => {
        const row = document.createElement("tr");
        
        // กำหนดสีของ Badge ตามสถานะ
        const statusClass = order.status === 'Done' ? 'status-done' : 'status-pending';
        const statusText = order.status === 'Done' ? 'สำเร็จแล้ว' : 'รอตรวจสอบ';

        row.innerHTML = `
            <td>#${order.id}</td>
            <td><strong>${order.customer}</strong></td>
            <td>${order.pkg}</td>
            <td>฿${order.price.toLocaleString()}</td>
            <td><span class="status-badge ${statusClass}">${statusText}</span></td>
            <td>${order.staff}</td>
            <td>
                <button class="btn-action edit" onclick="updateOrderStatus(${order.id})">
                    <i class="fas fa-sync-alt"></i> เปลี่ยนสถานะ
                </button>
                <button class="btn-action delete" onclick="deleteOrder(${order.id})">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
}

// --- ฟังก์ชันเสริมเพื่อให้ "กดได้" ---

// ฟังก์ชันสลับสถานะ (Pending <-> Done)
window.updateStatus = function(id) {
    const order = db.orders.find(o => o.id === id);
    if (order) {
        order.status = (order.status === 'Pending') ? 'Done' : 'Pending';
        renderAdminQueues(); // วาดตารางใหม่ทันทีเพื่อเห็นการเปลี่ยนแปลง
    }
};

// ฟังก์ชันลบรายการ
window.deleteOrder = function(id) {
    if (confirm(`คุณต้องการลบรายการ #${id} ใช่หรือไม่?`)) {
        db.orders = db.orders.filter(o => o.id !== id);
        renderAdminQueues(); // วาดตารางใหม่
    }
};
// --- ส่วนแสดงโครงสร้าง Dashboard หลัก ---
function renderAdminDashboard() {
    const dash = document.getElementById("system-dashboard");
    if (!dash) return;

    // เปลี่ยน Body Class เพื่อให้ CSS ทำงานถูกต้อง
    document.body.classList.add('system-mode');
    dash.classList.remove('hidden');

    dash.innerHTML = `
        <div class="admin-layout">
            <aside class="sidebar">
                <div class="sidebar-header">
                    <i class="fas fa-shield-alt"></i> HygieGo Admin
                </div>
                <nav class="sidebar-nav">
    <a href="javascript:void(0)" class="nav-item active" onclick="window.switchAdminTab(this, 'Dashboard')">
        <i class="fas fa-th-large"></i> Dashboard
    </a>
    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'admin-queues')">
        <i class="fas fa-tasks"></i> คิว/ตามงาน
    </a>
    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'admin-tasks')">
        <i class="fas fa-code"></i> งาน Backend
    </a>
    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Customers')">
        <i class="fas fa-users"></i> Customers
    </a>
    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Staff')">
        <i class="fas fa-user-tie"></i> Staff
    </a>
</nav>
                <div class="sidebar-footer" onclick="db.logout()" style="cursor:pointer;">
                    <i class="fas fa-sign-out-alt"></i> ออกจากระบบ
                </div>
            </aside>
            <main class="main-content">
                <header class="admin-header">
                    <h2 id="admin-title">Dashboard Overview</h2>
                    <div class="admin-profile">
                        <span>แอดมินกาย</span>
                        <div class="avatar">A</div>
                    </div>
                </header>
                
                <div id="admin-main-view">
                    <section class="admin-stats">
                        <div class="stat-card"><h3>12</h3><p>รายการวันนี้</p></div>
                        <div class="stat-card"><h3>฿159,000</h3><p>รายได้รวม</p></div>
                        <div class="stat-card"><h3>45</h3><p>ลูกค้าทั้งหมด</p></div>
                    </section>

                    <div class="table-container">
                        <table class="admin-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Customer</th>
                                    <th>Package</th>
                                    <th>Status</th>
                                    <th>Staff</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="admin-table-body">
                                </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    `;

    // เรียกวาดข้อมูลตารางทันที
    window.renderAdminQueues();
}
window.switchAdminTab = function(el, tabName) {
    // 1. จัดการ UI ของ Sidebar: ลบ active ของเก่า และเพิ่มให้ตัวที่เพิ่งกด
    document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
    if(el) el.classList.add('active');

    // 2. เปลี่ยนหัวข้อที่ Header
    const title = document.getElementById('admin-title');
    if(title) title.innerText = tabName + " Management";

    // 3. เข้าถึงพื้นที่แสดงผลหลัก
    const mainView = document.getElementById('admin-main-view');
    if(!mainView) return;

    // 4. สลับเนื้อหาตามชื่อ Tab ที่ส่งมา
    if (tabName === 'admin-queues' || tabName === 'Dashboard') {
        // แสดงหน้าตารางคิวลูกค้า
        mainView.innerHTML = `
            <div class="table-container">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>Queue</th>
                            <th>Customer</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody id="admin-queue-table"></tbody>
                </table>
            </div>`;
        window.renderAdminQueues(); // เรียกวาดตารางคิว
    } 
    else if (tabName === 'admin-tasks') {
        // แสดงหน้า Backend Task Manager
        mainView.innerHTML = `
            <div style="display:flex; justify-content:space-between; margin-bottom:15px;">
                <h3>Backend Tasks</h3>
                <button class="btn-sm" onclick="openTaskModal()">+ เพิ่มงาน</button>
            </div>
            <div class="table-container">
                <table class="admin-table">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>งาน</th>
                            <th>สถานะ</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody id="admin-task-table"></tbody>
                </table>
            </div>`;
        window.renderAdminTasks(); // เรียกวาดตารางงาน Backend
    } else {
        // หน้าอื่นๆ (Customers, Staff)
        mainView.innerHTML = `<div style="padding:20px; text-align:center;">กำลังพัฒนาหน้า ${tabName}...</div>`;
    }
};

// 2. ฟังก์ชันกดเปลี่ยนสถานะในตาราง
window.handleStatus = function(id) {
    const order = db.orders.find(o => o.id === id);
    if(order) {
        order.status = (order.status === 'Pending') ? 'Done' : 'Pending';
        alert("อัปเดตสถานะออเดอร์ #" + id + " แล้ว");
        window.renderAdminQueues(); // วาดตารางใหม่เพื่อแสดงสีใหม่
    }
};

// 3. ฟังก์ชันลบรายการ
window.handleDelete = function(id) {
    if(confirm("คุณต้องการลบรายการนี้ใช่หรือไม่?")) {
        db.orders = db.orders.filter(o => o.id !== id);
        window.renderAdminQueues(); // วาดตารางใหม่
    }
};
// --- ฟังก์ชันหลักสร้างหน้า Dashboard ---
function renderAdminDashboard() {
    const dash = document.getElementById("system-dashboard");
    if (!dash) return;

    dash.classList.remove("hidden");
    document.body.classList.add('system-mode');

    dash.innerHTML = `
        <div class="admin-layout">
            <aside class="sidebar">
                <div class="sidebar-header"><i class="fas fa-shield-alt"></i> HygieGo Admin</div>
                <nav class="sidebar-nav">
                    <a href="javascript:void(0)" class="nav-item active" onclick="window.switchAdminTab(this, 'Dashboard')"><i class="fas fa-th-large"></i> Dashboard</a>
                    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Customers')"><i class="fas fa-users"></i> Customers</a>
                    <a href="javascript:void(0)" class="nav-item" onclick="window.switchAdminTab(this, 'Staff')"><i class="fas fa-user-tie"></i> Staff</a>
                </nav>
                <div class="sidebar-footer" onclick="location.reload()" style="cursor:pointer;"><i class="fas fa-sign-out-alt"></i> ออกจากระบบ</div>
            </aside>
            <main class="main-content">
                <header class="admin-header">
                    <h2 id="admin-title">Dashboard Overview</h2>
                    <div class="admin-profile"><span>แอดมินกาย</span><div class="avatar">A</div></div>
                </header>
                <div id="admin-main-view">
                    <section class="admin-stats">
                        <div class="stat-card"><h3>${db.orders.length}</h3><p>รายการทั้งหมด</p></div>
                        <div class="stat-card"><h3>฿${db.orders.reduce((sum, o) => sum + o.price, 0).toLocaleString()}</h3><p>ยอดรวม</p></div>
                    </section>
                    <div class="table-container">
                        <table class="admin-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Customer</th>
                                    <th>Package</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="admin-table-body">
                                </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    `;
    // ต้องเรียกวาดตารางหลังจากสร้างโครงเสร็จแล้ว
    window.renderAdminQueues();
}

// --- ส่วนจัดการ Backend Task Manager ---

// ฟังก์ชันเปิด Modal
window.openTaskModal = function() {
    console.log("กำลังเปิด Modal..."); // เช็คใน Console (F12) ว่าข้อความนี้ขึ้นไหม
    
    // ล้างค่าเก่า
    const fields = ['task-id', 'task-title', 'task-desc', 'task-due'];
    fields.forEach(id => {
        const el = document.getElementById(id);
        if(el) el.value = '';
    });

    // แสดง Modal
    const modal = document.getElementById('task-id').closest('.modal-overlay'); 
    // หรือระบุตรงๆ
    const taskModal = document.getElementById('task-modal');
    if (taskModal) {
        taskModal.classList.remove('hidden');
    } else {
        alert("ไม่พบ ID: task-modal ในหน้าจอครับ!");
    }
};

// ฟังก์ชันปิด Modal (ต้องมีด้วย)
window.closeModal = function(id) {
    const modal = document.getElementById(id);
    if (modal) modal.classList.add('hidden');
};

// ฟังก์ชันบันทึกงาน
// 1. ฟังก์ชันบันทึกงาน (รองรับทั้งเพิ่มใหม่และแก้ไข)
window.saveTask = function() {
    const idRaw = document.getElementById('task-id').value; // ดึง ID มาเช็คว่างานเก่าหรือใหม่
    const title = document.getElementById('task-title').value.trim();
    const customer = document.getElementById('task-customer').value.trim();

    if (!title || !customer) {
        alert("กรุณากรอกชื่อลูกค้าและชื่องานด้วยครับ");
        return;
    }

    if (idRaw) {
        // === กรณี: แก้ไขงานเดิม ===
        const id = Number(idRaw);
        const taskIndex = db.tasks.findIndex(t => t.id === id);
        if (taskIndex !== -1) {
            db.tasks[taskIndex].title = title;
            db.tasks[taskIndex].customer = customer;
            db.tasks[taskIndex].desc = document.getElementById('task-desc').value;
            db.tasks[taskIndex].status = document.getElementById('task-status').value;
            db.tasks[taskIndex].priority = document.getElementById('task-priority').value;
            db.tasks[taskIndex].due = document.getElementById('task-due').value || '-';
        }
    } else {
        // === กรณี: เพิ่มงานใหม่ ===
        const newTask = {
            id: Date.now(), // ใช้ timestamp เป็น ID
            customer: customer,
            title: title,
            desc: document.getElementById('task-desc').value,
            status: document.getElementById('task-status').value,
            priority: document.getElementById('task-priority').value,
            due: document.getElementById('task-due').value || '-',
            createdAt: new Date().toISOString()
        };
        if (!db.tasks) db.tasks = [];
        db.tasks.push(newTask);
    }

    // บันทึกลง Storage (สำคัญมาก!)
    db.saveTasksToStorage(); 
    
    alert("บันทึกข้อมูลเรียบร้อย!");
    
    // อัปเดตหน้าจอ
    window.renderAdminTasks(); 
    if (typeof renderUserTracking === "function") renderUserTracking();
    
    closeModal('task-modal'); 
};

// 2. ฟังก์ชันลบงาน
window.deleteTask = function(id) {
    if(confirm("คุณแน่ใจนะว่าจะลบงานนี้?")) {
        // กรองเอาตัวที่ ID ไม่ตรงเก็บไว้
        db.tasks = db.tasks.filter(t => t.id !== id);
        
        // บันทึกหลังลบ (ถ้าไม่ทำ ลบเสร็จ Refresh ก็กลับมาใหม่)
        db.saveTasksToStorage(); 
        
        window.renderAdminTasks();
        if (typeof renderUserTracking === "function") renderUserTracking();
    }
};

// 3. ฟังก์ชันวาดตาราง (ใช้ตัวที่คุณส่งมา แต่แก้เรื่องชื่อลูกค้าเล็กน้อย)
window.renderAdminTasks = function(tasksData = null) {
    setTimeout(() => {
        const tbody = document.getElementById('admin-task-table');
        if (!tbody) return;

        // แก้ตรงนี้: ถ้ามี tasksData ส่งมา (จากการค้นหา) ให้ใช้ตัวนั้น 
        // ถ้าไม่มี (โหลดปกติ) ให้ใช้ db.tasks ทั้งหมด
        const tasks = tasksData || db.tasks || []; 
        
        tbody.innerHTML = '';

        if (tasks.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:40px; color:#94a3b8;">📭 ยังไม่มีงานในระบบ</td></tr>';
            return;
        }

        tasks.forEach(task => {
            // สร้าง Badge สีตามสถานะ
            const statusMap = {
                'todo': { label: 'รอดำเนินการ', class: 'status-todo' },
                'doing': { label: 'กำลังทำ', class: 'status-doing' },
                'done': { label: 'เสร็จสิ้น', class: 'status-done' }
            };
            const status = statusMap[task.status] || { label: task.status, class: '' };

            tbody.innerHTML += `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 15px;">
                        <div style="font-weight: bold; color: #00C3AA;">👤 ${task.customer}</div>
                        <div style="font-size: 0.75rem; color: #94a3b8;">ID: #${task.id.toString().slice(-4)}</div>
                    </td>
                    <td style="padding: 15px;">
                        <div style="font-weight: 600;">${task.title}</div>
                        <div style="font-size: 0.85rem; color: #64748b;">${task.desc || '-'}</div>
                        <div style="font-size: 0.8rem; color: #f59e0b; margin-top: 5px;">
                            <i class="far fa-clock"></i> กำหนดส่ง: ${task.due || 'ไม่ระบุ'}
                        </div>
                    </td>
                    <td style="padding: 15px;">
                        <span class="status-badge ${status.class}">${status.label}</span>
                    </td>
                    <td style="padding: 15px;">
                        <div style="display: flex; gap: 8px;">
                            <button onclick="openTaskModal(${task.id})" style="padding: 6px 10px; border-radius: 6px; border: 1px solid #e2e8f0; background: white; cursor: pointer; color: #64748b;">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button onclick="window.deleteTask(${task.id})" style="padding: 6px 10px; border-radius: 6px; border: none; background: #fff1f2; cursor: pointer; color: #ef4444;">
                                <i class="fas fa-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        });
    }, 50);
};

/* =========================================
   3. ฟังก์ชันสร้างหน้าจอ User Dashboard
   ========================================= */
function renderUserDashboard() {
    const mainContent = document.getElementById("main-content");
    
    // 1. เช็คว่ามีที่ให้วางเนื้อหาไหม
    if (!mainContent) {
        console.error("Error: ไม่พบ <div id='main-content'> ในหน้า html");
        return;
    }

    const user = db.currentUser;
    // 2. เช็คว่าล็อกอินจริงไหม
    if (!user) return; 

    // 3. ดึงข้อมูลออเดอร์ของคนนี้ (ป้องกัน error ด้วย || [])
    const myOrders = (db.orders || []).filter(o => o.customer === user.username);
    const pendingCount = myOrders.filter(o => o.status === 'pending').length;
    const completedCount = myOrders.filter(o => o.status === 'completed').length;

    // 4. สร้าง HTML ใส่เข้าไป
    mainContent.innerHTML = `
        <div style="max-width: 1000px; margin: 0 auto;">
            <div style="margin-bottom: 30px;">
                <h1 style="font-size: 28px; color: #333; margin-bottom: 5px;">
                    สวัสดี, คุณ ${user.name || user.username} 👋
                </h1>
                <p style="color: #666;">ยินดีต้อนรับสู่ระบบจัดการร้านค้า HygieGo</p>
            </div>

            <div class="user-stats-grid">
                <div class="stat-card">
                    <div class="stat-icon orange"><i class="fas fa-clock"></i></div>
                    <div class="stat-info">
                        <h4>รอดำเนินการ</h4>
                        <p>${pendingCount}</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon green"><i class="fas fa-check-circle"></i></div>
                    <div class="stat-info">
                        <h4>เสร็จสิ้นแล้ว</h4>
                        <p>${completedCount}</p>
                    </div>
                </div>
                <div class="stat-card">
                    <div class="stat-icon blue"><i class="fas fa-box-open"></i></div>
                    <div class="stat-info">
                        <h4>แพ็คเกจ</h4>
                        <p style="font-size: 18px;">${user.packageName || 'Basic'}</p>
                    </div>
                </div>
            </div>

            <div class="grid-2" style="display:grid; grid-template-columns: 2fr 1fr; gap:30px;">
                
                <div class="dashboard-section">
                    <div class="section-header">
                        <h3>รายการล่าสุด</h3>
                    </div>
                    <div class="activity-list">
                        ${myOrders.length === 0 ? 
                            `<p style="padding:20px; text-align:center; color:#999;">ยังไม่มีรายการ</p>` : 
                            myOrders.slice(0, 5).map(order => `
                            <div class="activity-item">
                                <div class="activity-info">
                                    <div class="activity-icon"><i class="fas fa-file-invoice"></i></div>
                                    <div>
                                        <div style="font-weight:600;">${order.item}</div>
                                        <div style="font-size:12px; color:#999;">${new Date(order.date).toLocaleDateString('th-TH')}</div>
                                    </div>
                                </div>
                                <span class="status-badge ${order.status}">${getStatusLabel(order.status)}</span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <div class="dashboard-section">
                    <div class="section-header">
                        <h3>เมนูลัด</h3>
                    </div>
                    <div style="display:grid; gap:15px;">
                        <button onclick="location.href='pricing.html'" class="btn-modern" style="width:100%; text-align:left; background:#fff; border:1px solid #eee; padding: 15px;">
                            <i class="fas fa-plus-circle" style="color:#00C3AA; margin-right:10px;"></i> ซื้อแพ็คเกจเพิ่ม
                        </button>
                        <button onclick="alert('Contact Support')" class="btn-modern" style="width:100%; text-align:left; background:#fff; border:1px solid #eee; padding: 15px;">
                            <i class="fas fa-headset" style="color:#1a73e8; margin-right:10px;"></i> ติดต่อเจ้าหน้าที่
                        </button>
                    </div>
                </div>

            </div>
        </div>
    `;
}

// ฟังก์ชันช่วยแปลงภาษา (ต้องมีอันนี้ด้วย ไม่งั้นจะ Error)
function getStatusLabel(status) {
    if(status === 'pending') return 'รอตรวจสอบ';
    if(status === 'completed') return 'เสร็จสิ้น';
    return status;
}
/* =========================================
   4. ฟังก์ชันระบบ Login / Register / Modal (สำคัญมาก!)
   ========================================= */

/*// 1. เปิด/ปิด กล่อง Login
window.openModal = function(id) {
    const modal = document.getElementById(id);
    if(modal) modal.classList.remove("hidden");
}

window.closeModal = function(id) {
    const modal = document.getElementById(id);
    if(modal) modal.classList.add("hidden");
}

// 2. ฟังก์ชันเมื่อกดปุ่ม "เข้าสู่ระบบ" (Submit Form)
window.handleAuthSubmit = function(event) {
    event.preventDefault(); // ห้ามรีเฟรชหน้า
    
    // ดึงค่าจากช่องกรอก
    const usernameInput = document.getElementById("auth-user");
    const passwordInput = document.getElementById("auth-pass");
    const nameInput = document.getElementById("auth-name"); // เฉพาะตอนสมัคร

    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();
    
    // เช็คว่ากำลัง "สมัครใหม่" หรือ "ล็อกอิน" (ดูจากว่าช่องใส่ชื่อโชว์อยู่ไหม)
    const isRegister = !document.getElementById("group-name").classList.contains("hidden");

    if (isRegister) {
        // --- สมัครสมาชิก ---
        const name = nameInput.value.trim();
        if (!username || !password || !name) {
            alert("กรุณากรอกข้อมูลให้ครบครับ");
            return;
        }
        // สร้าง User ใหม่
        const newUser = {
            username: username,
            password: password,
            name: name,
            role: "user",
            packageName: "Basic",
            registeredAt: new Date().toISOString()
        };
        db.users.push(newUser);
        db.saveUsers();
        alert("สมัครสมาชิกสำเร็จ! กรุณาล็อกอินอีกครั้ง");
        location.reload(); 

    } else {
        // --- ล็อกอิน ---
        const foundUser = db.users.find(u => u.username === username && u.password === password);
        
        if (foundUser) {
            // เจอยูสเซอร์! บันทึก session
            db.currentUser = foundUser;
            db.saveSession();
            
            alert(`ยินดีต้อนรับคุณ ${foundUser.name} เข้าสู่ระบบ!`);
            
            // พาไปหน้า Dashboard
            window.location.href = "dashboard.html"; 
        } else {
            alert("ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
        }
    }
};*/

// 3. ฟังก์ชันสลับปุ่ม สมัครสมาชิก <-> เข้าสู่ระบบ
window.toggleAuthMode = function() {
    const groupName = document.getElementById("group-name");
    const title = document.querySelector("#auth-modal h2");
    const btn = document.getElementById("auth-btn-submit");
    const toggleLink = document.getElementById("auth-toggle-link");

    if (groupName.classList.contains("hidden")) {
        // สลับไปโหมด Register
        groupName.classList.remove("hidden");
        title.innerText = "สมัครสมาชิกใหม่";
        btn.innerText = "ยืนยันการสมัคร";
        toggleLink.innerHTML = "มีบัญชีอยู่แล้ว? <b>เข้าสู่ระบบ</b>";
    } else {
        // สลับกลับมา Login
        groupName.classList.add("hidden");
        title.innerText = "เข้าสู่ระบบ";
        btn.innerText = "เข้าสู่ระบบ";
        toggleLink.innerHTML = "ยังไม่มีบัญชี? <b>สมัครสมาชิก</b>";
    }
}

// 4. สั่งเริ่มระบบทันที! (บรรทัดนี้สำคัญที่สุด ต้องอยู่ล่างสุด)
db.init();
function renderDashboardPage() {
    const user = db.currentUser;
    if (!user) {
        window.location.href = "index.html"; // ถ้าไม่ได้ล็อกอิน ให้เด้งออก
        return;
    }

    // 1. ใส่ชื่อใน Sidebar
    const uNameSide = document.getElementById("u-name");
    const uAvatar = document.getElementById("u-avatar");
    if(uNameSide) uNameSide.innerText = user.name;
    if(uAvatar) uAvatar.innerText = user.name.charAt(0).toUpperCase();

    // 2. ใส่ชื่อในหน้าเนื้อหาตรงกลาง
    const uNameDisplay = document.getElementById("user-name-display");
    const pkgDisplay = document.getElementById("active-package");
    const queueDisplay = document.getElementById("user-queue");

    if(uNameDisplay) uNameDisplay.innerText = user.name;
    if(pkgDisplay) pkgDisplay.innerText = user.packageName || "Smart Standard";
    if(queueDisplay) queueDisplay.innerText = user.queue || "Q-101";

    // 3. ปลดล็อกการซ่อน (เอา class hidden ออก)
    const customerSection = document.getElementById("view-customer");
    if(customerSection) {
        customerSection.classList.remove("hidden");
    }
    window.renderAdminTasks();
}
// ฟังก์ชันสำหรับดึงงานที่ Admin สั่ง มาโชว์ที่หน้าจอของ User คนนั้นๆ
function renderUserTracking() {
    const container = document.getElementById("tracking-list"); 
    if (!container || !db.currentUser) return;

    // กรองเฉพาะงานที่ชื่อ customer ตรงกับชื่อคนที่ Login อยู่
    const myTasks = db.tasks.filter(t => t.customer === db.currentUser.name);

    if (myTasks.length === 0) {
        container.innerHTML = `<p style="text-align:center; color:#999; padding:20px;">ยังไม่มีการอัปเดตสถานะงานในขณะนี้</p>`;
        return;
    }

    // วาดรายการงานออกมาเป็น HTML
    container.innerHTML = myTasks.map(t => `
        <div class="tracking-item" style="display:flex; justify-content:space-between; align-items:center; padding:15px; border-bottom:1px solid #eee;">
            <div>
                <div style="font-weight:600; color:#333;">${t.title}</div>
                <small style="color:#666;">กำหนดเสร็จ: ${t.due || 'รอกำหนดวัน'}</small>
            </div>
            <div style="text-align:right;">
                <span class="status-badge ${t.status}" style="font-size:12px; padding:4px 10px; border-radius:15px; background:${t.status === 'done' ? '#e8f5e9' : '#fff8e1'}; color:${t.status === 'done' ? '#2e7d32' : '#f57f17'};">
                    ${t.status === 'done' ? '✅ สำเร็จ' : (t.status === 'doing' ? '🏗️ กำลังทำ' : '⏳ รอดำเนินการ')}
                </span>
            </div>
        </div>
    `).join('');
}

function loadUserTasks() {
    // 1. ดึงข้อมูล
    const currentUser = "User"; // ชื่อต้องตรงกับที่กรอกในช่อง "ลูกค้า" ตอนเพิ่มงาน
    const allTasks = JSON.parse(localStorage.getItem('tasks')) || [];
    
    // กรองเฉพาะงานที่เป็นของ User คนนี้
    const myTasks = allTasks.filter(t => t.customer === currentUser); 

    // 2. ไปหา div เป้าหมายใน HTML
    const container = document.getElementById('extra-task-area');
    
    // ⭐ เพิ่มบรรทัดนี้เพื่อป้องกัน Error ⭐
    if (!container) {
        console.warn("ยังไม่พบพื้นที่แสดงงาน (extra-task-area)");
        return; 
    }
    // ป้องกัน Error ถ้าหา ID ไม่เจอ
    if (!container) return; 

    // เคลียร์ค่าเก่า
    container.innerHTML = '';

    if (myTasks.length === 0) return;

    // 3. สร้าง HTML งานใหม่
    let html = '';
    myTasks.forEach(task => {
        let statusClass = '';
        let icon = '';
        
        // ⭐ แก้ไขสถานะตรงนี้ให้ตรงกับหน้า Admin ⭐
        if (task.status === 'todo') { 
            statusClass = ''; 
            icon = '<i class="fas fa-circle"></i>';
        } else if (task.status === 'doing') {
            statusClass = 'current'; 
            icon = '<i class="fas fa-clock"></i>';
        } else if (task.status === 'done') {
            statusClass = 'active'; 
            icon = '<i class="fas fa-check"></i>';
        }

        html += `
            <div class="timeline-item ${statusClass}">
                <div class="timeline-marker">${icon}</div>
                <div class="timeline-content">
                    <h4>${task.title}</h4> 
                    <p>${task.detail || '-'}</p>
                    <small style="color: #64748b;">
                       ${task.date ? 'กำหนดส่ง: ' + task.date : 'งานเพิ่มเติม'}
                    </small>
                </div>
            </div>
        `;
    });

    // 4. แปะงานใหม่ลงหน้าเว็บ
    container.innerHTML = html;
}

// อย่าลืมสั่งให้ทำงานเมื่อโหลดหน้าเสร็จด้วยนะครับ (วางไว้ล่างสุดของไฟล์)
document.addEventListener('DOMContentLoaded', loadUserTasks);
    // ฟังก์ชันจัดการการแสดงผล (เรียกใช้ตอน Login สำเร็จ)
function showDashboard(userRole) {
    // 1. ปิดทั้งสองหน้าก่อน เพื่อความชัวร์
    document.getElementById('view-admin').style.display = 'none';
    document.getElementById('view-customer').style.display = 'none';

    // 2. เช็คว่าเป็นใคร แล้วเปิดหน้านั้น
    if (userRole === 'admin') {
        // เปิดหน้า Admin
        document.getElementById('view-admin').style.display = 'block';
        // โหลดข้อมูลตาราง
        renderAdminTable(); 
    } else {
        // เปิดหน้า User
        document.getElementById('view-customer').style.display = 'block';
        // โหลด Timeline
        loadUserTasks();
    }
}
// แก้ไขฟังก์ชันสลับหน้าให้เป็นมาตรฐานเดียว
function showView(viewId) {
    console.log("กำลังไปที่หน้า: " + viewId);

    // 1. ซ่อนทุกหน้า (เคลียร์ทั้ง Class และ Style)
    const sections = document.querySelectorAll('.view-section');
    sections.forEach(section => {
        section.classList.add('hidden'); // ซ่อนด้วย Class
        section.style.display = 'none';   // ซ่อนด้วย Style (กันพลาด)
    });

    // 2. แสดงเฉพาะหน้าที่เลือก
    const target = document.getElementById(viewId);
    if (target) {
        target.classList.remove('hidden');
        target.style.display = 'block'; // บังคับให้แสดงผล

        // 3. ถ้าเป็นหน้า User ให้โหลดงานมาโชว์ทันที
        if (viewId === 'view-customer') {
            loadUserTasks();
        }
    } else {
        console.error("ไม่พบหน้าไอดี: " + viewId);
    }
}

// แก้ไขฟังก์ชันตอน Login (ให้เรียกใช้ showView แทน)
function showDashboard(userRole) {
    if (userRole === 'admin') {
        showView('view-admin');
        if (typeof renderAdminTable === 'function') renderAdminTable();
    } else {
        showView('view-customer');
    }
}