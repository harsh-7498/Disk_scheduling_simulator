(function (global) {
  "use strict";

  let chart = null;
  const darkColors = {
    FCFS: "#a48bff",
    SSTF: "#51d9eb",
    SCAN: "#f5ad74",
    "C-SCAN": "#7fbcff",
    LOOK: "#f18fc9",
    "C-LOOK": "#67ddb2"
  };
  const lightColors = {
    FCFS: "#6d4aff",
    SSTF: "#0284c7",
    SCAN: "#d97706",
    "C-SCAN": "#2563eb",
    LOOK: "#db2777",
    "C-LOOK": "#059669"
  };

  function displayChart(results, canvas) {
    if (!global.Chart || !canvas || !results.length) return;
    const isLight = global.document && global.document.documentElement.getAttribute("data-theme") === "light";
    const palette = isLight ? lightColors : darkColors;
    const bestColor = isLight ? "#059669" : "#67ddb2";
    const tickColor = isLight ? "#475569" : "#a3afc2";
    const gridColor = isLight ? "rgba(15,23,42,.08)" : "rgba(159,178,215,.09)";
    const best = Math.min.apply(null, results.map((result) => result.totalMovement));
    const dataColors = results.map((result) => result.totalMovement === best ? bestColor : palette[result.name]);
    if (chart) chart.destroy();
    chart = new global.Chart(canvas, {
      type: "bar",
      data: {
        labels: results.map((result) => result.name),
        datasets: [{
          label: "Total Head Movement",
          data: results.map((result) => result.totalMovement),
          backgroundColor: dataColors.map((color) => color + (isLight ? "d0" : "b8")),
          borderColor: dataColors,
          borderWidth: 1,
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 38
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 450 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: isLight ? "#ffffff" : "#151e30",
            borderColor: isLight ? "rgba(15,23,42,.14)" : "rgba(159,178,215,.18)",
            borderWidth: 1,
            titleColor: isLight ? "#0f172a" : "#edf2ff",
            bodyColor: isLight ? "#334155" : "#b5c1d5",
            padding: 10,
            displayColors: false,
            callbacks: { label: (context) => context.parsed.y + " cylinders" }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: tickColor, font: { family: "DM Mono", size: 10 } }
          },
          y: {
            beginAtZero: true,
            border: { display: false, dash: [3, 5] },
            grid: { color: gridColor, drawTicks: false },
            ticks: { color: tickColor, padding: 8, precision: 0, font: { family: "DM Mono", size: 9 } },
            title: {
              display: true,
              text: "Total Cylinders Moved",
              color: tickColor,
              font: { family: "DM Sans", size: 10 }
            }
          }
        }
      }
    });
  }

  function displayTable(results, table) {
    if (!table) return;
    table.replaceChildren();
    const sorted = results.slice().sort((a, b) => a.totalMovement - b.totalMovement);
    if (!sorted.length) {
      const row = table.insertRow();
      const cell = row.insertCell();
      cell.colSpan = 5;
      cell.textContent = "Run a simulation to see results.";
      return;
    }

    const best = sorted[0].totalMovement;
    sorted.forEach((result, index) => {
      const row = table.insertRow();
      if (result.totalMovement === best) row.classList.add("best-row");
      const serviced = result.path
        ? result.path.filter((step) => step.type === "request").length
        : result.requestsServiced;
      [
        index + 1,
        result.name,
        result.totalMovement,
        result.averageMovement.toFixed(2),
        serviced
      ].forEach((value) => {
        row.insertCell().textContent = String(value);
      });
    });
  }

  function drawArrowHead(ctx, x1, y1, x2, y2, size) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 14) return;
    const angle = Math.atan2(dy, dx);
    const t = 0.58;
    const ax = x1 + dx * t;
    const ay = y1 + dy * t;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(size * 0.65, 0);
    ctx.lineTo(-size * 0.6, -size * 0.45);
    ctx.lineTo(-size * 0.35, 0);
    ctx.lineTo(-size * 0.6, size * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTrajectory(canvas, input, result, options) {
    if (!canvas || !input || !result) return;
    const opts = options || {};
    const theme = opts.theme === "light" ? "light" : "dark";
    const dpr = opts.dpr || (global.devicePixelRatio ? Math.max(2, global.devicePixelRatio) : 2);
    const width = opts.width || canvas.clientWidth || 760;
    const nodes = [
      { position: result.initialHead, type: "start" },
      ...result.path.map((step) => ({ position: step.position, type: step.type || "request" }))
    ];
    const minHeight = opts.height || Math.max(220, Math.min(440, 74 + nodes.length * 24));
    const height = opts.height || minHeight;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (!opts.offscreen) {
      canvas.style.height = height + "px";
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const palette = theme === "light"
      ? {
          bg: "#ffffff",
          border: "#dbe3ef",
          grid: "#e6ecf5",
          guide: "#e2e8f0",
          axis: "#334155",
          text: "#0f172a",
          muted: "#64748b",
          line: "#0284c7",
          boundaryLine: "#3b82f6",
          jumpLine: "#7c3aed",
          faintLine: "rgba(100, 116, 139, 0.25)",
          startDot: "#ea580c",
          reqDot: "#059669",
          boundaryDot: "#2563eb",
          jumpDot: "#7c3aed",
          activeRing: "rgba(2, 132, 199, 0.28)",
          labelBg: "rgba(255, 255, 255, 0.9)"
        }
      : {
          bg: "#0b111e",
          border: "rgba(159, 178, 215, 0.14)",
          grid: "rgba(159, 178, 215, 0.08)",
          guide: "rgba(159, 178, 215, 0.12)",
          axis: "rgba(159, 178, 215, 0.45)",
          text: "#edf2ff",
          muted: "#8f9bb0",
          line: "#51d9eb",
          boundaryLine: "#7fbcff",
          jumpLine: "#a48bff",
          faintLine: "rgba(159, 178, 215, 0.22)",
          startDot: "#f5ad74",
          reqDot: "#67ddb2",
          boundaryDot: "#7fbcff",
          jumpDot: "#a48bff",
          activeRing: "rgba(81, 217, 235, 0.28)",
          labelBg: "rgba(11, 17, 30, 0.88)"
        };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    if (theme === "light") {
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, width - 1, height - 1);
    }

    const padLeft = 44;
    const padRight = 28;
    const padTop = 44;
    const padBottom = 22;
    const plotW = Math.max(120, width - padLeft - padRight);
    const plotH = Math.max(80, height - padTop - padBottom);
    const span = input.max - input.min;
    const xOf = (cyl) => padLeft + (span === 0 ? plotW / 2 : ((cyl - input.min) / span) * plotW);
    const stepCount = Math.max(1, nodes.length - 1);
    const yOf = (idx) => nodes.length === 1 ? padTop + plotH / 2 : padTop + (idx / stepCount) * plotH;

    // Collect key cylinders for top axis ticks
    const keyPositionsSet = new Set([input.min, input.max, input.head]);
    result.path.forEach((step) => keyPositionsSet.add(step.position));
    const keyPositions = Array.from(keyPositionsSet).sort((a, b) => a - b);

    // Draw vertical guide lines for key positions
    ctx.save();
    ctx.strokeStyle = palette.guide;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    keyPositions.forEach((cyl) => {
      const x = xOf(cyl);
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();
    });
    ctx.restore();

    // Draw horizontal step guide lines + step labels
    ctx.font = "500 9px 'DM Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    nodes.forEach((_, idx) => {
      const y = yOf(idx);
      ctx.strokeStyle = palette.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.fillText("S" + idx, padLeft - 8, y);
    });

    // Draw top axis line & ticks
    ctx.strokeStyle = palette.axis;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft + plotW, padTop);
    ctx.stroke();

    ctx.font = "600 9px 'DM Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    let lastLabelXRow0 = -Infinity;
    let lastLabelXRow1 = -Infinity;
    keyPositions.forEach((cyl) => {
      const x = xOf(cyl);
      ctx.strokeStyle = palette.axis;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, padTop - 4);
      ctx.lineTo(x, padTop + 4);
      ctx.stroke();

      const text = String(cyl);
      const minGap = 24;
      let labelY = padTop - 7;
      if (x - lastLabelXRow0 >= minGap) {
        lastLabelXRow0 = x;
      } else if (x - lastLabelXRow1 >= minGap) {
        labelY = padTop - 19;
        lastLabelXRow1 = x;
      } else if (cyl === input.min || cyl === input.max || cyl === input.head) {
        labelY = padTop - 19;
        lastLabelXRow1 = x;
      } else {
        return;
      }

      ctx.fillStyle = cyl === input.head ? palette.startDot : palette.text;
      ctx.fillText(text, x, labelY);
    });

    const activeStep = typeof opts.activeStep === "number" ? opts.activeStep : nodes.length - 1;

    // Draw path segments
    for (let i = 1; i < nodes.length; i += 1) {
      const prev = nodes[i - 1];
      const curr = nodes[i];
      const x1 = xOf(prev.position);
      const y1 = yOf(i - 1);
      const x2 = xOf(curr.position);
      const y2 = yOf(i);
      const isActive = i <= activeStep;

      ctx.save();
      if (!isActive) {
        ctx.strokeStyle = palette.faintLine;
        ctx.fillStyle = palette.faintLine;
        ctx.lineWidth = 1.4;
        if (curr.type === "jump") ctx.setLineDash([4, 4]);
      } else if (curr.type === "jump") {
        ctx.strokeStyle = palette.jumpLine;
        ctx.fillStyle = palette.jumpLine;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
      } else if (curr.type === "boundary") {
        ctx.strokeStyle = palette.boundaryLine;
        ctx.fillStyle = palette.boundaryLine;
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = palette.line;
        ctx.fillStyle = palette.line;
        ctx.lineWidth = 2.2;
      }

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (isActive) {
        drawArrowHead(ctx, x1, y1, x2, y2, 7.5);
      }
      ctx.restore();
    }

    // Draw node points and cylinder callout labels
    ctx.font = "600 9px 'DM Mono', monospace";
    nodes.forEach((node, idx) => {
      const x = xOf(node.position);
      const y = yOf(idx);
      const isReached = idx <= activeStep;
      const isCurrent = idx === activeStep && typeof opts.activeStep === "number";

      if (isCurrent) {
        ctx.beginPath();
        ctx.arc(x, y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = palette.activeRing;
        ctx.fill();
      }

      let color = palette.reqDot;
      if (node.type === "start") color = palette.startDot;
      else if (node.type === "boundary") color = palette.boundaryDot;
      else if (node.type === "jump") color = palette.jumpDot;

      ctx.save();
      if (!isReached) ctx.globalAlpha = 0.28;

      if (node.type === "boundary") {
        ctx.fillStyle = color;
        ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
      } else if (node.type === "jump") {
        ctx.translate(x, y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = color;
        ctx.fillRect(-3.5, -3.5, 7, 7);
      } else {
        ctx.beginPath();
        ctx.arc(x, y, node.type === "start" ? 4.5 : 3.8, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = palette.bg;
        ctx.stroke();
      }
      ctx.restore();

      // Label near point
      const suffix = node.type === "start" ? " (Start)" : node.type === "boundary" ? " (Edge)" : node.type === "jump" ? " (Jump)" : "";
      const label = node.position + suffix;
      const labelW = ctx.measureText(label).width + 6;
      const placeLeft = x + 9 + labelW > width - 6;
      const tx = placeLeft ? x - 8 : x + 8;

      ctx.save();
      if (!isReached) ctx.globalAlpha = 0.35;
      ctx.textAlign = placeLeft ? "right" : "left";
      ctx.textBaseline = "middle";
      const rx = placeLeft ? tx - labelW + 3 : tx - 3;
      ctx.fillStyle = palette.labelBg;
      ctx.fillRect(rx, y - 6.5, labelW, 13);
      ctx.fillStyle = node.type === "start" ? palette.startDot : node.type === "jump" ? palette.jumpDot : palette.text;
      ctx.fillText(label, tx, y);
      ctx.restore();
    });
  }

  function drawComparisonImage(results, selectedId, options) {
    const opts = options || {};
    const width = opts.width || 760;
    const height = opts.height || 260;
    const dpr = opts.dpr || 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#dbe3ef";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    const ordered = results.slice().sort((a, b) => a.totalMovement - b.totalMovement);
    const bestVal = ordered.length ? ordered[0].totalMovement : 0;
    const maxVal = Math.max(10, ...ordered.map((r) => r.totalMovement));

    const padLeft = 56;
    const padRight = 24;
    const padTop = 32;
    const padBottom = 42;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    // Horizontal gridlines
    const ticks = 4;
    ctx.font = "500 9.5px 'DM Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let i = 0; i <= ticks; i += 1) {
      const val = Math.round((maxVal * i) / ticks);
      const y = padTop + plotH - (i / ticks) * plotH;
      ctx.strokeStyle = "#e6ecf5";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.fillStyle = "#64748b";
      ctx.fillText(String(val), padLeft - 8, y);
    }

    // Bars
    const slotW = plotW / Math.max(1, ordered.length);
    const barW = Math.min(54, slotW * 0.54);
    ordered.forEach((item, index) => {
      const cx = padLeft + slotW * (index + 0.5);
      const barH = maxVal === 0 ? 0 : (item.totalMovement / maxVal) * plotH;
      const x = cx - barW / 2;
      const y = padTop + plotH - barH;
      const isBest = item.totalMovement === bestVal;
      const isSelected = item.id === selectedId;

      ctx.fillStyle = isBest ? "#10b981" : isSelected ? "#6366f1" : "#38bdf8";
      ctx.beginPath();
      const r = Math.min(5, barH);
      ctx.moveTo(x, y + r);
      ctx.arcTo(x, y, x + r, y, r);
      ctx.arcTo(x + barW, y, x + barW, y + r, r);
      ctx.lineTo(x + barW, padTop + plotH);
      ctx.lineTo(x, padTop + plotH);
      ctx.closePath();
      ctx.fill();

      // Value above bar
      ctx.font = "700 10px 'DM Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#0f172a";
      ctx.fillText(String(item.totalMovement), cx, y - 4);

      // Algorithm name below bar
      ctx.font = "700 10.5px 'DM Sans', sans-serif";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#1e293b";
      ctx.fillText(item.name, cx, padTop + plotH + 8);

      const tag = isBest && isSelected ? "Best · Selected" : isBest ? "Best" : isSelected ? "Selected" : "";
      if (tag) {
        ctx.font = "600 8.5px 'DM Sans', sans-serif";
        ctx.fillStyle = isBest ? "#059669" : "#4f46e5";
        ctx.fillText(tag, cx, padTop + plotH + 22);
      }
    });

    // Y-axis baseline
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop + plotH);
    ctx.lineTo(padLeft + plotW, padTop + plotH);
    ctx.stroke();

    return canvas.toDataURL("image/png");
  }

  function render(results, canvas, table) {
    displayChart(results, canvas);
    displayTable(results, table);
  }

  global.DiskCharts = {
    render,
    displayChart,
    displayTable,
    drawTrajectory,
    drawComparisonImage
  };
})(window);
