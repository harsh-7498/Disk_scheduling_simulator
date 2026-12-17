# Disk Scheduling Simulator

DiskLab is an interactive, browser-based Operating Systems learning tool for exploring disk I/O scheduling. Configure a request queue and disk geometry, run one algorithm or compare all six, and follow the actual head path through an animated disk track.

## Objectives

- Demonstrate how disk schedulers order pending cylinder requests.
- Calculate total head movement and average movement from each algorithm's actual path.
- Compare service order, boundary travel, and circular jumps.
- Provide a visual, student-friendly aid for Operating Systems coursework and viva preparation.

## Features

- Responsive dark dashboard with section navigation and live simulation statistics.
- Six algorithms: FCFS, SSTF, SCAN, C-SCAN, LOOK, and C-LOOK.
- Reset Inputs restores the sample configuration and recalculates the dashboard.
- Validation for empty or malformed queues, unsafe numbers, invalid disk ranges, and out-of-range cylinders.
- Repeated cylinder values are allowed and treated as separate queued I/O requests; every occurrence is serviced and counted.
- Animated track with cylinder ticks, request markers, serviced markers, movement path, direction, current step, and distance to the next position.
- Play, pause, resume, next, previous, reset, and speed controls.
- Per-algorithm service sequence and individual movement breakdown, including boundary travel and circular jumps.
- Initial, final, and net head positions, with per-step distance and request service count.
- Chart and comparison table for all algorithms, plus best/worst movement, movement saved, and percentage improvement.
- Learning cards with working principles, advantages, disadvantages, examples, and calculated example service sequences.
- Recent simulation summary is held in the current browser tab only; there is no server or database.

## Technologies

- HTML5 and CSS3
- Vanilla JavaScript
- Chart.js 4 (loaded from jsDelivr)
- Lucide icons (loaded from unpkg)

No build step, framework, backend, or package installation is required. Internet access is needed to load the external Chart.js, Lucide, and font assets; the simulator logic itself runs in the browser.

## Algorithms

| Algorithm | Service rule |
| --- | --- |
| **FCFS** | Services requests in their original queue order. |
| **SSTF** | Services the nearest pending request; equal distances are resolved by lower cylinder, then queue order. |
| **SCAN** | Sweeps in the initial direction, reaches the physical disk boundary before reversing when requests remain on the other side. |
| **C-SCAN** | Sweeps in one direction, reaches that physical boundary, then jumps to the opposite boundary before continuing. |
| **LOOK** | Sweeps in the initial direction and reverses at the furthest pending request instead of travelling to an unused boundary. |
| **C-LOOK** | Sweeps between pending requests in one direction, then jumps from one pending extreme to the other. |

### Measurement assumptions

- The disk range is inclusive: `minimum cylinder` through `maximum cylinder`.
- SCAN/C-SCAN include boundary travel only when requests remain on the other side of the head.
- Boundary travel and circular jumps count toward total head movement; circular jumps do not service a request.
- Repeated queue entries represent separate requests at the same cylinder.
- The initial head position is not automatically a serviced request. If that cylinder appears in the queue, each occurrence is serviced.
- Average movement is total head movement divided by the number of requests in the queue.
- For a zero-length movement baseline, percentage improvement is shown as `0.0%`.

## Project structure

```text
disk-scheduling-simulator/
├── index.html
├── README.md
├── .vscode/
│   └── settings.json
├── css/
│   └── style.css
└── js/
    ├── algorithms.js
    ├── animation.js
    ├── charts.js
    └── main.js
```

## Run locally

1. Open the `disk-scheduling-simulator` folder in Visual Studio Code.
2. Install the **Live Server** extension if it is not already available.
3. Open `index.html`, then choose **Open with Live Server** (or click **Go Live**). The workspace setting in `.vscode/settings.json` asks Live Server to open Chrome.
4. Enter a queue and disk configuration, choose an algorithm, and select **Run Simulation**. Use **Compare All** to compare the six algorithms on the same input.

You can also open `index.html` directly in a modern browser. Live Server is recommended for a consistent local development workflow.

## Sample input and expected output

```text
Request queue: 98, 183, 37, 122, 14, 124, 65, 67
Initial head: 53
Minimum cylinder: 0
Maximum cylinder: 199
Direction: Right
```

| Algorithm | Total head movement |
| --- | ---: |
| FCFS | 640 |
| SSTF | 236 |
| SCAN | 331 |
| C-SCAN | 382 |
| LOOK | 299 |
| C-LOOK | 322 |

These values are calculated from the configured queue and the assumptions above; they are not stored as simulation results in the application.

## Conclusion

DiskLab turns disk scheduling into an interactive experiment: change the queue, direction, or disk limits and inspect how the service sequence changes the movement cost. It is intended as an educational model; actual device latency depends on hardware and operating-system implementation details beyond cylinder distance.
