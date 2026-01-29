class TypingEngine {
  constructor() {
    this.difficulty = "easy";
    this.mode = "timed";
    this.timer = 60;
    this.isRunning = false;
    this.init();
  }

  async init() {
    try {
      const resp = await fetch("./data/data.json");
      this.data = await resp.json();
      this.setPassage();
    } catch (e) {
      console.error("⚠️ Error cargando JSON!", e);
      //Texto respaldo
      this.currentText =
        "The archaeological expedition unearthed artifacts that complicated prevailing theories about Bronze Age trade networks.";
      this.renderText();
    }

    this.loadBestScore();
    this.bindEvents();
  }

  loadBestScore() {
    const savedScore = localStorage.getItem("typing_test_high_score");
    const scoreElement = document.getElementById("high-score");
    const labelElement = document.getElementById("high-score-label");

    if (savedScore === null) {
      this.bestScore = 0;
      scoreElement.textContent = "---";
      labelElement.textContent = "No records yet";
      scoreElement.style.opacity = "0.5";
    } else {
      this.bestScore = parseInt(savedScore);
      scoreElement.textContent = this.bestScore;
      labelElement.textContent = "";
      scoreElement.style.opacity = "1";
    }
  }

  checkAndSavedRecord(currentWPM) {
    const isFirstTime = localStorage.getItem("typing_test_high_score") === null;
    const resTitle = document.getElementById("res-title");
    const resSubtitle = document.getElementById("res-subtitle");

    if (isFirstTime) {
      // Primera vez que juega
      localStorage.setItem("typing_test_high_score", currentWPM);
      resTitle.textContent = "¡Base establecida!";
      resSubtitle.textContent =
        "Has fijado tu primera marca personal. ¡Intenta superarla!";
      this.updateHighScoreDisplay(currentWPM);
    } else if (currentWPM > this.bestScore) {
      // Superó el récord anterior
      localStorage.setItem("typing_test_high_score", currentWPM);
      resTitle.textContent = "¡Récord batido!";
      resSubtitle.textContent =
        "¡Increíble! Has establecido una nueva mejor marca personal.";
      this.updateHighScoreDisplay(currentWPM);
      this.fireConfetti(); // Aquí llamarías a la animación de celebración
    } else {
      // No superó el récord
      resTitle.textContent = "Prueba completada";
      resSubtitle.textContent = "Sigue practicando para mejorar tu velocidad.";
    }
  }

  updateHighScoreDisplay(score) {
    this.bestScore = score;
    const scoreElement = document.getElementById("high-score");
    const labelElement = document.getElementById("high-score-label");

    // Cambiamos el label si era la primera vez
    labelElement.textContent = "Personal Best:";
    scoreElement.style.opacity = "1";

    // Animación de pulso
    scoreElement.classList.add("score-update");
    scoreElement.textContent = score;

    setTimeout(() => {
      scoreElement.classList.remove("score-update");
    }, 500);
  }

  setPassage() {
    if (this.data) {
      const list = this.data[this.difficulty];
      this.currentText = list[Math.floor(Math.random() * list.length)].text;
    }
    this.renderText();
  }

  renderText() {
    const container = document.querySelector("#text-display");
    container.classList.remove("fade-in-text");
    void container.offsetWidth;
    container.innerHTML = this.currentText
      .split("")
      .map((c, i) => `<span id="c-${i}">${c}</span>`)
      .join("");
    container.classList.add("fade-in-text");
    this.currentIndex = 0;
    this.errors = 0;
    this.correctChars = 0;
  }

  handleKey(key) {
    if (this.currentIndex >= this.currentText.length) return;

    if (key === "Backspace") {
      if (this.currentIndex > 0) {
        this.currentIndex--;
        const prevSpan = document.getElementById(`c-${this.currentIndex}`);
        if (prevSpan.classList.contains("char-correct")) this.correctChars--;
        prevSpan.className = "char-current";
        this.updateCursor();
      }
      return;
    }

    if (key.length !== 1) return;

    const charSpan = document.getElementById(`c-${this.currentIndex}`);
    const target = this.currentText[this.currentIndex];

    if (key === target) {
      charSpan.className = "char-correct";
      this.correctChars++;
    } else {
      charSpan.className = "char-error";
      this.errors++;
    }

    this.currentIndex++;
    this.updateStatsUI();
    this.updateCursor();

    if (this.currentIndex === this.currentText.length) this.endTest();
  }

  updateCursor() {
    document
      .querySelectorAll(".text-display span")
      .forEach((s) => s.classList.remove("char-current"));
    if (this.currentIndex < this.currentText.length) {
      document
        .getElementById(`c-${this.currentIndex}`)
        .classList.add("char-current");
    }
  }

  updateSettings(type, value) {
    // 1. Actualizar valores lógicos
    if (type === "diff") {
      this.difficulty = value;
    } else if (type === "mode") {
      this.mode = value;
      // Ajustar el timer inmediatamente al cambiar el modo
      this.timer = value === "timed" ? 60 : 0;
      const mins = Math.floor(Math.abs(this.timer) / 60);
      const secs = Math.abs(this.timer) % 60;
      document.getElementById("timer-display").textContent =
        `${mins}:${secs.toString().padStart(2, "0")}`;
    }

    // 2. Cargar el nuevo texto según la dificultad seleccionada
    this.setPassage();

    // 3. Resetear estadísticas visuales para la nueva configuración
    document.getElementById("current-wpm").textContent = "0";
    document.getElementById("current-accuracy").textContent = "100";
  }

  bindEvents() {
    const startBtn = document.querySelector("#start-btn");
    if (startBtn) startBtn.addEventListener("click", () => this.startTest());

    const restartBtn = document.querySelector("#restart-btn");
    if (restartBtn)
      restartBtn.addEventListener("click", () => this.resetToInitial());

    document.querySelectorAll(".btn-toggle").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const group = e.target.closest(".desktop-toggle");
        const type = group.id === "diff-buttons" ? "diff" : "mode";
        const value = e.target.dataset.value;

        this.updateSettings(type, value);
        this.syncDesktopButtons(type, value);
        this.syncMobileSelect(type, value);
      });
    });

    document.querySelectorAll(".mobile-select").forEach((select) => {
      select.addEventListener("change", (e) => {
        const type = e.target.name;
        const value = e.target.value;

        this.updateSettings(type, value);
        this.syncDesktopButtons(type, value);
      });
    });

    // Listener para el texto - iniciar test al hacer click
    const textDisplay = document.querySelector("#text-display");
    if (textDisplay) {
      textDisplay.addEventListener("click", () => {
        if (!this.isRunning) {
          const startModal = document.querySelector("#start-modal");
          if (startModal && !startModal.classList.contains("hidden")) {
            this.startTest();
          }
        }
      });
    }

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") location.reload();

      if (this.isRunning) {
        this.handleKey(e.key);
      } else {
        const startModal = document.querySelector("#start-modal");
        if (startModal && !startModal.classList.contains("hidden")) {
          // Permitir que cualquier tecla alfanumérica inicie el test
          if (/^[a-zA-Z0-9 ]$/.test(e.key)) {
            this.startTest();
            this.handleKey(e.key);
          }
        }
      }
    });
  }

  syncDesktopButtons(type, value) {
    const groupId = type === "diff" ? "diff-buttons" : "mode-buttons";
    const buttons = document.querySelectorAll(`#${groupId} .btn-toggle`);
    buttons.forEach((btn) => {
      // Si el valor del botón coincide con el seleccionado, le pone 'active'
      btn.classList.toggle("active", btn.dataset.value === value);
    });
  }

  syncMobileSelect(type, value) {
    const selectId =
      type === "diff" ? "diff-select-mobile" : "mode-select-mobile";
    const selectEl = document.getElementById(selectId);
    if (selectEl) {
      selectEl.value = value;
    }
  }

  startTest() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.currentIndex = 0;
    this.errors = 0;
    this.correctChars = 0;

    document.querySelector("#text-display").classList.remove("blurred");
    document.querySelector("#start-modal").classList.add("hidden");
    document.querySelector("#results-modal").classList.add("hidden");
    document.querySelector("#restart-btn").classList.remove("hidden");

    this.updateCursor();

    if (this.mode === "timed") {
      this.timer = 60;
    } else {
      this.timer = 0;
    }

    this.interval = setInterval(() => {
      if (this.mode === "timed") {
        this.timer--;
        if (this.timer <= 0) this.endTest();
      } else {
        this.timer++;
      }
      const mins = Math.floor(Math.abs(this.timer) / 60);
      const secs = Math.abs(this.timer) % 60;
      document.querySelector("#timer-display").textContent =
        `${mins}:${secs.toString().padStart(2, "0")}`;
    }, 1000);
  }

  resetToInitial() {
    clearInterval(this.interval);
    this.isRunning = false;

    document.querySelector("#current-wpm").textContent = "0";
    document.querySelector("#current-accuracy").textContent = "100";

    this.timer = this.mode === "timed" ? 60 : 0;
    const mins = Math.floor(Math.abs(this.timer) / 60);
    const secs = Math.abs(this.timer) % 60;

    document.querySelector("#timer-display").textContent =
      `${mins}:${secs.toString().padStart(2, "0")}`;

    document.querySelector("#text-display").classList.add("blurred");
    document.querySelector("#start-modal").classList.remove("hidden");
    document.querySelector("#results-modal").classList.add("hidden");
    document.querySelector("#restart-btn").classList.add("hidden");

    this.setPassage();
  }

  updateStatsUI() {
    // Calcular tiempo transcurrido dependiendo del modo
    let elapsedTime;
    if (this.mode === "timed") {
      elapsedTime = 60 - this.timer; // Tiempo transcurrido en modo timed
    } else {
      elapsedTime = this.timer; // Tiempo transcurrido en modo passage
    }

    // WPM = (caracteres correctos / 5) / (minutos transcurridos)
    const wpm =
      elapsedTime > 0
        ? Math.round(this.correctChars / 5 / (elapsedTime / 60))
        : 0;

    // Accuracy = (caracteres correctos / total de caracteres) * 100
    const acc =
      this.correctChars + this.errors > 0
        ? Math.round(
            (this.correctChars / (this.correctChars + this.errors)) * 100,
          )
        : 100;

    document.querySelector("#current-wpm").textContent = wpm;
    document.querySelector("#current-accuracy").textContent = acc;
  }

  endTest() {
    clearInterval(this.interval);
    this.isRunning = false;

    const currentWPM = parseInt(
      document.querySelector("#current-wpm").textContent,
    );
    const currentACC = document.querySelector("#current-accuracy").textContent;
    const prevBest = localStorage.getItem("typing_test_high_score");

    this.showResultsModal(currentWPM, currentACC, prevBest);
  }

  showResultsModal(wpm, acc, prevBest) {
    const modal = document.querySelector("#results-modal");
    const icon = document.querySelector("#res-icon");
    const title = document.querySelector("#res-title");
    const subtitle = document.querySelector("#res-subtitle");
    const btn = document.querySelector("#res-restart-btn");
    const confetti = document.querySelector("#confetti-container");

    confetti.classList.add("hidden");

    if (prevBest === null) {
      icon.src = "./assets/images/icon-completed.svg";
      title.textContent = "Baseline Established!";
      subtitle.textContent =
        "You’ve set the bar. Now the real challenge begins—time to beat it.";
      btn.textContent = "Beat This Score";
      localStorage.setItem("typing_test_high_score", wpm);
      this.updateHighScoreDisplay(wpm);
    } else if (wpm > parseInt(prevBest)) {
      icon.src = "./assets/images/icon-new-pb.svg";
      title.textContent = "High Score Smashed!";
      subtitle.textContent =
        "You’re getting faster. That was incredible typing.";
      btn.textContent = "Go Again";
      confetti.classList.remove("hidden");
      localStorage.setItem("typing_test_high_score", wpm);
      this.updateHighScoreDisplay(wpm);
    } else {
      icon.src = "./assets/images/icon-completed.svg";
      title.textContent = "Test Complete!";
      subtitle.textContent = "Solid run. Keep pushing to beat your high score.";
      btn.textContent = "Go Again";
    }

    document.querySelector("#res-wpm").textContent = wpm;
    document.querySelector("#res-acc").textContent = acc + "%";
    // Mostrar correctos / errores con colores aplicados (usar innerHTML para renderizar spans)
    document.querySelector("#res-chars").innerHTML =
      `<span class="char-correct">${this.correctChars}</span> / <span class="char-error">${this.errors}</span>`;

    // Actualizar el high-score en el modal también
    const modalHighScore = modal.querySelector("#high-score");
    const modalHighScoreLabel = modal.querySelector("#high-score-label");
    if (modalHighScore && modalHighScoreLabel) {
      modalHighScore.textContent = this.bestScore || "---";
      modalHighScoreLabel.textContent = this.bestScore
        ? ""
        : "No records yet";
      modalHighScore.style.opacity = this.bestScore ? "1" : "0.5";
    }

    modal.classList.remove("hidden");
    btn.onclick = () => this.resetToInitial();
  }
}

const typingEngine = new TypingEngine();
