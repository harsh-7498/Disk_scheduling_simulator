(function (global) {
  "use strict";

  let chart = null;
  const colors = {
    FCFS: "#a48bff",
    SSTF: "#51d9eb",
    SCAN: "#f5ad74",
    "C-SCAN": "#7fbcff",
    LOOK: "#f18fc9",
    "C-LOOK": "#67ddb2"
  };

  function displayChart(results, canvas) {
    if (!global.Chart || !canvas || !results.length) return;
    const best = Math.min.apply(null, results.map((result) => result.totalMovement));
    const dataColors = results.map((result) => result.totalMovement === best ? "#67ddb2" : colors[result.name]);
    if (chart) chart.destroy();
    chart = new global.Chart(canvas, {
      type: "bar",
      data: {
        labels: results.map((result) => result.name),
        datasets: [{
          label: "Total Head Movement",
          data: results.map((result) => result.totalMovement),
          backgroundColor: dataColors.map((color) => color + "b8"),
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
            backgroundColor: "#151e30",
            borderColor: "rgba(159,178,215,.18)",
            borderWidth: 1,
            titleColor: "#edf2ff",
            bodyColor: "#b5c1d5",
            padding: 10,
            displayColors: false,
            callbacks: { label: (context) => context.parsed.y + " cylinders" }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { color: "#a3afc2", font: { family: "DM Mono", size: 10 } }
          },
          y: {
            beginAtZero: true,
            border: { display: false, dash: [3, 5] },
            grid: { color: "rgba(159,178,215,.09)", drawTicks: false },
            ticks: { color: "#a3afc2", padding: 8, precision: 0, font: { family: "DM Mono", size: 9 } },
            title: {
              display: true,
              text: "Total Cylinders Moved",
              color: "#a3afc2",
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

  function render(results, canvas, table) {
    displayChart(results, canvas);
    displayTable(results, table);
  }

  global.DiskCharts = { render, displayChart, displayTable };
})(window);
