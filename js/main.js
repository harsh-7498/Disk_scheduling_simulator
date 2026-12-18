(function () {
  "use strict";

  const algorithms = window.DiskAlgorithms;
  const byId = (id) => document.getElementById(id);
  const form = byId("simulationForm");
  let latestResults = [];
  let currentScenario = null;
  let currentResult = null;
  let toastTimer = null;

  const animation = new window.DiskAnimation({
    track: byId("diskTrack"),
    headMarker: byId("headMarker"),
    trajectoryCanvas: byId("trajectoryCanvas"),
    current: byId("currentPosition"),
    next: byId("nextPosition"),
    status: byId("animationStatus"),
    direction: byId("directionIndicator"),
    step: byId("currentStep"),
    distance: byId("currentDistance"),
    speed: byId("speed"),
    onStop: () => setPlayButton(false)
  });
  function showToast(message, isError) {
    const toast = byId("toast");
    toast.textContent = message;
    toast.classList.toggle("error", Boolean(isError));
    toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 3000);
  }

  function readInput() {
    const queueText = byId("queue").value.trim();
    if (!queueText) throw new Error("Enter at least one cylinder request.");
    const queue = queueText.split(",").map((token) => {
      const text = token.trim();
      if (!/^\d+$/.test(text)) throw new Error("Requests must be whole, non-negative cylinder numbers separated by commas.");
      const cylinder = Number(text);
      if (!Number.isSafeInteger(cylinder)) throw new Error("Cylinder values must be safe whole numbers.");
      return cylinder;
    });
    if (queue.length > 100) throw new Error("Maximum 100 requests allowed.");
    const readNumber = (id, label) => {
      const text = byId(id).value.trim();
      if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text))) throw new Error(label + " must be a non-negative whole number.");
      return Number(text);
    };
    const head = readNumber("head", "Initial head position");
    const min = readNumber("minimum", "Minimum cylinder");
    const max = readNumber("maximum", "Maximum cylinder");
    if (max <= min) throw new Error("Maximum cylinder must be greater than minimum cylinder.");
    if (head < min || head > max) throw new Error("Initial head position must be within " + min + "–" + max + ".");
    const outside = queue.filter((cylinder) => cylinder < min || cylinder > max);
    if (outside.length) throw new Error("Request" + (outside.length > 1 ? "s" : "") + " outside the disk range " + min + "–" + max + ": " + outside.join(", ") + ".");
    return { queue, head, min, max, direction: byId("direction").value };
  }

  function renderLearning() {
    const exampleInput = { queue: [90, 20], head: 50, min: 0, max: 199, direction: "right" };
    byId("learningGrid").innerHTML = algorithms.definitions.map((algorithm) => {
      const exampleResult = algorithms.simulate(algorithm.id, exampleInput);
      return '<article class="learning-card"><h3>' + algorithm.name + '</h3><p>' + algorithm.definition + '</p>' +
        '<details><summary>Working, trade-offs &amp; example</summary><div class="learning-detail">' +
        '<p><strong>Working principle.</strong> ' + algorithm.working + '</p>' +
        '<p><strong>Advantages.</strong> ' + algorithm.advantages + '</p>' +
        '<p><strong>Disadvantages.</strong> ' + algorithm.disadvantages + '</p>' +
        '<p><strong>Example.</strong> ' + algorithm.example + '</p>' +
        '<p><strong>Example service sequence</strong><span class="example-sequence">' + exampleResult.serviceSequence.join(" → ") + '</span></p>' +
        "</div></details></article>";
    }).join("");
  }

  function renderComparison(results) {
    window.DiskCharts.render(results, byId("comparisonChart"), byId("comparisonTable"));
  }

  function selectResult(result) {
    currentResult = result;
    byId("emptyResult").classList.add("hidden");
    byId("result").classList.remove("hidden");
    byId("totalMovement").textContent = String(result.totalMovement);
    byId("resultAlgorithm").textContent = result.name;
    byId("resultRequests").textContent = String(result.requestsServiced);
    byId("averageMovement").textContent = result.averageMovement.toFixed(2);
    byId("resultInitialHead").textContent = String(result.initialHead);
    byId("resultFinalHead").textContent = String(result.finalHead);
    const netHeadChange = result.finalHead - result.initialHead;
    byId("headChange").textContent = (netHeadChange > 0 ? "+" : "") + netHeadChange + " cylinders";
    const definition = algorithms.definitions.find((item) => item.id === result.id);
    byId("resultExplanation").textContent = definition.definition + " This run starts at cylinder " +
      result.initialHead + ", ends at " + result.finalHead + " (net change " +
      (netHeadChange > 0 ? "+" : "") + netHeadChange + "), and moves " + result.totalMovement + " cylinders.";
    const sequence = byId("sequence");
    sequence.replaceChildren();
    const start = document.createElement("span");
    start.className = "sequence-item start-item";
    start.textContent = currentScenario.head + " START";
    sequence.appendChild(start);
    result.path.forEach((step) => {
      const item = document.createElement("span");
      item.className = "sequence-item";
      if (step.type === "jump") {
        item.classList.add("jump-item");
        item.textContent = step.position + " JUMP";
      } else if (step.type === "boundary") {
        item.classList.add("boundary-item");
        item.textContent = step.position + " EDGE";
      } else {
        item.textContent = String(step.position);
      }
      sequence.appendChild(item);
    });
    const movementRows = byId("movementRows");
    movementRows.replaceChildren();
    result.steps.forEach((step, index) => {
      const row = document.createElement("tr");
      if (step.type === "jump") row.classList.add("jump-row");
      if (step.type === "boundary") row.classList.add("boundary-row");
      const movement = step.type === "service"
        ? "Request service"
        : step.type === "jump" ? "Circular jump" : "Boundary travel";
      [index + 1, step.from + " → " + step.to, movement, step.distance].forEach((value) => {
        row.insertCell().textContent = String(value);
      });
      movementRows.appendChild(row);
    });
    if (!result.steps.length) {
      const row = movementRows.insertRow();
      const cell = row.insertCell();
      cell.colSpan = 4;
      cell.textContent = "No head movements are required.";
    }
    byId("directionIndicator").textContent = currentScenario.direction.toUpperCase();
    animation.setScenario(currentScenario, result);
  }

  function runSimulation(input, silent) {
    currentScenario = {
      queue: input.queue.slice(),
      head: input.head,
      min: input.min,
      max: input.max,
      direction: input.direction
    };
    latestResults = algorithms.compare(input);
    const focus = byId("algorithm").value;
    let selected;
    if (focus === "ALL") {
      const best = Math.min.apply(null, latestResults.map((result) => result.totalMovement));
      selected = latestResults.find((result) => result.totalMovement === best);
    } else {
      const id = focus === "CSCAN" ? "cscan" : focus === "CLOOK" ? "clook" : focus.toLowerCase();
      selected = latestResults.find((result) => result.id === id);
    }
    selectResult(selected);
    renderComparison(latestResults);

    byId("requestCount").textContent = String(input.queue.length).padStart(2, "0");
    const bestMovement = Math.min.apply(null, latestResults.map((result) => result.totalMovement));
    const worstMovement = Math.max.apply(null, latestResults.map((result) => result.totalMovement));
    const bestAlgorithms = latestResults
      .filter((result) => result.totalMovement === bestMovement)
      .map((result) => result.name)
      .join(" / ");
    const worst = latestResults.find((result) => result.totalMovement === worstMovement);
    const best = latestResults.find((result) => result.totalMovement === bestMovement);
    const improvement = worstMovement === 0
      ? 0
      : ((worstMovement - bestMovement) / worstMovement) * 100;
    byId("lowestMovement").textContent = String(bestMovement);
    byId("highestMovement").textContent = String(worstMovement);
    byId("bestAlgorithm").textContent = bestAlgorithms;
    byId("comparisonBest").textContent = best.name + " · " + bestMovement;
    byId("comparisonWorst").textContent = worst.name + " · " + worstMovement;
    byId("movementDifference").textContent = (worstMovement - bestMovement) + " cylinders";
    byId("movementImprovement").textContent = improvement.toFixed(1) + "%";
    byId("recentHeadline").textContent = "Run complete · " + selected.name;
    byId("recentQueue").textContent = "Queue [" + input.queue.join(", ") + "] · head " + input.head + " · " + input.direction + " · " + input.queue.length + " requests";
    byId("recentSelected").textContent = selected.name;
    byId("recentMovement").textContent = selected.totalMovement + " cylinders";
    byId("recentBest").textContent = bestAlgorithms + " · " + bestMovement;
    byId("error").textContent = silent ? "" : "Simulation complete. All algorithms used the same unchanged request queue.";
    byId("error").classList.toggle("success", !silent);
    if (!silent) showToast("Simulation complete — " + selected.name + " selected.", false);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    byId("error").classList.remove("success");
    try {
      runSimulation(readInput());
    } catch (error) {
      byId("error").textContent = error.message;
      showToast(error.message, true);
    }
  });

  byId("loadExample").addEventListener("click", () => {
    byId("queue").value = "98, 183, 37, 122, 14, 124, 65, 67";
    byId("head").value = "53";
    byId("minimum").value = "0";
    byId("maximum").value = "199";
    byId("direction").value = "right";
    byId("algorithm").value = "ALL";
    byId("error").textContent = "Example loaded. Run the simulation to calculate results.";
  });

  byId("resetInputs").addEventListener("click", () => {
    byId("queue").value = "98, 183, 37, 122, 14, 124, 65, 67";
    byId("head").value = "53";
    byId("minimum").value = "0";
    byId("maximum").value = "199";
    byId("direction").value = "right";
    byId("algorithm").value = "ALL";
    byId("error").classList.remove("success");
    try {
      runSimulation(readInput(), true);
      showToast("Inputs reset to the sample configuration.", false);
    } catch (error) {
      byId("error").textContent = error.message;
      showToast(error.message, true);
    }
  });

  byId("compareBtn").addEventListener("click", () => {
    byId("error").classList.remove("success");
    byId("algorithm").value = "ALL";
    try { runSimulation(readInput()); }
    catch (error) { byId("error").textContent = error.message; showToast(error.message, true); }
  });

  function handleDownloadPdf() {
    try {
      const input = readInput();
      runSimulation(input, true);
      window.DiskReport.generatePDF(currentScenario, currentResult, byId("algorithm").value);
      showToast("Full PDF report downloaded with all 6 algorithms and trajectory graphs.", false);
    } catch (error) {
      byId("error").textContent = error.message;
      showToast(error.message, true);
    }
  }

  byId("downloadPdfBtn").addEventListener("click", handleDownloadPdf);
  byId("comparePdfBtn").addEventListener("click", handleDownloadPdf);
  window.addEventListener("resize", () => {
    if (currentScenario && currentResult) {
      animation.updateAnimation();
    }
  });

  function setPlayButton(isPlaying) {
    const button = byId("playBtn");
    button.setAttribute("aria-label", isPlaying ? "Pause animation" : "Play or resume animation");
    button.title = isPlaying ? "Pause" : "Play or resume";
    button.innerHTML = '<i data-lucide="' + (isPlaying ? "pause" : "play") + '"></i>';
    if (window.lucide) window.lucide.createIcons();
  }

  byId("playBtn").addEventListener("click", () => {
    if (animation.animationTimer !== null) {
      animation.pause();
      setPlayButton(false);
    } else {
      animation.play();
      setPlayButton(animation.animationTimer !== null);
    }
  });
  byId("pauseBtn").addEventListener("click", () => { animation.pause(); setPlayButton(false); });
  byId("nextBtn").addEventListener("click", () => { animation.next(); setPlayButton(false); });
  byId("prevBtn").addEventListener("click", () => { animation.previous(); setPlayButton(false); });
  byId("resetBtn").addEventListener("click", () => { animation.reset(); setPlayButton(false); });
  byId("speed").addEventListener("change", () => {
    animation.setSpeed();
    setPlayButton(animation.animationTimer !== null);
  });
  byId("menuToggle").addEventListener("click", () => byId("sidebar").classList.toggle("open"));

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
      byId("breadcrumbTitle").textContent = link.textContent.trim();
      byId("sidebar").classList.remove("open");
    });
  });

  const themeToggle = byId("themeToggle");
  function syncThemeUI(theme) {
    const isLight = theme === "light";
    document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", isLight ? "#f3f6fb" : "#090d18");
    if (themeToggle) {
      themeToggle.setAttribute("aria-label", isLight ? "Switch to dark mode" : "Switch to light mode");
      themeToggle.title = isLight ? "Switch to Dark Mode" : "Switch to Light Mode";
      themeToggle.innerHTML = '<i data-lucide="' + (isLight ? "moon" : "sun") + '"></i><span>' + (isLight ? "Dark" : "Light") + "</span>";
    }
    if (window.lucide) window.lucide.createIcons();
  }

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      const next = current === "light" ? "dark" : "light";
      try { window.localStorage.setItem("disklab-theme", next); } catch (e) {}
      syncThemeUI(next);
      if (latestResults.length) renderComparison(latestResults);
      if (currentScenario && currentResult) animation.updateAnimation();
    });
  }

  syncThemeUI(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  renderLearning();
  if (window.lucide) window.lucide.createIcons();
  try {
    runSimulation(readInput(), true);
  } catch (error) {
    byId("error").textContent = error.message;
  }
})();
