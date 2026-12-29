/* =========================================================
   BENAR / SALAH KAMERA IFP — LOGIC, AUDIO, KAMERA & AI
   ========================================================= */

const DEFAULT_QUESTIONS = [
  { text: "Indonesia adalah negara kepulauan terbesar di dunia.", answer: true, tag: "IPS" },
  { text: "Hewan paus bernapas menggunakan insang.", answer: false, tag: "IPA" },
  { text: "Hasil dari 12 × 8 adalah 96.", answer: true, tag: "Matematika" },
  { text: "Matahari terbit dari arah barat setiap pagi.", answer: false, tag: "IPA" },
  { text: "Kata 'buku' merupakan contoh kata benda.", answer: true, tag: "B. Indonesia" }
];

const LOCAL_BANK = {
  ips: [
    { text: "Kegiatan menghasilkan barang dan jasa disebut produksi.", answer: true, tag: "IPS" },
    { text: "Koperasi adalah badan usaha yang berasaskan kekeluargaan.", answer: true, tag: "IPS" },
    { text: "Barter adalah sistem tukar-menukar barang dengan uang kertas.", answer: false, tag: "IPS" },
    { text: "Bank Indonesia bertugas mencetak dan mengedarkan uang rupiah.", answer: true, tag: "IPS" },
    { text: "Inflasi berarti harga barang secara umum turun drastis.", answer: false, tag: "IPS" }
  ],
  ipa: [
    { text: "Tumbuhan melakukan fotosintesis untuk membuat makanan.", answer: true, tag: "IPA" },
    { text: "Air membeku pada suhu 100 derajat Celsius.", answer: false, tag: "IPA" },
    { text: "Kelelawar adalah satu-satunya mamalia yang dapat terbang.", answer: true, tag: "IPA" },
    { text: "Planet terdekat dari Matahari adalah Mars.", answer: false, tag: "IPA" },
    { text: "Bunyi dapat merambat melalui ruang hampa udara.", answer: false, tag: "IPA" }
  ],
  mtk: [
    { text: "Bilangan prima terkecil adalah 2.", answer: true, tag: "Matematika" },
    { text: "Jumlah sudut dalam segitiga selalu 180 derajat.", answer: true, tag: "Matematika" },
    { text: "1/2 lebih besar daripada 3/4.", answer: false, tag: "Matematika" },
    { text: "Luas persegi dengan sisi 5 cm adalah 25 cm².", answer: true, tag: "Matematika" },
    { text: "Angka 9 termasuk bilangan genap.", answer: false, tag: "Matematika" }
  ],
  umum: [
    { text: "Ibu kota Provinsi Jawa Timur adalah Surabaya.", answer: true, tag: "Umum" },
    { text: "Pelangi memiliki 7 warna utama.", answer: true, tag: "Umum" },
    { text: "Bendera Indonesia berwarna putih di atas dan merah di bawah.", answer: false, tag: "Umum" },
    { text: "Gajah adalah hewan darat terbesar di dunia.", answer: true, tag: "Umum" },
    { text: "Satu tahun kabisat memiliki 364 hari.", answer: false, tag: "Umum" }
  ]
};

const FUNNY_OK = [
  { emoji: "🥳", title: "Wihh, Pinter Banget!", sub: "Gerakanmu secepat kilat!" },
  { emoji: "💖", title: "MANTAP JIWA!", sub: "Otak encer nih, dapet bintang!" },
  { emoji: "🚀", title: "Auto Juara Kelas!", sub: "Tepat sasaran tanpa ragu!" },
  { emoji: "🎉", title: "BOOM! BENAR!", sub: "Kasih tepuk tangan meriah!" }
];

const FUNNY_NO = [
  { emoji: "🤭", title: "Yahh, Kepeleset!", sub: "Ayo coba lagi soal berikutnya!" },
  { emoji: "😜", title: "Waduh, Hampir!", sub: "Salah belok nih kayaknya!" },
  { emoji: "🦆", title: "Kwek kwek! Salah!", sub: "Tetap semangat ya, jangan nyerah!" },
  { emoji: "🙈", title: "Ups, Kurang Tepat!", sub: "Fokus lagi, pasti bisa!" }
];

let questions = [...DEFAULT_QUESTIONS];
let currentIdx = 0;
let score = 0;
let correctCount = 0;
let timerVal = 15;
let timerDuration = 15;
let timerInterval = null;
let isPlaying = false;
let isLocked = false;
let muted = false;

// Camera Motion State
let stream = null;
let motionLoopId = null;
let prevFrame = null;
let sensitivity = 55; // 10 - 100
let leftCharge = 0;
let rightCharge = 0;
let cooldownUntil = 0;

// DOM Elements
const app = document.getElementById("app");
const hudProgress = document.getElementById("hudProgress");
const hudScore = document.getElementById("hudScore");
const hudTimer = document.getElementById("hudTimer");
const subjectTag = document.getElementById("subjectTag");
const statementText = document.getElementById("statementText");
const webcam = document.getElementById("webcam");
const motionCanvas = document.getElementById("motionCanvas");
const motionCtx = motionCanvas.getContext("2d", { willReadFrequently: true });
const meterLeft = document.getElementById("meterLeft");
const meterRight = document.getElementById("meterRight");
const zoneWrong = document.getElementById("zoneWrong");
const zoneRight = document.getElementById("zoneRight");
const camDot = document.getElementById("camDot");
const camStatusText = document.getElementById("camStatusText");

const startOverlay = document.getElementById("startOverlay");
const resultModal = document.getElementById("resultModal");
const guruModal = document.getElementById("guruModal");
const sensPanel = document.getElementById("sensPanel");
const sensBackdrop = document.getElementById("sensBackdrop");
const sensSlider = document.getElementById("sensSlider");
const sensValueLabel = document.getElementById("sensValueLabel");
const sensBadge = document.getElementById("sensBadge");

const funnyToast = document.getElementById("funnyToast");
const toastEmoji = document.getElementById("toastEmoji");
const toastTitle = document.getElementById("toastTitle");
const toastSub = document.getElementById("toastSub");

// Audio Context (Web Audio API)
let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function playSound(type) {
  if (muted) return;
  try {
    ensureAudio();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "correct") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.09);
      osc.frequency.setValueAtTime(783.99, now + 0.18);
      osc.frequency.setValueAtTime(1046.5, now + 0.27);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.linearRampToValueAtTime(170, now + 0.2);
      osc.frequency.linearRampToValueAtTime(120, now + 0.42);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    } else {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } catch (e) {}
}

// Confetti
const confettiCanvas = document.getElementById("confettiCanvas");
const cCtx = confettiCanvas.getContext("2d");
let particles = [];
function resizeConfetti() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeConfetti);
resizeConfetti();

function launchConfetti() {
  const colors = ["#ec4899", "#f472b6", "#fde047", "#34d399", "#a78bfa", "#ffffff"];
  for (let i = 0; i < 65; i++) {
    particles.push({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.8) * 14,
      size: Math.random() * 8 + 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1
    });
  }
  if (particles.length <= 65) animateConfetti();
}

function animateConfetti() {
  cCtx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
  particles = particles.filter(p => p.life > 0.02);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.35;
    p.life -= 0.018;
    cCtx.globalAlpha = p.life;
    cCtx.fillStyle = p.color;
    cCtx.fillRect(p.x, p.y, p.size, p.size);
  });
  cCtx.globalAlpha = 1;
  if (particles.length > 0) requestAnimationFrame(animateConfetti);
}

// Fullscreen Hybrid
const btnFullscreen = document.getElementById("btnFullscreen");
const fsIcon = document.getElementById("fsIcon");
const fsText = document.getElementById("fsText");
let pseudoFs = false;

function updateFsUI(isFull) {
  document.documentElement.classList.toggle("is-fullscreen", isFull);
  document.body.classList.toggle("is-fullscreen", isFull);
  app.classList.toggle("is-fullscreen", isFull);
  fsIcon.textContent = isFull ? "✕" : "⛶";
  fsText.textContent = isFull ? "Keluar Full" : "Full";
}

async function toggleFullscreen() {
  const nativeFs = document.fullscreenElement || document.webkitFullscreenElement;
  if (nativeFs || pseudoFs) {
    pseudoFs = false;
    updateFsUI(false);
    try {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
    } catch (e) {}
  } else {
    pseudoFs = true;
    updateFsUI(true);
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) await el.requestFullscreen();
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    } catch (e) {
      // Tetap penuh dengan CSS pseudo-fullscreen tanpa notif error
    }
  }
}

btnFullscreen.addEventListener("click", toggleFullscreen);
document.addEventListener("fullscreenchange", () => {
  const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  if (!active && !pseudoFs) updateFsUI(false);
});

// Sensitivitas Popover
function openSens() {
  sensPanel.classList.remove("hidden");
  sensBackdrop.classList.remove("hidden");
}
function closeSens() {
  sensPanel.classList.add("hidden");
  sensBackdrop.classList.add("hidden");
}
function setSensValue(val) {
  sensitivity = Math.min(100, Math.max(10, Number(val)));
  sensSlider.value = sensitivity;
  sensValueLabel.textContent = sensitivity + "%";
  sensBadge.textContent = sensitivity + "%";
}

document.getElementById("btnSensToggle").addEventListener("click", openSens);
document.getElementById("btnCloseSensX").addEventListener("click", closeSens);
document.getElementById("btnApplySens").addEventListener("click", closeSens);
sensBackdrop.addEventListener("click", closeSens);
document.getElementById("btnResetSens").addEventListener("click", () => setSensValue(55));
sensSlider.addEventListener("input", e => setSensValue(e.target.value));

// Camera Init & Motion Tracking
async function startCamera() {
  if (stream) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      audio: false
    });
    webcam.srcObject = stream;
    camDot.classList.remove("off");
    camStatusText.textContent = "Kamera Aktif • Gerak Kiri / Kanan";
    motionCanvas.width = 160;
    motionCanvas.height = 120;
    prevFrame = null;
    if (!motionLoopId) motionLoopId = requestAnimationFrame(detectMotion);
  } catch (err) {
    camDot.classList.add("off");
    camStatusText.textContent = "Mode Sentuh / Klik (Kamera Tidak Aktif)";
  }
}

function detectMotion() {
  if (webcam.readyState >= 2) {
    const w = 160, h = 120;
    // Mirror image agar cocok dengan layar
    motionCtx.save();
    motionCtx.scale(-1, 1);
    motionCtx.drawImage(webcam, -w, 0, w, h);
    motionCtx.restore();

    const frame = motionCtx.getImageData(0, 0, w, h).data;
    if (prevFrame && isPlaying && !isLocked && Date.now() > cooldownUntil) {
      // Kalibrasi aman: bahkan di 100%, pixelDiffThreshold tidak pernah 0
      const pixelDiffThreshold = Math.max(18, 60 - sensitivity * 0.4);
      const triggerEnergy = Math.max(0.06, 0.24 - sensitivity * 0.0017);

      let leftDiff = 0, rightDiff = 0;
      const leftBound = Math.floor(w * 0.28);
      const rightBound = Math.floor(w * 0.72);
      const zonePixels = leftBound * h;

      for (let y = 0; y < h; y += 2) {
        for (let x = 0; x < w; x += 2) {
          const idx = (y * w + x) * 4;
          const diff =
            Math.abs(frame[idx] - prevFrame[idx]) +
            Math.abs(frame[idx + 1] - prevFrame[idx + 1]) +
            Math.abs(frame[idx + 2] - prevFrame[idx + 2]);

          if (diff > pixelDiffThreshold * 3) {
            if (x < leftBound) leftDiff++;
            else if (x > rightBound) rightDiff++;
          }
        }
      }

      const normLeft = leftDiff / (zonePixels / 4);
      const normRight = rightDiff / (zonePixels / 4);

      if (normLeft > triggerEnergy && normLeft > normRight * 1.15) {
        leftCharge = Math.min(100, leftCharge + 18);
        rightCharge = Math.max(0, rightCharge - 10);
      } else if (normRight > triggerEnergy && normRight > normLeft * 1.15) {
        rightCharge = Math.min(100, rightCharge + 18);
        leftCharge = Math.max(0, leftCharge - 10);
      } else {
        leftCharge = Math.max(0, leftCharge - 8);
        rightCharge = Math.max(0, rightCharge - 8);
      }

      meterLeft.style.width = leftCharge + "%";
      meterRight.style.width = rightCharge + "%";

      if (leftCharge >= 100) {
        leftCharge = 0;
        rightCharge = 0;
        submitAnswer(false);
      } else if (rightCharge >= 100) {
        leftCharge = 0;
        rightCharge = 0;
        submitAnswer(true);
      }
    }
    prevFrame = new Uint8ClampedArray(frame);
  }
  motionLoopId = requestAnimationFrame(detectMotion);
}

// Game Flow
function startGame() {
  ensureAudio();
  closeSens();
  startOverlay.classList.add("hidden");
  resultModal.classList.add("hidden");
  guruModal.classList.add("hidden");

  timerDuration = Number(document.getElementById("timerDuration").value) || 15;
  currentIdx = 0;
  score = 0;
  correctCount = 0;
  isPlaying = true;
  isLocked = false;
  cooldownUntil = Date.now() + 900;
  updateHUD();
  startCamera();
  showQuestion();
}

function updateHUD() {
  hudProgress.textContent = `${Math.min(currentIdx + 1, questions.length)}/${questions.length}`;
  hudScore.textContent = score;
  hudTimer.textContent = timerVal;
}

function showQuestion() {
  if (currentIdx >= questions.length) {
    finishGame();
    return;
  }
  const q = questions[currentIdx];
  subjectTag.textContent = q.tag || "KUIS CERIA";
  statementText.textContent = q.text;
  leftCharge = 0;
  rightCharge = 0;
  meterLeft.style.width = "0%";
  meterRight.style.width = "0%";
  isLocked = false;
  timerVal = timerDuration;
  cooldownUntil = Date.now() + 700;
  updateHUD();

  clearInterval(timerInterval);
  timerInterval = setInterval(() => {
    if (!isPlaying || isLocked) return;
    timerVal--;
    hudTimer.textContent = timerVal;
    if (timerVal <= 0) {
      clearInterval(timerInterval);
      submitAnswer(null, true);
    }
  }, 1000);
}

function submitAnswer(choiceBool, isTimeout = false) {
  if (!isPlaying || isLocked) return;
  isLocked = true;
  closeSens();
  clearInterval(timerInterval);

  const q = questions[currentIdx];
  const isCorrect = !isTimeout && choiceBool === q.answer;

  if (isCorrect) {
    score += 100 + timerVal * 5;
    correctCount++;
    playSound("correct");
    launchConfetti();
    const pick = FUNNY_OK[Math.floor(Math.random() * FUNNY_OK.length)];
    showToast(pick.emoji, pick.title, pick.sub, true);
  } else {
    playSound("wrong");
    const pick = isTimeout
      ? { emoji: "⏰", title: "Waktu Habis!", sub: `Jawabannya: ${q.answer ? "BENAR" : "SALAH"}` }
      : FUNNY_NO[Math.floor(Math.random() * FUNNY_NO.length)];
    showToast(pick.emoji, pick.title, pick.sub, false);
  }

  updateHUD();
  cooldownUntil = Date.now() + 1800;

  setTimeout(() => {
    hideToast();
    currentIdx++;
    showQuestion();
  }, 1550);
}

function showToast(emoji, title, sub, isOk) {
  toastEmoji.textContent = emoji;
  toastTitle.textContent = title;
  toastSub.textContent = sub;
  funnyToast.className = "funny-toast " + (isOk ? "toast-ok" : "toast-no");
}

function hideToast() {
  funnyToast.classList.add("hidden");
}

function finishGame() {
  isPlaying = false;
  clearInterval(timerInterval);
  document.getElementById("finalScore").textContent = score;
  document.getElementById("finalCorrect").textContent = `${correctCount}/${questions.length}`;
  document.getElementById("resultEmoji").textContent = correctCount === questions.length ? "👑" : correctCount >= questions.length / 2 ? "🏆" : "🌟";
  document.getElementById("resultMessage").textContent =
    correctCount === questions.length
      ? "Sempurna 100%! Semua soal dijawab dengan luar biasa!"
      : "Seru banget! Ayo coba lagi dengan soal atau topik baru.";
  resultModal.classList.remove("hidden");
  launchConfetti();
}

// Click & Keyboard Fallback
zoneWrong.addEventListener("click", () => submitAnswer(false));
zoneRight.addEventListener("click", () => submitAnswer(true));
document.getElementById("btnMute").addEventListener("click", e => {
  muted = !muted;
  e.currentTarget.textContent = muted ? "🔇" : "🔊";
});

document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeSens();
    if (!guruModal.classList.contains("hidden")) guruModal.classList.add("hidden");
    return;
  }
  if (!isPlaying || isLocked) return;
  if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") submitAnswer(false);
  if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") submitAnswer(true);
});

// Panel Guru Controls
function openGuru() {
  closeSens();
  renderQuestionList();
  guruModal.classList.remove("hidden");
}
document.getElementById("btnGuru").addEventListener("click", openGuru);
document.getElementById("btnOpenGuruFromStart").addEventListener("click", openGuru);
document.getElementById("btnResultGuru").addEventListener("click", () => {
  resultModal.classList.add("hidden");
  openGuru();
});
document.getElementById("btnCloseGuru").addEventListener("click", () => guruModal.classList.add("hidden"));
document.getElementById("btnStartGame").addEventListener("click", startGame);
document.getElementById("btnPlayAgain").addEventListener("click", startGame);
document.getElementById("btnSaveAndPlay").addEventListener("click", startGame);

// Tabs
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-pane").forEach(p => p.classList.add("hidden"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.remove("hidden");
  });
});

// Question List Manual
function renderQuestionList() {
  const listEl = document.getElementById("questionList");
  listEl.innerHTML = "";
  questions.forEach((q, i) => {
    const item = document.createElement("div");
    item.className = "q-item";
    item.innerHTML = `
      <div>
        <span class="q-tag ${q.answer ? "true" : "false"}">${q.answer ? "BENAR" : "SALAH"}</span>
        <span>${q.text}</span>
      </div>
      <button class="close-x" type="button" aria-label="Hapus">✕</button>
    `;
    item.querySelector("button").addEventListener("click", () => {
      if (questions.length > 1) {
        questions.splice(i, 1);
        renderQuestionList();
      }
    });
    listEl.appendChild(item);
  });
}

document.getElementById("btnAddManual").addEventListener("click", () => {
  const txt = document.getElementById("manualText").value.trim();
  if (!txt) return;
  const ans = document.getElementById("manualAnswer").value === "true";
  questions.push({ text: txt, answer: ans, tag: "MANUAL" });
  document.getElementById("manualText").value = "";
  renderQuestionList();
});

// AI Generator (Gemini API + Smart Local Fallback)
document.getElementById("btnGenerateAI").addEventListener("click", async () => {
  const topic = document.getElementById("aiTopic").value.trim() || "Umum";
  const count = Number(document.getElementById("aiCount").value) || 5;
  const apiKey = document.getElementById("aiApiKey").value.trim();
  const statusEl = document.getElementById("aiStatus");

  statusEl.textContent = "⏳ Sedang membuat soal...";

  if (apiKey) {
    try {
      const prompt = `Buat ${count} pernyataan benar atau salah berbahasa Indonesia tentang topik "${topic}". Balas HANYA dalam JSON array tanpa markdown, format: [{"text":"...","answer":true,"tag":"${topic}"}]`;
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      );
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
      const cleaned = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed) && parsed.length > 0) {
        questions = parsed.map(x => ({
          text: String(x.text),
          answer: Boolean(x.answer),
          tag: x.tag || topic
        }));
        renderQuestionList();
        statusEl.textContent = `✅ Berhasil membuat ${questions.length} soal AI tentang "${topic}"!`;
        return;
      }
    } catch (e) {
      statusEl.textContent = "⚠️ API gagal, menggunakan bank soal lokal otomatis.";
    }
  }

  // Fallback lokal
  const t = topic.toLowerCase();
  let pool = [];
  if (t.includes("ips") || t.includes("ekonomi") || t.includes("sosial")) pool = [...LOCAL_BANK.ips];
  else if (t.includes("ipa") || t.includes("sains") || t.includes("hewan")) pool = [...LOCAL_BANK.ipa];
  else if (t.includes("mtk") || t.includes("matematika") || t.includes("hitung")) pool = [...LOCAL_BANK.mtk];
  else pool = [...LOCAL_BANK.umum, ...LOCAL_BANK.ips, ...LOCAL_BANK.ipa, ...LOCAL_BANK.mtk];

  while (pool.length < count) pool = pool.concat(LOCAL_BANK.umum);
  questions = pool.sort(() => Math.random() - 0.5).slice(0, count);
  renderQuestionList();
  statusEl.textContent = `✅ Berhasil menyiapkan ${questions.length} soal topik "${topic}" (mode lokal)!`;
});

// Download Template Excel
document.getElementById("btnDownloadTemplate").addEventListener("click", () => {
  const rows = [
    ["Pernyataan", "Jawaban", "Keterangan"],
    ["Indonesia adalah negara kepulauan terbesar di dunia.", "BENAR", "IPS"],
    ["Hewan paus bernapas menggunakan insang.", "SALAH", "IPA"],
    ["Hasil dari 12 x 8 adalah 96.", "BENAR", "Matematika"]
  ];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "TemplateSoal");
  XLSX.writeFile(wb, "Template_Soal_Benar_Salah_IFP.xlsx");
});

// Import Excel / CSV
document.getElementById("excelInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = evt => {
    try {
      const data = new Uint8Array(evt.target.result);
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
      const imported = [];
      rows.forEach(r => {
        const text = String(r.Pernyataan || r.pernyataan || r.Soal || "").trim();
        const ansRaw = String(r.Jawaban || r.jawaban || "").trim().toUpperCase();
        if (text && (ansRaw === "BENAR" || ansRaw === "SALAH" || ansRaw === "TRUE" || ansRaw === "FALSE")) {
          imported.push({
            text,
            answer: ansRaw === "BENAR" || ansRaw === "TRUE",
            tag: String(r.Keterangan || r.Mapel || "EXCEL").trim()
          });
        }
      });
      if (imported.length > 0) {
        questions = imported;
        renderQuestionList();
        document.getElementById("excelStatus").textContent = `✅ Berhasil mengimpor ${imported.length} soal dari Excel!`;
      } else {
        document.getElementById("excelStatus").textContent = "⚠️ Tidak ada soal valid. Pastikan kolom bernama: Pernyataan & Jawaban (BENAR/SALAH).";
      }
    } catch (err) {
      document.getElementById("excelStatus").textContent = "❌ Gagal membaca file Excel.";
    }
  };
  reader.readAsArrayBuffer(file);
});

renderQuestionList();
