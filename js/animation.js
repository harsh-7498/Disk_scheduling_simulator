(function (global) {
  "use strict";

  function DiskAnimation(elements) {
    this.elements = elements;
    this.input = null;
    this.path = [];
    this.initialHead = 0;
    this.animationHead = 0;
    this.animationTimer = null;
    this.animationCallback = null;
  }

  DiskAnimation.prototype.setScenario = function (input, result) {
    this.input = input;
    this.result = result;
    this.initializeAnimation(result.path, result.initialHead, (current, head, length, next) => {
      this.renderTrack(current, head, length, next);
    });
  };

  DiskAnimation.prototype.initializeAnimation = function (path, head, callback) {
    this.stopAnimation();
    this.path = path.slice();
    this.initialHead = head;
    this.animationHead = 0;
    this.animationCallback = callback || null;
    this.updateAnimation();
  };

  DiskAnimation.prototype.updateAnimation = function () {
    if (!this.input) return;
    const current = this.animationHead === 0
      ? this.initialHead
      : this.path[this.animationHead - 1].position;
    const next = this.path[this.animationHead] || null;

    this.elements.current.textContent = String(current);
    this.elements.next.textContent = next ? String(next.position) : "Finished";
    if (this.elements.step) {
      this.elements.step.textContent = this.animationHead + " / " + this.path.length;
    }
    if (this.elements.distance) {
      this.elements.distance.textContent = (next ? Math.abs(next.position - current) : 0) + " cylinders";
    }
    this.elements.status.textContent = next
      ? next.type.toUpperCase() + ": Moving from " + current + " to " + next.position
      : this.path.length === 0
        ? "No movement is required."
        : "Simulation completed.";

    if (this.elements.direction) {
      const direction = next
        ? next.type === "jump"
          ? "JUMP"
          : next.position === current
            ? "HERE"
            : next.position > current ? "RIGHT" : "LEFT"
        : this.input.direction.toUpperCase();
      this.elements.direction.textContent = direction;
    }

    if (this.animationCallback) {
      this.animationCallback(current, this.animationHead, this.path.length, next);
    }
    if (this.animationHead >= this.path.length && this.elements.onStop) {
      this.elements.onStop();
    }
  };

  DiskAnimation.prototype.renderTrack = function (current, head, length) {
    const span = this.input.max - this.input.min;
    const percent = (cylinder) => span === 0 ? 50 : ((cylinder - this.input.min) / span) * 100;
    const visited = new Set(
      this.path.slice(0, head)
        .filter((step) => step.type === "request")
        .map((step) => step.position)
    );
    const parts = [];

    for (let index = 0; index <= 4; index += 1) {
      const cylinder = Math.round(this.input.min + span * index / 4);
      parts.push('<span class="track-tick" style="left:' + percent(cylinder) + '%"><span>' + cylinder + "</span></span>");
    }

    let from = this.initialHead;
    this.path.slice(0, head).forEach((step) => {
      const left = percent(Math.min(from, step.position));
      const width = Math.abs(percent(step.position) - percent(from));
      if (width > 0) {
        parts.push('<span class="track-path' + (step.type === "jump" ? " jump" : "") + '" style="left:' + left + "%;width:" + width + '%"></span>');
      }
      from = step.position;
    });

    parts.push('<span class="track-start-position" style="left:' + percent(this.initialHead) + '%"></span>');
    const requestCounts = new Map();
    this.input.queue.forEach((cylinder) => {
      requestCounts.set(cylinder, (requestCounts.get(cylinder) || 0) + 1);
    });
    requestCounts.forEach((count, cylinder) => {
      const requestLabel = count === 1 ? "request" : "requests";
      parts.push('<span class="track-request' + (visited.has(cylinder) ? " visited" : "") +
        '" data-count="' + count + '" aria-label="Cylinder ' + cylinder + ', ' + count + " " + requestLabel +
        '" title="Cylinder ' + cylinder + ' · ' + count + " " + requestLabel +
        '" style="left:' + percent(cylinder) + '%"></span>');
    });
    this.elements.track.innerHTML = parts.join("");

    const trackWidth = this.elements.track.parentElement.clientWidth;
    this.elements.headMarker.style.left = (8 + (trackWidth - 16) * percent(current) / 100) + "px";
    this.elements.headMarker.setAttribute("aria-label", "Disk head at cylinder " + current);
    this.elements.track.setAttribute("aria-label", "Disk head at cylinder " + current + ", step " + head + " of " + length);

    if (this.elements.trajectoryCanvas && global.DiskCharts && global.DiskCharts.drawTrajectory && this.result) {
      const activeTheme = global.document && global.document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      global.DiskCharts.drawTrajectory(this.elements.trajectoryCanvas, this.input, this.result, {
        activeStep: head,
        theme: activeTheme
      });
    }
  };

  DiskAnimation.prototype.nextAnimationStep = function () {
    if (this.animationHead < this.path.length) {
      this.animationHead += 1;
      this.updateAnimation();
      if (this.animationHead >= this.path.length) this.stopAnimation();
    } else {
      this.stopAnimation();
    }
  };

  DiskAnimation.prototype.previousAnimationStep = function () {
    this.stopAnimation();
    if (this.animationHead > 0) {
      this.animationHead -= 1;
      this.updateAnimation();
    }
  };

  DiskAnimation.prototype.resetAnimation = function () {
    this.stopAnimation();
    this.animationHead = 0;
    this.updateAnimation();
  };

  DiskAnimation.prototype.playAnimation = function () {
    if (this.animationHead >= this.path.length) {
      this.animationHead = 0;
      this.updateAnimation();
    }
    if (this.animationTimer !== null || this.path.length === 0) return;

    this.animationTimer = global.setInterval(() => {
      if (this.animationHead < this.path.length) {
        this.nextAnimationStep();
      } else {
        this.stopAnimation();
      }
    }, Number(this.elements.speed.value));
  };

  DiskAnimation.prototype.stopAnimation = function () {
    if (this.animationTimer !== null) {
      global.clearInterval(this.animationTimer);
      this.animationTimer = null;
      if (this.elements.onStop) this.elements.onStop();
    }
  };

  DiskAnimation.prototype.setSpeed = function () {
    if (this.animationTimer !== null) {
      this.stopAnimation();
      this.playAnimation();
    }
  };

  DiskAnimation.prototype.play = function () { this.playAnimation(); };
  DiskAnimation.prototype.pause = function () { this.stopAnimation(); };
  DiskAnimation.prototype.next = function () { this.stopAnimation(); this.nextAnimationStep(); };
  DiskAnimation.prototype.previous = function () { this.previousAnimationStep(); };
  DiskAnimation.prototype.reset = function () { this.resetAnimation(); };

  global.DiskAnimation = DiskAnimation;
})(window);
