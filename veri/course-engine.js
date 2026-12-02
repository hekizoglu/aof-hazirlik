(function() {
  const C = window.COURSE_DATA;
  if (!C) return;

  let currentMode = "study"; // 'study' | 'exam'
  let activeMainTab = "studyGuide"; // 'studyGuide' | 'exams'
  let selectedStudyUnit = 1;
  let activeQuiz = null;

  function getAllQuestions(onlyVize = false) {
    const list = [];
    C.exams.forEach(ex => {
      ex.questions.forEach(q => {
        if (!onlyVize || q.vize_scope) list.push(q);
      });
    });
    (C.generated_questions || []).forEach(q => list.push(q));
    return list;
  }

  function renderHeader() {
    document.title = `${C.code} - ${C.title} | AÖF Sınav Merkezi`;
    document.getElementById("courseCode").textContent = C.code;
    document.getElementById("courseCode").style.background = C.color;
    document.getElementById("courseTitle").textContent = C.title;
    document.getElementById("courseMeta").textContent = `${C.exam_time_str} • Kitapçık: ${C.booklet} • ${C.location}`;
    document.getElementById("countdownBadge").textContent = formatCountdown(C.exam_iso);
  }

  function computeUnitStats() {
    const store = loadStore();
    const stats = {};
    Object.keys(C.units).forEach(u => {
      stats[u] = { unit: Number(u), title: C.units[u], total: 0, solved: 0, correct: 0, wrong: 0 };
    });
    getAllQuestions(false).forEach(q => {
      const u = q.unit;
      if (!stats[u]) stats[u] = { unit: u, title: q.unit_title || `Ünite ${u}`, total: 0, solved: 0, correct: 0, wrong: 0 };
      stats[u].total++;
      const rec = store.answers[q.id];
      if (rec) {
        stats[u].solved++;
        if (rec.correct) stats[u].correct++;
        else stats[u].wrong++;
      }
    });
    return stats;
  }

  function switchMainTab(tabName, unitToOpen) {
    activeMainTab = tabName;
    if (unitToOpen) selectedStudyUnit = unitToOpen;

    document.getElementById("tabBtnStudyGuide").classList.toggle("active", tabName === "studyGuide");
    document.getElementById("tabBtnExams").classList.toggle("active", tabName === "exams");

    document.getElementById("studyGuideSection").classList.toggle("hidden", tabName !== "studyGuide");
    document.getElementById("examsSection").classList.toggle("hidden", tabName !== "exams");

    if (tabName === "studyGuide") {
      renderStudyGuide();
    } else {
      renderDashboard();
    }
  }

  function renderStudyGuide() {
    const store = loadStore();
    const notes = C.unit_notes || {};
    const uStats = computeUnitStats();

    const selectorEl = document.getElementById("unitSelectorList");
    selectorEl.innerHTML = "";

    [1, 2, 3, 4].forEach(uNum => {
      const uTitle = (notes[uNum] && notes[uNum].title) || C.units[uNum] || `Ünite ${uNum}`;
      const readKey = `${C.code}_U${uNum}`;
      const isRead = !!store.readUnits[readKey];
      const st = uStats[uNum] || { total: 0, solved: 0, correct: 0 };
      const pct = st.solved > 0 ? Math.round((st.correct / st.solved) * 100) : null;

      const btn = document.createElement("button");
      btn.className = "unit-select-btn" + (selectedStudyUnit === uNum ? " active" : "");
      btn.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; width:100%;">
          <strong style="font-size:0.82rem; color:${C.color};">ÜNİTE ${uNum}</strong>
          <div style="display:flex; gap:5px; align-items:center;">
            ${isRead ? '<span class="badge badge-success">✓ Okundu</span>' : ''}
            ${pct !== null ? `<span class="badge ${pct >= 70 ? 'badge-success' : pct >= 50 ? 'badge-warning' : 'badge-danger'}">%${pct}</span>` : ''}
          </div>
        </div>
        <div style="font-weight:700; font-size:0.93rem; line-height:1.35;">${uTitle}</div>
        <div style="font-size:0.77rem; color:var(--text-muted);">${st.total} Çıkmış Soru • Çözülen: ${st.solved}/${st.total}</div>
      `;
      btn.addEventListener("click", () => {
        selectedStudyUnit = uNum;
        renderStudyGuide();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      selectorEl.appendChild(btn);
    });

    // Render Reader Pane
    const noteObj = notes[selectedStudyUnit];
    const uTitle = (noteObj && noteObj.title) || C.units[selectedStudyUnit] || `Ünite ${selectedStudyUnit}`;
    const readKey = `${C.code}_U${selectedStudyUnit}`;
    const isRead = !!store.readUnits[readKey];
    const st = uStats[selectedStudyUnit] || { total: 0, solved: 0, correct: 0, wrong: 0 };

    document.getElementById("readerUnitBadge").textContent = `ÜNİTE ${selectedStudyUnit} KONU ANLATIMI`;
    document.getElementById("readerUnitBadge").style.background = C.color;
    document.getElementById("readerUnitTitle").textContent = uTitle;
    document.getElementById("readerUnitSummary").textContent = (noteObj && noteObj.summary) || "Bu ünitede çıkan tüm sınav sorularının kapsamlı özeti ve püf noktaları aşağıda yer almaktadır.";

    const btnMarkRead = document.getElementById("btnToggleReadUnit");
    btnMarkRead.textContent = isRead ? "✓ Okundu Olarak İşaretlendi" : "📖 Okudum Olarak İşaretle";
    btnMarkRead.className = isRead ? "btn btn-success btn-sm" : "btn btn-sm";

    const btnStartUnitTop = document.getElementById("btnStartUnitQuizTop");
    btnStartUnitTop.textContent = `🎯 Ünite ${selectedStudyUnit} Testini Çöz (${st.total} Soru)`;

    const btnStartUnitBottom = document.getElementById("btnStartUnitQuizBottom");
    btnStartUnitBottom.textContent = `🎯 Konuyu Öğrendim → Ünite ${selectedStudyUnit} Sınavına Başla (${st.total} Soru)`;

    const bodyEl = document.getElementById("readerBody");
    if (noteObj && noteObj.html) {
      bodyEl.innerHTML = noteObj.html;
    } else {
      bodyEl.innerHTML = `<p style="color:var(--text-muted);">Bu ünite için konu anlatımı yükleniyor...</p>`;
    }

    const nextUnitBtn = document.getElementById("btnNextStudyUnit");
    if (selectedStudyUnit < 4) {
      nextUnitBtn.classList.remove("hidden");
      nextUnitBtn.textContent = `Sonraki: Ünite ${selectedStudyUnit + 1} Konu Anlatımı →`;
    } else {
      nextUnitBtn.classList.add("hidden");
    }
  }

  function renderDashboard() {
    const store = loadStore();
    const allQs = getAllQuestions(false);
    let solved = 0, correct = 0, wrong = 0, favCount = 0;
    const wrongQuestions = [];
    const favQuestions = [];

    allQs.forEach(q => {
      const rec = store.answers[q.id];
      if (rec) {
        solved++;
        if (rec.correct) correct++;
        else {
          wrong++;
          wrongQuestions.push(q);
        }
      }
      if (store.favorites[q.id]) {
        favCount++;
        favQuestions.push(q);
      }
    });

    const net = Math.max(0, correct - wrong * 0.25);
    const rate = solved > 0 ? Math.round((correct / solved) * 100) : 0;

    document.getElementById("statTotalQs").textContent = `${solved} / ${allQs.length}`;
    document.getElementById("statAccuracy").textContent = `%${rate}`;
    document.getElementById("statAccuracySub").textContent = `${correct} Doğru • ${wrong} Yanlış (Net: ${net.toFixed(2)})`;
    document.getElementById("statWrongCount").textContent = wrong;
    document.getElementById("statFavCount").textContent = favCount;

    document.getElementById("modeStudyBtn").classList.toggle("active", currentMode === "study");
    document.getElementById("modeExamBtn").classList.toggle("active", currentMode === "exam");

    // 1. Original Past Exams
    const examsContainer = document.getElementById("examsGrid");
    examsContainer.innerHTML = "";
    C.exams.forEach(ex => {
      let exSolved = 0, exCorrect = 0, exWrong = 0;
      ex.questions.forEach(q => {
        const r = store.answers[q.id];
        if (r) {
          exSolved++;
          if (r.correct) exCorrect++;
          else exWrong++;
        }
      });
      const exScore = Math.max(0, Math.round((exCorrect - exWrong * 0.25) * 5));

      const card = document.createElement("div");
      card.className = "exam-box";
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <span class="badge ${ex.is_midterm ? 'badge-info' : 'badge-warning'}">${ex.is_midterm ? 'Vize Çıkmış Sınav' : 'Yaz Okulu (Ünite 1-8)'}</span>
            <span style="font-size:0.8rem; color:var(--text-muted);">${ex.questions.length} Soru</span>
          </div>
          <h3 style="font-size:1.08rem; margin-bottom:6px;">${ex.term}</h3>
          <p style="font-size:0.84rem; color:var(--text-muted);">
            Çözülen: <strong>${exSolved}/${ex.questions.length}</strong>
            ${exSolved > 0 ? ` • Doğru: <strong style="color:var(--success)">${exCorrect}</strong> • Yanlış: <strong style="color:var(--danger)">${exWrong}</strong> • Puan: <strong>${exScore}</strong>` : ''}
          </p>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <button class="btn btn-primary btn-sm" style="flex:1;" data-start-exam="${ex.exam_id}">Sınavı Başlat</button>
          <a class="btn btn-outline btn-sm" href="../${encodeURIComponent(ex.pdf_file)}" target="_blank" title="Orijinal PDF'i Aç">PDF</a>
        </div>
      `;
      examsContainer.appendChild(card);
    });

    // 2. Unit Performance Cards
    const unitsContainer = document.getElementById("unitsGrid");
    unitsContainer.innerHTML = "";
    const uStats = computeUnitStats();
    Object.values(uStats).sort((a, b) => a.unit - b.unit).forEach(us => {
      if (us.total === 0) return;
      const pct = us.solved > 0 ? Math.round((us.correct / us.solved) * 100) : 0;
      let barColor = C.color;
      let statusBadge = `<span class="badge badge-info">Henüz Çözülmedi</span>`;
      if (us.solved > 0) {
        if (pct >= 75) { barColor = "var(--success)"; statusBadge = `<span class="badge badge-success">%${pct} Başarı (İyi)</span>`; }
        else if (pct >= 50) { barColor = "var(--warning)"; statusBadge = `<span class="badge badge-warning">%${pct} Başarı (Orta)</span>`; }
        else { barColor = "var(--danger)"; statusBadge = `<span class="badge badge-danger">%${pct} Başarı (Tekrar Et!)</span>`; }
      }

      const uBox = document.createElement("div");
      uBox.className = "unit-box";
      uBox.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <strong style="color:${C.color}; font-size:0.88rem;">ÜNİTE ${us.unit} ${us.unit > 4 ? '(Vize Dışı)' : ''}</strong>
            ${statusBadge}
          </div>
          <h4 style="font-size:0.98rem; margin-bottom:10px;">${us.title}</h4>
          <div class="progress-bar-wrap" style="margin-bottom:8px;">
            <div class="progress-bar-fill" style="width:${pct}%; background:${barColor};"></div>
          </div>
          <div style="font-size:0.82rem; color:var(--text-muted); display:flex; justify-content:space-between;">
            <span>Çözülen: ${us.solved}/${us.total}</span>
            <span>${us.correct} D / ${us.wrong} Y</span>
          </div>
        </div>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          ${us.unit <= 4 ? `<button class="btn btn-outline btn-sm" data-read-unit="${us.unit}">📖 Konu Özeti</button>` : ''}
          <button class="btn btn-primary btn-sm" style="flex:1;" data-start-unit="${us.unit}">Testi Çöz (${us.total})</button>
        </div>
      `;
      unitsContainer.appendChild(uBox);
    });

    // 3. Special Practice Buttons
    const btnWrong = document.getElementById("btnPracticeWrong");
    btnWrong.disabled = wrongQuestions.length === 0;
    btnWrong.textContent = wrongQuestions.length > 0 ? `Yanlış Yaptıklarımı Çöz (${wrongQuestions.length} Soru)` : "Yanlış Soru Yok";

    const btnFav = document.getElementById("btnPracticeFav");
    btnFav.disabled = favQuestions.length === 0;
    btnFav.textContent = favQuestions.length > 0 ? `Favori Sorularımı Çöz (${favQuestions.length} Soru)` : "Favori Soru Yok";

    const genCount = (C.generated_questions || []).length;
    const btnGen = document.getElementById("btnPracticeGenerated");
    btnGen.disabled = genCount === 0;
    btnGen.textContent = genCount > 0 ? `Üretilmiş Yeni Soruları Çöz (${genCount} Soru)` : "Üretilmiş Sorular (Hazır Altyapı)";

    examsContainer.querySelectorAll("[data-start-exam]").forEach(btn => {
      btn.addEventListener("click", () => {
        const ex = C.exams.find(e => e.exam_id === btn.dataset.startExam);
        if (ex) startQuiz(ex.term, ex.questions, ex.exam_id);
      });
    });

    unitsContainer.querySelectorAll("[data-start-unit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const uNum = Number(btn.dataset.startUnit);
        const qs = getAllQuestions(false).filter(q => q.unit === uNum);
        startQuiz(`Ünite ${uNum}: ${C.units[uNum]}`, qs, null);
      });
    });

    unitsContainer.querySelectorAll("[data-read-unit]").forEach(btn => {
      btn.addEventListener("click", () => {
        const uNum = Number(btn.dataset.readUnit);
        switchMainTab("studyGuide", uNum);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startQuiz(title, questions, examRefId) {
    if (!questions || questions.length === 0) return;
    if (activeQuiz && activeQuiz.timerId) clearInterval(activeQuiz.timerId);

    activeQuiz = {
      title,
      questions,
      userAnswers: {},
      currentIndex: 0,
      finished: false,
      mode: currentMode,
      timerSec: Math.max(300, questions.length * 90),
      timerId: null,
      examRefId
    };

    document.getElementById("dashboardView").classList.add("hidden");
    document.getElementById("resultView").classList.add("hidden");
    document.getElementById("quizView").classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (activeQuiz.mode === "exam") {
      document.getElementById("timerBox").classList.remove("hidden");
      updateTimerDisplay();
      activeQuiz.timerId = setInterval(() => {
        activeQuiz.timerSec--;
        updateTimerDisplay();
        if (activeQuiz.timerSec <= 0) finishQuiz();
      }, 1000);
    } else {
      document.getElementById("timerBox").classList.add("hidden");
    }

    renderQuestion();
  }

  function updateTimerDisplay() {
    if (!activeQuiz) return;
    const m = String(Math.floor(Math.max(0, activeQuiz.timerSec) / 60)).padStart(2, "0");
    const s = String(Math.max(0, activeQuiz.timerSec) % 60).padStart(2, "0");
    document.getElementById("timerBox").textContent = `⏱ ${m}:${s}`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderQuestion() {
    if (!activeQuiz) return;
    const q = activeQuiz.questions[activeQuiz.currentIndex];
    const store = loadStore();
    const chosen = activeQuiz.userAnswers[q.id];
    const showFeedback = (activeQuiz.mode === "study" && !!chosen) || activeQuiz.finished;

    document.getElementById("quizTitle").textContent = activeQuiz.title;
    document.getElementById("qCounter").textContent = `Soru ${activeQuiz.currentIndex + 1} / ${activeQuiz.questions.length}`;
    document.getElementById("qUnitBadge").textContent = `Ünite ${q.unit}: ${q.unit_title}`;
    document.getElementById("qTermBadge").textContent = q.exam_term || "Özel Soru";

    const favBtn = document.getElementById("btnToggleFav");
    const isFav = !!store.favorites[q.id];
    favBtn.textContent = isFav ? "★ Favorilerde" : "☆ Favoriye Ekle";
    favBtn.classList.toggle("btn-primary", isFav);

    const pdfLink = document.getElementById("qPdfLink");
    if (q.pdf_file) {
      pdfLink.href = `../${encodeURIComponent(q.pdf_file)}#page=${q.page || 1}`;
      pdfLink.classList.remove("hidden");
    } else {
      pdfLink.classList.add("hidden");
    }

    document.getElementById("qStem").textContent = q.text;

    const imgWrap = document.getElementById("qImages");
    imgWrap.innerHTML = "";
    (q.images || []).forEach(src => {
      const im = document.createElement("img");
      im.src = src;
      im.alt = "Soru Tablosu / Şekli";
      imgWrap.appendChild(im);
    });
    imgWrap.classList.toggle("hidden", !q.images || q.images.length === 0);

    const optList = document.getElementById("optionsList");
    optList.innerHTML = "";
    ["A", "B", "C", "D", "E"].forEach(letter => {
      if (!q.options[letter]) return;
      const btn = document.createElement("button");
      btn.className = "option-btn";
      if (chosen === letter) btn.classList.add("selected");

      if (showFeedback) {
        if (letter === q.answer) btn.classList.add("correct");
        else if (chosen === letter && letter !== q.answer) btn.classList.add("wrong");
      }

      btn.innerHTML = `
        <span class="opt-letter">${letter}</span>
        <span>${escapeHtml(q.options[letter])}</span>
      `;
      btn.addEventListener("click", () => selectOption(letter));
      optList.appendChild(btn);
    });

    document.getElementById("btnPrevQ").disabled = activeQuiz.currentIndex === 0;
    const nextBtn = document.getElementById("btnNextQ");
    if (activeQuiz.currentIndex === activeQuiz.questions.length - 1) {
      nextBtn.textContent = activeQuiz.finished ? "Sonuç Ekranına Dön" : "Sınavı Bitir & Sonucu Gör";
      nextBtn.className = "btn btn-success";
    } else {
      nextBtn.textContent = "Sonraki Soru →";
      nextBtn.className = "btn btn-primary";
    }

    renderNavDots();
  }

  function selectOption(letter) {
    if (!activeQuiz || activeQuiz.finished) return;
    const q = activeQuiz.questions[activeQuiz.currentIndex];
    const alreadyAnsweredInThisRun = !!activeQuiz.userAnswers[q.id];
    if (activeQuiz.mode === "study" && alreadyAnsweredInThisRun) return;

    activeQuiz.userAnswers[q.id] = letter;

    if (activeQuiz.mode === "study") {
      const store = loadStore();
      store.answers[q.id] = {
        selected: letter,
        correct: letter === q.answer,
        ts: Date.now()
      };
      saveStore(store);
    }

    renderQuestion();
  }

  function renderNavDots() {
    const grid = document.getElementById("qNavGrid");
    grid.innerHTML = "";
    activeQuiz.questions.forEach((q, idx) => {
      const dot = document.createElement("button");
      dot.className = "q-nav-dot";
      dot.textContent = idx + 1;
      if (idx === activeQuiz.currentIndex) dot.classList.add("active");

      const ans = activeQuiz.userAnswers[q.id];
      if (ans) {
        if (activeQuiz.mode === "study" || activeQuiz.finished) {
          dot.classList.add(ans === q.answer ? "correct" : "wrong");
        } else {
          dot.classList.add("answered");
        }
      }
      dot.addEventListener("click", () => {
        activeQuiz.currentIndex = idx;
        renderQuestion();
      });
      grid.appendChild(dot);
    });
  }

  function finishQuiz() {
    if (!activeQuiz) return;
    if (activeQuiz.timerId) {
      clearInterval(activeQuiz.timerId);
      activeQuiz.timerId = null;
    }
    activeQuiz.finished = true;

    const store = loadStore();
    let correct = 0, wrong = 0, empty = 0;
    const unitBreakdown = {};

    activeQuiz.questions.forEach(q => {
      const ans = activeQuiz.userAnswers[q.id];
      if (!unitBreakdown[q.unit]) {
        unitBreakdown[q.unit] = { unit: q.unit, title: q.unit_title, correct: 0, wrong: 0, empty: 0, total: 0 };
      }
      unitBreakdown[q.unit].total++;

      if (!ans) {
        empty++;
        unitBreakdown[q.unit].empty++;
      } else if (ans === q.answer) {
        correct++;
        unitBreakdown[q.unit].correct++;
        store.answers[q.id] = { selected: ans, correct: true, ts: Date.now() };
      } else {
        wrong++;
        unitBreakdown[q.unit].wrong++;
        store.answers[q.id] = { selected: ans, correct: false, ts: Date.now() };
      }
    });

    const net = Math.max(0, correct - wrong * 0.25);
    const score100 = Math.round((net / activeQuiz.questions.length) * 100);

    store.examHistory.unshift({
      course: C.code,
      title: activeQuiz.title,
      total: activeQuiz.questions.length,
      correct,
      wrong,
      empty,
      net: Number(net.toFixed(2)),
      score: score100,
      ts: Date.now()
    });
    store.examHistory = store.examHistory.slice(0, 100);
    saveStore(store);

    document.getElementById("quizView").classList.add("hidden");
    document.getElementById("resultView").classList.remove("hidden");

    document.getElementById("resTitle").textContent = `${activeQuiz.title} — Sınav Sonucu`;
    document.getElementById("resScore").textContent = `${score100} Puan`;
    document.getElementById("resNet").textContent = `${net.toFixed(2)} Net (${correct} Doğru • ${wrong} Yanlış • ${empty} Boş)`;

    const uTable = document.getElementById("resUnitList");
    uTable.innerHTML = "";
    Object.values(unitBreakdown).sort((a, b) => a.unit - b.unit).forEach(ub => {
      const pct = Math.round((ub.correct / ub.total) * 100);
      const row = document.createElement("div");
      row.style.cssText = "padding:12px 14px; border:1px solid var(--border); border-radius:10px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;";
      row.innerHTML = `
        <div>
          <strong>Ünite ${ub.unit}:</strong> ${ub.title}
        </div>
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="font-size:0.88rem;">${ub.correct} D / ${ub.wrong} Y / ${ub.empty} B</span>
          <span class="badge ${pct >= 70 ? 'badge-success' : pct >= 50 ? 'badge-warning' : 'badge-danger'}">%${pct}</span>
          ${ub.unit <= 4 && pct < 80 ? `<button class="btn btn-outline btn-sm" data-goto-study="${ub.unit}">📖 Özeti Oku</button>` : ''}
        </div>
      `;
      uTable.appendChild(row);
    });

    uTable.querySelectorAll("[data-goto-study]").forEach(b => {
      b.addEventListener("click", () => {
        const uNum = Number(b.dataset.gotoStudy);
        exitToDashboard();
        switchMainTab("studyGuide", uNum);
      });
    });
  }

  function exitToDashboard() {
    if (activeQuiz && activeQuiz.timerId) clearInterval(activeQuiz.timerId);
    activeQuiz = null;
    document.getElementById("quizView").classList.add("hidden");
    document.getElementById("resultView").classList.add("hidden");
    document.getElementById("dashboardView").classList.remove("hidden");
    renderStudyGuide();
    renderDashboard();
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();

    // Check URL hash e.g. #exams or #unit-2
    if (window.location.hash === "#exams") {
      activeMainTab = "exams";
    } else if (window.location.hash.startsWith("#unit-")) {
      const u = parseInt(window.location.hash.replace("#unit-", ""), 10);
      if (u >= 1 && u <= 4) selectedStudyUnit = u;
      activeMainTab = "studyGuide";
    }

    switchMainTab(activeMainTab, selectedStudyUnit);
    renderDashboard();

    document.getElementById("btnTheme").addEventListener("click", toggleTheme);

    document.getElementById("tabBtnStudyGuide").addEventListener("click", () => switchMainTab("studyGuide"));
    document.getElementById("tabBtnExams").addEventListener("click", () => switchMainTab("exams"));

    document.getElementById("btnToggleReadUnit").addEventListener("click", () => {
      const store = loadStore();
      const readKey = `${C.code}_U${selectedStudyUnit}`;
      if (store.readUnits[readKey]) delete store.readUnits[readKey];
      else store.readUnits[readKey] = true;
      saveStore(store);
      renderStudyGuide();
    });

    const launchCurrentUnitQuiz = () => {
      const store = loadStore();
      store.readUnits[`${C.code}_U${selectedStudyUnit}`] = true;
      saveStore(store);
      const qs = getAllQuestions(false).filter(q => q.unit === selectedStudyUnit);
      startQuiz(`Ünite ${selectedStudyUnit}: ${C.units[selectedStudyUnit]}`, qs, null);
    };

    document.getElementById("btnStartUnitQuizTop").addEventListener("click", launchCurrentUnitQuiz);
    document.getElementById("btnStartUnitQuizBottom").addEventListener("click", launchCurrentUnitQuiz);

    document.getElementById("btnNextStudyUnit").addEventListener("click", () => {
      if (selectedStudyUnit < 4) {
        const store = loadStore();
        store.readUnits[`${C.code}_U${selectedStudyUnit}`] = true;
        saveStore(store);
        selectedStudyUnit++;
        renderStudyGuide();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    document.getElementById("modeStudyBtn").addEventListener("click", () => {
      currentMode = "study";
      renderDashboard();
    });
    document.getElementById("modeExamBtn").addEventListener("click", () => {
      currentMode = "exam";
      renderDashboard();
    });

    document.getElementById("btnMixedExam").addEventListener("click", () => {
      const vizeQs = shuffleArray(getAllQuestions(true)).slice(0, 20);
      startQuiz("Karma Vize Deneme Sınavı (Ünite 1-4)", vizeQs, null);
    });

    document.getElementById("btnAllQuestions").addEventListener("click", () => {
      const allVize = getAllQuestions(true);
      startQuiz(`Tüm Vize Çıkmış Soruları (${allVize.length} Soru)`, allVize, null);
    });

    document.getElementById("btnPracticeWrong").addEventListener("click", () => {
      const store = loadStore();
      const wrongs = getAllQuestions(false).filter(q => store.answers[q.id] && !store.answers[q.id].correct);
      startQuiz("Yanlış Yaptığım Sorular Tekrarı", wrongs, null);
    });

    document.getElementById("btnPracticeFav").addEventListener("click", () => {
      const store = loadStore();
      const favs = getAllQuestions(false).filter(q => store.favorites[q.id]);
      startQuiz("Favori Sorularım", favs, null);
    });

    document.getElementById("btnResetCourse").addEventListener("click", () => {
      if (!confirm(`${C.title} dersine ait tüm çözülmüş soru geçmişini sıfırlamak istediğinize emin misiniz?`)) return;
      const store = loadStore();
      getAllQuestions(false).forEach(q => { delete store.answers[q.id]; });
      saveStore(store);
      renderDashboard();
      renderStudyGuide();
    });

    document.getElementById("btnPrevQ").addEventListener("click", () => {
      if (activeQuiz && activeQuiz.currentIndex > 0) {
        activeQuiz.currentIndex--;
        renderQuestion();
      }
    });

    document.getElementById("btnNextQ").addEventListener("click", () => {
      if (!activeQuiz) return;
      if (activeQuiz.currentIndex < activeQuiz.questions.length - 1) {
        activeQuiz.currentIndex++;
        renderQuestion();
      } else {
        if (activeQuiz.finished) {
          document.getElementById("quizView").classList.add("hidden");
          document.getElementById("resultView").classList.remove("hidden");
        } else {
          finishQuiz();
        }
      }
    });

    document.getElementById("btnFinishNow").addEventListener("click", () => finishQuiz());
    document.getElementById("btnExitQuiz").addEventListener("click", () => exitToDashboard());
    document.getElementById("btnBackToCourse").addEventListener("click", () => exitToDashboard());
    document.getElementById("btnReviewAnswers").addEventListener("click", () => {
      if (!activeQuiz) return;
      activeQuiz.currentIndex = 0;
      document.getElementById("resultView").classList.add("hidden");
      document.getElementById("quizView").classList.remove("hidden");
      renderQuestion();
    });

    document.getElementById("btnToggleFav").addEventListener("click", () => {
      if (!activeQuiz) return;
      const q = activeQuiz.questions[activeQuiz.currentIndex];
      const store = loadStore();
      if (store.favorites[q.id]) delete store.favorites[q.id];
      else store.favorites[q.id] = true;
      saveStore(store);
      renderQuestion();
    });

    document.addEventListener("keydown", (e) => {
      if (!activeQuiz || document.getElementById("quizView").classList.contains("hidden")) return;
      const key = e.key.toUpperCase();
      if (["A", "B", "C", "D", "E"].includes(key)) {
        selectOption(key);
      } else if (e.key === "ArrowRight") {
        if (activeQuiz.currentIndex < activeQuiz.questions.length - 1) {
          activeQuiz.currentIndex++;
          renderQuestion();
        }
      } else if (e.key === "ArrowLeft") {
        if (activeQuiz.currentIndex > 0) {
          activeQuiz.currentIndex--;
          renderQuestion();
        }
      }
    });
  });
})();
