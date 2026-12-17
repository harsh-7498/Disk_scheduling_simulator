/* Disk scheduling calculations are kept independent of the UI and never mutate the input queue. */
(function (global) {
  "use strict";

  const DEFINITIONS = [
    { id: "fcfs", name: "FCFS", fullName: "First-Come, First-Served", icon: "list-ordered", color: "#a48bff", definition: "FCFS serves disk requests in exactly the order they enter the queue.", working: "The head visits each request sequentially, regardless of its distance from the current position. It is straightforward and fair by arrival order.", advantages: "Simple to implement, starvation-free, and preserves request arrival order.", disadvantages: "Can produce large head movements when nearby requests arrive out of order.", example: "With a head at 50 and queue [90, 20], FCFS visits 90, then 20." },
    { id: "sstf", name: "SSTF", fullName: "Shortest Seek Time First", icon: "crosshair", color: "#51d9eb", definition: "SSTF selects the pending request closest to the current head position.", working: "After servicing a request, it recalculates the distance to every remaining request and chooses the nearest one. Equal-distance requests are ordered by lower cylinder, then original queue order.", advantages: "Often reduces average seek distance compared with FCFS.", disadvantages: "Far-away requests can be postponed repeatedly, causing starvation.", example: "With a head at 50 and queue [90, 20], SSTF chooses 20 first." },
    { id: "scan", name: "SCAN", fullName: "SCAN (Elevator)", icon: "arrow-left-right", color: "#f5ad74", definition: "SCAN moves in the selected direction, servicing requests along the way, and reaches the disk boundary before reversing if requests remain on the other side.", working: "Like an elevator, the head sweeps one way. When work exists behind it, the sweep reaches the physical end of the disk, reverses, and serves the remaining requests.", advantages: "More predictable waiting than SSTF and serves both sides of the head.", disadvantages: "Boundary travel can add unnecessary movement; wait times vary with position.", example: "With a head at 50 moving right, requests 20 and 90: visit 90, reach the maximum boundary, then reverse to 20." },
    { id: "cscan", name: "C-SCAN", fullName: "Circular SCAN", icon: "repeat-2", color: "#7fbcff", definition: "C-SCAN services in one direction only. After reaching that physical boundary, it jumps to the opposite boundary and continues.", working: "It treats the disk as a circular path for service order. The wrap-around jump counts as head movement but does not service a request.", advantages: "Provides a more uniform wait across cylinder positions than SCAN.", disadvantages: "The boundary-to-boundary jump can add substantial movement.", example: "With a head at 50 moving right, requests 20 and 90: visit 90, reach max, jump to min, then visit 20." },
    { id: "look", name: "LOOK", fullName: "LOOK", icon: "move-horizontal", color: "#f18fc9", definition: "LOOK is a directional elevator algorithm that reverses at the furthest pending request, rather than at the physical disk boundary.", working: "The head sweeps toward pending requests in its initial direction. If requests remain behind it, it reverses at the last request in that direction.", advantages: "Avoids needless boundary travel while retaining the elevator's directional sweep.", disadvantages: "Waiting time is not perfectly uniform and requests can wait for a sweep to return.", example: "With a head at 50 moving right, requests 20 and 90: visit 90, then reverse directly to 20." },
    { id: "clook", name: "C-LOOK", fullName: "Circular LOOK", icon: "circle-dot", color: "#67ddb2", definition: "C-LOOK moves in one direction between pending requests, then jumps from one pending extreme to the other.", working: "It never travels to an unused disk boundary. Once it reaches the furthest request in the direction of travel, it jumps to the opposite-most pending request.", advantages: "Avoids unused boundary travel and offers a more uniform circular service order.", disadvantages: "The circular jump still costs head movement and introduces a discontinuity.", example: "With a head at 50 moving right, requests 20 and 90: visit 90, jump to 20, and continue rightward." }
  ];

  const algorithmNames = ["FCFS", "SSTF", "SCAN", "CSCAN", "LOOK", "CLOOK"];
  const idByName = { FCFS: "fcfs", SSTF: "sstf", SCAN: "scan", CSCAN: "cscan", LOOK: "look", CLOOK: "clook" };

  function calculateMovement(start, path) {
    let total = 0;
    let current = start;
    path.forEach((item) => {
      total += Math.abs(item.position - current);
      current = item.position;
    });
    return total;
  }

  function pathStep(position, type) {
    return { position, type: type || "request" };
  }

  function FCFS(requests) {
    return requests.map((cylinder) => pathStep(cylinder));
  }

  function SSTF(requests, head) {
    const remaining = requests.map((value, index) => ({ value, index }));
    const path = [];
    let current = head;
    while (remaining.length) {
      remaining.sort((a, b) =>
        Math.abs(a.value - current) - Math.abs(b.value - current) ||
        a.value - b.value ||
        a.index - b.index
      );
      const next = remaining.shift();
      path.push(pathStep(next.value));
      current = next.value;
    }
    return path;
  }

  function splitRequests(requests, head) {
    return {
      left: requests.filter((cylinder) => cylinder < head),
      right: requests.filter((cylinder) => cylinder > head),
      atHead: requests.filter((cylinder) => cylinder === head)
    };
  }

  function SCAN(requests, head, min, max, direction) {
    const { left, right, atHead } = splitRequests(requests, head);
    left.sort((a, b) => b - a);
    right.sort((a, b) => a - b);
    const path = atHead.map((cylinder) => pathStep(cylinder));

    if (direction === "right") {
      right.forEach((cylinder) => path.push(pathStep(cylinder)));
      if (left.length) {
        path.push(pathStep(max, "boundary"));
        left.forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    } else {
      left.forEach((cylinder) => path.push(pathStep(cylinder)));
      if (right.length) {
        path.push(pathStep(min, "boundary"));
        right.forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    }
    return path;
  }

  function CSCAN(requests, head, min, max, direction) {
    const { left, right, atHead } = splitRequests(requests, head);
    left.sort((a, b) => a - b);
    right.sort((a, b) => a - b);
    const path = atHead.map((cylinder) => pathStep(cylinder));

    if (direction === "right") {
      right.forEach((cylinder) => path.push(pathStep(cylinder)));
      if (left.length) {
        path.push(pathStep(max, "boundary"));
        path.push(pathStep(min, "jump"));
        left.forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    } else {
      left.slice().reverse().forEach((cylinder) => path.push(pathStep(cylinder)));
      if (right.length) {
        path.push(pathStep(min, "boundary"));
        path.push(pathStep(max, "jump"));
        right.slice().reverse().forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    }
    return path;
  }

  function LOOK(requests, head, direction) {
    const { left, right, atHead } = splitRequests(requests, head);
    left.sort((a, b) => b - a);
    right.sort((a, b) => a - b);
    const path = atHead.map((cylinder) => pathStep(cylinder));
    if (direction === "right") {
      right.forEach((cylinder) => path.push(pathStep(cylinder)));
      left.forEach((cylinder) => path.push(pathStep(cylinder)));
    } else {
      left.forEach((cylinder) => path.push(pathStep(cylinder)));
      right.forEach((cylinder) => path.push(pathStep(cylinder)));
    }
    return path;
  }

  function CLOOK(requests, head, direction) {
    const { left, right, atHead } = splitRequests(requests, head);
    left.sort((a, b) => a - b);
    right.sort((a, b) => a - b);
    const path = atHead.map((cylinder) => pathStep(cylinder));
    if (direction === "right") {
      right.forEach((cylinder) => path.push(pathStep(cylinder)));
      if (left.length) {
        path.push(pathStep(left[0], "jump"));
        path.push(pathStep(left[0]));
        left.slice(1).forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    } else {
      left.slice().reverse().forEach((cylinder) => path.push(pathStep(cylinder)));
      if (right.length) {
        path.push(pathStep(right[right.length - 1], "jump"));
        path.push(pathStep(right[right.length - 1]));
        right.slice(0, -1).reverse().forEach((cylinder) => path.push(pathStep(cylinder)));
      }
    }
    return path;
  }

  function runAlgorithm(code, requests, head, min, max, direction) {
    switch (code) {
      case "FCFS": return FCFS(requests, head);
      case "SSTF": return SSTF(requests, head);
      case "SCAN": return SCAN(requests, head, min, max, direction);
      case "CSCAN": return CSCAN(requests, head, min, max, direction);
      case "LOOK": return LOOK(requests, head, direction);
      case "CLOOK": return CLOOK(requests, head, direction);
      default: throw new Error("Invalid algorithm selected.");
    }
  }

  function compareAll(requests, head, min, max, direction) {
    return algorithmNames.map((name) => {
      const path = runAlgorithm(name, requests.slice(), head, min, max, direction);
      const movement = calculateMovement(head, path);
      return {
        name,
        path,
        movement,
        average: requests.length ? movement / requests.length : 0
      };
    }).sort((a, b) => a.movement - b.movement);
  }

  function toResult(item, input) {
    let current = input.head;
    const steps = item.path.map((pathItem) => {
      const step = {
        from: current,
        to: pathItem.position,
        distance: Math.abs(pathItem.position - current),
        type: pathItem.type === "request" ? "service" : pathItem.type,
        label: pathItem.type === "jump" ? "Circular jump" : pathItem.type === "boundary" ? "Disk boundary" : "Service request"
      };
      current = pathItem.position;
      return step;
    });
    const serviceSequence = item.path
      .filter((pathItem) => pathItem.type === "request")
      .map((pathItem) => pathItem.position);
    return {
      id: idByName[item.name],
      name: item.name === "CSCAN" ? "C-SCAN" : item.name === "CLOOK" ? "C-LOOK" : item.name,
      path: item.path,
      totalMovement: item.movement,
      averageMovement: item.average,
      requestsServiced: serviceSequence.length,
      serviceSequence,
      steps,
      initialHead: input.head,
      finalHead: current
    };
  }

  function simulate(id, input) {
    const definition = DEFINITIONS.find((algorithm) => algorithm.id === id);
    if (!definition) throw new Error("Unknown disk scheduling algorithm: " + id);
    const name = definition.name === "C-SCAN" ? "CSCAN" : definition.name === "C-LOOK" ? "CLOOK" : definition.name;
    const path = runAlgorithm(name, input.queue.slice(), input.head, input.min, input.max, input.direction);
    const movement = calculateMovement(input.head, path);
    return toResult({
      name,
      path,
      movement,
      average: input.queue.length ? movement / input.queue.length : 0
    }, input);
  }

  global.DiskAlgorithms = {
    definitions: DEFINITIONS,
    calculateMovement,
    runAlgorithm,
    compareAll,
    simulate,
    compare(input) {
      return compareAll(input.queue.slice(), input.head, input.min, input.max, input.direction)
        .map((item) => toResult(item, input));
    }
  };
})(window);
