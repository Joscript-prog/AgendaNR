// --- CONFIGURATION FIREBASE ---
// 1. Va sur https://console.firebase.google.com/
// 2. Crée un projet
// 3. Ajoute une "Web App"
// 4. Copie la config ici :
const firebaseConfig = {
  apiKey: "AIzaSyDit6mDfzmM_6LKulsRyXf4rrH9V8AyDs8",
  authDomain: "agendanr-16ba9.firebaseapp.com",
  projectId: "agendanr-16ba9",
  storageBucket: "agendanr-16ba9.firebasestorage.app",
  messagingSenderId: "395893513752",
  appId: "1:395893513752:web:197ac3f41b7e66ece2ad6d"
};

// Initialisation
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// --- DONNÉES STATIQUES (EMPLOIS DU TEMPS) ---
const schedules = {
    "Ny Aiko": [
        { time: "06:00", task: "Réveil & Petit Déjeuner", type: "task" },
        { time: "07:00", task: "Préparation", type: "task" },
        { time: "07:30", task: "Début des cours", type: "school" },
        { time: "09:30", task: "Récréation (15min)", type: "school" },
        { time: "09:45", task: "Reprise des cours", type: "school" },
        { time: "12:00", task: "Déjeuner", type: "task" },
        { time: "13:30", task: "Cours Après-midi", type: "school" },
        { time: "15:30", task: "Récréation (15min)", type: "school" },
        { time: "15:45", task: "Derniers cours", type: "school" },
        { time: "17:00", task: "Fin de l'école - Goûter", type: "task" },
        { time: "18:00", task: "Devoirs & Douche", type: "task" },
        { time: "19:30", task: "Dîner", type: "task" },
        { time: "20:00", task: "Au lit !", type: "task" }
    ],
    "Rohy": [
        { time: "06:00", task: "Réveil & Petit Déjeuner", type: "task" },
        { time: "08:00", task: "Préparation", type: "task" },
        { time: "08:45", task: "Début des cours", type: "school" },
        { time: "10:15", task: "Récréation (15min)", type: "school" },
        { time: "10:30", task: "Reprise des cours", type: "school" },
        { time: "11:45", task: "Déjeuner", type: "task" },
        { time: "13:45", task: "Cours Après-midi", type: "school" },
        { time: "15:15", task: "Récréation (15min)", type: "school" },
        { time: "15:30", task: "Derniers cours", type: "school" },
        { time: "16:40", task: "Fin de l'école - Goûter", type: "task" },
        { time: "17:30", task: "Devoirs & Douche", type: "task" },
        { time: "19:30", task: "Dîner", type: "task" },
        { time: "20:00", task: "Au lit !", type: "task" }
    ]
};

const schoolSupplies = ["Cahier de liaison", "Trousse complète", "Gourde d'eau", "Goûter", "Livres du jour"];

let currentUser = null;
let todayStr = new Date().toISOString().split('T')[0]; // Format YYYY-MM-DD

// --- FONCTIONS NAVIGATION ---

function selectProfile(name) {
    currentUser = name;
    document.getElementById('login-screen').classList.remove('active');
    document.getElementById('dashboard-screen').classList.add('active');
    document.getElementById('user-title').innerText = `Agenda de ${name}`;
    document.getElementById('date-today').innerText = new Date().toLocaleDateString('fr-FR');
    
    loadUserData();
}

function logout() {
    currentUser = null;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('login-screen').classList.add('active');
}

function showParentView() {
    const password = prompt("Mot de passe parents :");
    if(password === "admin") { // Change ce mot de passe simple
        document.getElementById('login-screen').classList.remove('active');
        document.getElementById('parent-screen').classList.add('active');
        loadParentStats();
    } else {
        alert("Mauvais mot de passe");
    }
}

// --- LOGIQUE MÉTIER ---

async function loadUserData() {
    // Récupérer les données de Firebase pour aujourd'hui
    const docRef = db.collection('daily_logs').doc(`${currentUser}_${todayStr}`);
    const doc = await docRef.get();
    
    let data = doc.exists ? doc.data() : { tasks: {}, bag: {}, score: 0 };
    
    // Si c'est un nouveau jour pour le sac, on reset visuellement (data est vide ou nouveau)
    renderTimeline(data.tasks);
    renderBagChecklist(data.bag);
    document.getElementById('current-score').innerText = await getUserTotalScore();
}

function renderTimeline(completedTasks) {
    const container = document.getElementById('timeline');
    container.innerHTML = "";
    
    const userSchedule = schedules[currentUser];

    userSchedule.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'timeline-item';
        
        // Est-ce une tâche scolaire ?
        const isSchool = item.type === 'school';
        const isChecked = completedTasks[index] ? 'checked' : '';
        const icon = isChecked ? '✔' : '';
        
        // Logique d'affichage
        let actionBtn = '';
        if(isSchool) {
            actionBtn = `<div class="check-btn disabled" title="Pas d'écran à l'école">🏫</div>`;
        } else {
            actionBtn = `<div class="check-btn ${isChecked}" onclick="toggleTask(${index})">${icon}</div>`;
        }

        div.innerHTML = `
            <div class="time">${item.time}</div>
            <div class="task-info">
                <div class="task-title">${item.task}</div>
                ${isSchool ? '<div class="task-desc">En classe</div>' : ''}
            </div>
            ${actionBtn}
        `;
        container.appendChild(div);
    });
}

function renderBagChecklist(bagState) {
    const container = document.getElementById('bag-checklist');
    container.innerHTML = "";

    schoolSupplies.forEach((item) => {
        const isChecked = bagState[item] ? 'checked' : '';
        const icon = isChecked ? '✔' : '';

        const div = document.createElement('div');
        div.className = 'checklist-item';
        div.innerHTML = `
            <span>${item}</span>
            <div class="check-btn ${isChecked}" onclick="toggleBagItem('${item}')">${icon}</div>
        `;
        container.appendChild(div);
    });
}

// --- INTERACTIONS & SAUVEGARDE ---

async function toggleTask(index) {
    const docRef = db.collection('daily_logs').doc(`${currentUser}_${todayStr}`);
    const doc = await docRef.get();
    let data = doc.exists ? doc.data() : { tasks: {}, bag: {}, score: 0 };

    // Si déjà fait, on ne fait rien (ou on pourrait annuler)
    if (data.tasks[index]) return;

    // Mise à jour
    data.tasks[index] = { time: new Date().toLocaleTimeString() };
    
    // Calcul score (+10 pts par tache)
    await updateUserScore(10);
    
    await docRef.set(data, { merge: true });
    loadUserData(); // Rafraichir l'affichage
}

async function toggleBagItem(item) {
    const docRef = db.collection('daily_logs').doc(`${currentUser}_${todayStr}`);
    const doc = await docRef.get();
    let data = doc.exists ? doc.data() : { tasks: {}, bag: {}, score: 0 };

    if(data.bag[item]) {
        delete data.bag[item]; // Décocher
    } else {
        data.bag[item] = true; // Cocher
    }

    await docRef.set(data, { merge: true });
    loadUserData();
}

async function addCustomTask() {
    const input = document.getElementById('new-task-input');
    const val = input.value;
    if(!val) return;

    // Ajouter temporairement à la liste locale (pour la session)
    // Pour une vraie persistance des tâches custom, il faudrait une structure de données plus complexe
    schedules[currentUser].push({ time: "--:--", task: val, type: "task" });
    schedules[currentUser].sort((a,b) => a.time.localeCompare(b.time)); // Tri
    input.value = "";
    loadUserData();
}

// --- GESTION DES SCORES ---

async function updateUserScore(points) {
    const userRef = db.collection('users').doc(currentUser);
    const doc = await userRef.get();
    let currentTotal = doc.exists ? doc.data().totalScore || 0 : 0;
    
    await userRef.set({ totalScore: currentTotal + points }, { merge: true });
}

async function getUserTotalScore() {
    const userRef = db.collection('users').doc(currentUser);
    const doc = await userRef.get();
    return doc.exists ? doc.data().totalScore || 0 : 0;
}

// --- ESPACE PARENT ---

async function loadParentStats() {
    const container = document.getElementById('stats-container');
    const logsList = document.getElementById('logs-list');
    
    // Récupérer les scores totaux
    const rohyScore = (await db.collection('users').doc('Rohy').get()).data()?.totalScore || 0;
    const nyScore = (await db.collection('users').doc('Ny Aiko').get()).data()?.totalScore || 0;

    container.innerHTML = `
        <p><strong>Ny Aiko :</strong> ${nyScore} points</p>
        <p><strong>Rohy :</strong> ${rohyScore} points</p>
    `;

    // Récupérer les logs récents (ce jour)
    logsList.innerHTML = "";
    const logsSnap = await db.collection('daily_logs').where(firebase.firestore.FieldPath.documentId(), '>=', `Ny Aiko_${todayStr}`).get();
    
    logsSnap.forEach(doc => {
        const d = doc.data();
        const id = doc.id; // Format "Prenom_YYYY-MM-DD"
        const name = id.split('_')[0];
        const taskCount = Object.keys(d.tasks).length;
        
        const li = document.createElement('li');
        li.innerText = `${name} a complété ${taskCount} tâches aujourd'hui.`;
        logsList.appendChild(li);
    });

}
