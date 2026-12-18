(function (global) {
  "use strict";

  const STANDARD_ORDER = ["fcfs", "sstf", "scan", "cscan", "look", "clook"];

  function drawSectionHeader(doc, title, subtitle, y, margin, contentWidth) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(title, margin, y);
    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(subtitle, margin, y + 4.5);
    }
    doc.setDrawColor(219, 227, 239);
    doc.setLineWidth(0.3);
    doc.line(margin, y + (subtitle ? 7 : 3), margin + contentWidth, y + (subtitle ? 7 : 3));
    return y + (subtitle ? 11 : 7);
  }

  function formatSequenceText(result) {
    const parts = [result.initialHead + " (START)"];
    result.path.forEach((step) => {
      if (step.type === "jump") parts.push(step.position + " (JUMP)");
      else if (step.type === "boundary") parts.push(step.position + " (EDGE)");
      else parts.push(String(step.position));
    });
    return parts.join(" -> ");
  }

  function orderResults(allResults, focusCode) {
    const byId = new Map(allResults.map((item) => [item.id, item]));
    const ordered = STANDARD_ORDER.map((id) => byId.get(id)).filter(Boolean);
    if (focusCode && focusCode !== "ALL") {
      const focusId = focusCode === "CSCAN" ? "cscan" : focusCode === "CLOOK" ? "clook" : focusCode.toLowerCase();
      const idx = ordered.findIndex((item) => item.id === focusId);
      if (idx > 0) {
        const [chosen] = ordered.splice(idx, 1);
        ordered.unshift(chosen);
      }
    }
    return ordered;
  }

  function addPageFooters(doc, margin, pageWidth, pageHeight) {
    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.25);
      doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text("DiskLab | Operating Systems Disk Scheduling Simulator Report", margin, pageHeight - 7.5);
      doc.text("Page " + page + " of " + totalPages, pageWidth - margin, pageHeight - 7.5, { align: "right" });
    }
  }

  function generatePDF(scenario, selectedResult, focusCode) {
    const JsPDF = (global.jspdf && global.jspdf.jsPDF) || global.jsPDF;
    if (!JsPDF) {
      throw new Error("PDF generator library is not loaded yet. Please refresh and try again.");
    }
    if (!scenario || !Array.isArray(scenario.queue) || !scenario.queue.length) {
      throw new Error("Run a simulation with a valid request queue before generating a PDF report.");
    }

    const algorithms = global.DiskAlgorithms;
    const charts = global.DiskCharts;
    const allResults = algorithms.compare(scenario);
    const ranked = allResults.slice().sort((a, b) => a.totalMovement - b.totalMovement);
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    const saved = worst.totalMovement - best.totalMovement;
    const improvement = worst.totalMovement === 0 ? 0 : (saved / worst.totalMovement) * 100;
    const activeSelected = selectedResult || best;
    const orderedAlgorithms = orderResults(allResults, focusCode);

    const doc = new JsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 14;
    const contentWidth = pageWidth - margin * 2;
    const bottomLimit = pageHeight - 16;

    // --- PAGE 1: EXECUTIVE SUMMARY & COMPARISON ---
    // Top Header Banner
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(margin, 12, contentWidth, 24, 2.5, 2.5, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text("DiskLab - Disk Scheduling Simulation Report", margin + 5, 21.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(203, 213, 225);
    const generatedAt = new Date().toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
    const focusLabel = focusCode && focusCode !== "ALL"
      ? "Selected Algorithm: " + activeSelected.name + " (with full 6-algorithm breakdown)"
      : "Mode: Compare All 6 Scheduling Algorithms";
    doc.text(focusLabel + "   |   Generated: " + generatedAt, margin + 5, 29.5);

    let y = 43;

    // Input Parameters Card
    y = drawSectionHeader(doc, "1. Input Configuration", "Disk geometry and request queue used across every algorithm", y, margin, contentWidth);

    const queueString = scenario.queue.join(", ");
    doc.setFont("courier", "normal");
    doc.setFontSize(8.5);
    const wrappedQueue = doc.splitTextToSize("Queue [" + scenario.queue.length + " requests]: " + queueString, contentWidth - 8);
    const inputBoxHeight = 14 + wrappedQueue.length * 4;

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(219, 227, 239);
    doc.roundedRect(margin, y, contentWidth, inputBoxHeight, 2, 2, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text("Initial Head: " + scenario.head, margin + 4, y + 6);
    doc.text("Cylinder Range: " + scenario.min + " - " + scenario.max, margin + 46, y + 6);
    doc.text("Initial Direction: " + scenario.direction.toUpperCase(), margin + 104, y + 6);
    doc.text("Focused Run: " + activeSelected.name, margin + 148, y + 6);

    doc.setFont("courier", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    doc.text(wrappedQueue, margin + 4, y + 12);

    y += inputBoxHeight + 6;

    // Key Summary Strip (4 metric cards)
    const cardGap = 3;
    const cardW = (contentWidth - cardGap * 3) / 4;
    const cards = [
      { label: "BEST ALGORITHM", value: best.name, sub: best.totalMovement + " cylinders", accent: [16, 185, 129] },
      { label: "WORST ALGORITHM", value: worst.name, sub: worst.totalMovement + " cylinders", accent: [234, 88, 12] },
      { label: "MOVEMENT SAVED", value: saved + " cyl", sub: improvement.toFixed(1) + "% vs. worst", accent: [2, 132, 199] },
      { label: "SELECTED RUN", value: activeSelected.name, sub: activeSelected.totalMovement + " cylinders", accent: [99, 102, 241] }
    ];
    cards.forEach((card, idx) => {
      const cx = margin + idx * (cardW + cardGap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(219, 227, 239);
      doc.roundedRect(cx, y, cardW, 17, 1.8, 1.8, "FD");
      doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
      doc.rect(cx, y, cardW, 1.4, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text(card.label, cx + 3, y + 5.5);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(card.value, cx + 3, y + 10.8);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105);
      doc.text(card.sub, cx + 3, y + 14.8);
    });

    y += 24;

    // Comparison Bar Chart
    y = drawSectionHeader(doc, "2. All-Algorithm Performance Comparison", "Total head movement in cylinders across all six disk scheduling policies", y, margin, contentWidth);
    const chartImg = charts.drawComparisonImage(allResults, activeSelected.id, { width: 760, height: 245, dpr: 2 });
    const chartH = (245 / 760) * contentWidth;
    doc.addImage(chartImg, "PNG", margin, y, contentWidth, chartH);
    y += chartH + 6;

    // Comparison Table
    const colWidths = [14, 34, 34, 32, 22, 22, 24];
    const headers = ["Rank", "Algorithm", "Total Movement", "Avg / Request", "Requests", "Final Head", "Net Change"];
    const drawCompareRow = (rowVals, rowY, opts) => {
      const h = 6.5;
      if (opts && opts.header) {
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, rowY, contentWidth, h, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
      } else {
        if (opts && opts.highlight) {
          doc.setFillColor(236, 253, 245);
          doc.rect(margin, rowY, contentWidth, h, "F");
        } else if (opts && opts.selected) {
          doc.setFillColor(238, 242, 255);
          doc.rect(margin, rowY, contentWidth, h, "F");
        }
        doc.setFont("helvetica", opts && (opts.highlight || opts.selected) ? "bold" : "normal");
        doc.setFontSize(8);
        doc.setTextColor(30, 41, 59);
      }
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, rowY, contentWidth, h, "S");
      let x = margin + 2.5;
      rowVals.forEach((val, i) => {
        doc.text(String(val), x, rowY + 4.4);
        x += colWidths[i];
      });
      return rowY + h;
    };

    y = drawCompareRow(headers, y, { header: true });
    ranked.forEach((item, index) => {
      const net = item.finalHead - item.initialHead;
      const netLabel = (net > 0 ? "+" : "") + net;
      const tag = item.id === activeSelected.id ? " *" : "";
      y = drawCompareRow([
        "#" + (index + 1),
        item.name + tag,
        item.totalMovement + " cyl",
        item.averageMovement.toFixed(2) + " cyl",
        item.requestsServiced,
        item.finalHead,
        netLabel + " cyl"
      ], y, {
        highlight: item.totalMovement === best.totalMovement,
        selected: item.id === activeSelected.id
      });
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text("* Indicates the algorithm selected in the simulator. Green highlight indicates lowest head movement.", margin, y + 4.5);

    // --- INDIVIDUAL ALGORITHM PAGES (TRAJECTORY GRAPH + STEP TABLE) ---
    orderedAlgorithms.forEach((result, algoIndex) => {
      const def = algorithms.definitions.find((d) => d.id === result.id);
      const trajectoryCanvas = document.createElement("canvas");
      const trajCanvasW = 760;
      const nodesCount = 1 + result.path.length;
      const trajCanvasH = Math.max(210, Math.min(390, 72 + nodesCount * 22));
      charts.drawTrajectory(trajectoryCanvas, scenario, result, {
        theme: "light",
        width: trajCanvasW,
        height: trajCanvasH,
        dpr: 2,
        offscreen: true
      });
      const trajImg = trajectoryCanvas.toDataURL("image/png");
      const trajPdfH = (trajCanvasH / trajCanvasW) * contentWidth;

      const seqText = formatSequenceText(result);
      doc.setFont("courier", "normal");
      doc.setFontSize(8);
      const wrappedSeq = doc.splitTextToSize(seqText, contentWidth - 6);
      const seqBoxH = 7 + wrappedSeq.length * 3.8;

      const neededForIntroAndGraph = 28 + seqBoxH + trajPdfH + 22;
      if (algoIndex === 0 || y + neededForIntroAndGraph > bottomLimit) {
        doc.addPage();
        y = 14;
      } else {
        y += 8;
      }

      // Section Title Banner for Algorithm
      const isSelected = result.id === activeSelected.id;
      const isBest = result.totalMovement === best.totalMovement;
      const badges = [];
      if (isSelected) badges.push("SELECTED");
      if (isBest) badges.push("BEST");
      const badgeSuffix = badges.length ? "  [" + badges.join(" | ") + "]" : "";

      doc.setFillColor(isSelected ? 49 : 30, isSelected ? 46 : 41, isSelected ? 129 : 59);
      doc.roundedRect(margin, y, contentWidth, 9.5, 1.8, 1.8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(255, 255, 255);
      doc.text("3." + (algoIndex + 1) + "  " + result.name + " - " + (def ? def.fullName : result.name) + badgeSuffix, margin + 3.5, y + 6.2);
      doc.text("Total: " + result.totalMovement + " cyl", pageWidth - margin - 3.5, y + 6.2, { align: "right" });
      y += 12;

      // Metrics Strip
      const net = result.finalHead - result.initialHead;
      const netStr = (net > 0 ? "+" : "") + net + " cyl";
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(219, 227, 239);
      doc.roundedRect(margin, y, contentWidth, 9, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text("Total Movement: " + result.totalMovement + " cyl", margin + 3, y + 5.8);
      doc.text("Avg / Request: " + result.averageMovement.toFixed(2) + " cyl", margin + 52, y + 5.8);
      doc.text("Serviced: " + result.requestsServiced, margin + 102, y + 5.8);
      doc.text("Head: " + result.initialHead + " -> " + result.finalHead + " (" + netStr + ")", margin + 132, y + 5.8);
      y += 12;

      // Service Sequence
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(219, 227, 239);
      doc.roundedRect(margin, y, contentWidth, seqBoxH, 1.5, 1.5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(100, 116, 139);
      doc.text("HEAD MOVEMENT SEQUENCE:", margin + 3, y + 4.3);
      doc.setFont("courier", "normal");
      doc.setFontSize(8);
      doc.setTextColor(15, 23, 42);
      doc.text(wrappedSeq, margin + 3, y + 8.5);
      y += seqBoxH + 4;

      // Seek Trajectory Graph ("Real Solution Moving Graph")
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(51, 65, 85);
      doc.text("Head Movement Trajectory Diagram (Cylinder Position vs. Step)", margin, y + 3);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text("Orange: Start | Green: Serviced Request | Blue: Disk Boundary | Purple Dashed: Circular Jump", pageWidth - margin, y + 3, { align: "right" });
      y += 5;

      doc.addImage(trajImg, "PNG", margin, y, contentWidth, trajPdfH);
      y += trajPdfH + 4;

      // Step-by-Step Calculation Table
      const stepCols = [16, 48, 72, 46];
      const drawStepHeader = (sy) => {
        doc.setFillColor(241, 245, 249);
        doc.setDrawColor(219, 227, 239);
        doc.rect(margin, sy, contentWidth, 6, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        doc.setTextColor(51, 65, 85);
        const hLabels = ["Step #", "Head Move (From -> To)", "Operation Type", "Distance (|To - From|)"];
        let hx = margin + 3;
        hLabels.forEach((lbl, i) => {
          if (i === 3) {
            doc.text(lbl, margin + contentWidth - 3, sy + 4.1, { align: "right" });
          } else {
            doc.text(lbl, hx, sy + 4.1);
          }
          hx += stepCols[i];
        });
        return sy + 6;
      };

      if (y + 14 > bottomLimit) {
        doc.addPage();
        y = 14;
      }
      y = drawStepHeader(y);

      if (!result.steps.length) {
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentWidth, 6, "S");
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.8);
        doc.setTextColor(71, 85, 105);
        doc.text("No head movements required for this input.", margin + 3, y + 4.1);
        y += 6;
      } else {
        result.steps.forEach((step, sIdx) => {
          if (y + 6 > bottomLimit) {
            doc.addPage();
            y = 14;
            y = drawStepHeader(y);
          }
          if (sIdx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(margin, y, contentWidth, 5.6, "F");
          }
          doc.setDrawColor(226, 232, 240);
          doc.rect(margin, y, contentWidth, 5.6, "S");
          doc.setFont("courier", "normal");
          doc.setFontSize(7.8);
          doc.setTextColor(30, 41, 59);
          doc.text(String(sIdx + 1), margin + 3, y + 3.9);
          doc.text(step.from + " -> " + step.to, margin + stepCols[0] + 3, y + 3.9);

          doc.setFont("helvetica", "normal");
          const opText = step.type === "service"
            ? "Request service"
            : step.type === "jump" ? "Circular jump (non-servicing)" : "Boundary travel";
          if (step.type === "jump") doc.setTextColor(109, 40, 217);
          else if (step.type === "boundary") doc.setTextColor(37, 99, 235);
          else doc.setTextColor(30, 41, 59);
          doc.text(opText, margin + stepCols[0] + stepCols[1] + 3, y + 3.9);

          doc.setFont("courier", "bold");
          doc.setTextColor(15, 23, 42);
          doc.text(step.distance + " cyl", margin + contentWidth - 3, y + 3.9, { align: "right" });
          y += 5.6;
        });

        // Total Summary Row
        if (y + 6.5 > bottomLimit) {
          doc.addPage();
          y = 14;
        }
        doc.setFillColor(238, 242, 255);
        doc.setDrawColor(199, 210, 254);
        doc.rect(margin, y, contentWidth, 6.2, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(30, 27, 75);
        doc.text("Total Head Movement (" + result.name + ")", margin + 3, y + 4.3);
        doc.setFont("courier", "bold");
        doc.text(result.totalMovement + " cylinders", margin + contentWidth - 3, y + 4.3, { align: "right" });
        y += 7.5;
      }
    });

    addPageFooters(doc, margin, pageWidth, pageHeight);

    const safeAlgo = activeSelected.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
    const stamp = new Date().toISOString().slice(0, 10);
    doc.save("DiskLab_Report_" + safeAlgo + "_" + stamp + ".pdf");
  }

  global.DiskReport = { generatePDF };
})(window);
