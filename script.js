
/* =====================================================
   GATECRAFT LITE — SCRIPT WARS 2026
   Vanilla JavaScript Digital Logic Simulator
   ===================================================== */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const board = $("board");
  const wireLayer = $("wireLayer");
  const emptyState = $("emptyState");

  if (!board || !wireLayer) {
    console.error("GateCraft: Workspace elements missing.");
    return;
  }

  const STORAGE_KEY = "gatecraft-lite-circuit-v1";

  const TYPES = ["INPUT", "AND", "OR", "NOT", "XOR", "LED"];

  const INPUT_TYPES = ["INPUT"];
  const OUTPUT_TYPES = ["LED"];

  const INPUT_COUNT = {
    INPUT: 0,
    AND: 2,
    OR: 2,
    NOT: 1,
    XOR: 2,
    LED: 1
  };

  let state = {
    nodes: [],
    wires: [],
    outputs: {},
    wireStates: {}
  };

  let selectedId = null;
  let pendingConnection = null;
  let idCounter = 1;
  let tickCount = 0;
  let running = false;
  let timer = null;
  let tickSpeed = 2;
  let drag = null;

  const receivedImport = new Set();

  function uid(prefix = "node") {
    let id;

    do {
      id = `${prefix}-${idCounter++}`;
    } while (
      state.nodes.some(n => n.id === id) ||
      state.wires.some(w => w.id === id)
    );

    return id;
  }

  function toast(message) {
    const el = $("toast");
    if (!el) return;

    el.textContent = message;
    el.classList.add("show");

    clearTimeout(toast.timeout);

    toast.timeout = setTimeout(() => {
      el.classList.remove("show");
    }, 2200);
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        nodes: state.nodes,
        wires: state.wires,
        outputs: state.outputs,
        wireStates: state.wireStates,
        idCounter,
        tickCount
      }));

      if ($("saveStatus")) {
        $("saveStatus").textContent = "● SAVED LOCALLY";
      }
    } catch (error) {
      console.error("Autosave failed:", error);
      toast("Unable to save circuit.");
    }
  }

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;

      const data = JSON.parse(raw);

      if (!Array.isArray(data.nodes) ||
          !Array.isArray(data.wires)) return false;

      validateCircuit(data);

      state.nodes = data.nodes;
      state.wires = data.wires;
      state.outputs = data.outputs || {};
      state.wireStates = data.wireStates || {};

      idCounter = Number(data.idCounter) || 1;
      tickCount = Number(data.tickCount) || 0;

      return true;
    } catch (error) {
      console.error("Saved circuit could not be loaded:", error);
      return false;
    }
  }

  function validateCircuit(data) {
    const nodeIds = new Set();
    const wireIds = new Set();
    const nodes = new Map();

    for (const node of data.nodes) {
      if (!node || typeof node.id !== "string" ||
          !node.id.trim()) {
        throw new Error("Invalid component ID.");
      }

      if (nodeIds.has(node.id)) {
        throw new Error("Duplicate component ID.");
      }

      if (!TYPES.includes(node.type)) {
        throw new Error("Unsupported component type.");
      }

      if (!Number.isFinite(node.x) ||
          !Number.isFinite(node.y)) {
        throw new Error("Invalid component position.");
      }

      nodeIds.add(node.id);
      nodes.set(node.id, node);
    }

    const occupiedInputs = new Set();

    for (const wire of data.wires) {
      if (!wire || typeof wire.id !== "string" ||
          !wire.id.trim()) {
        throw new Error("Invalid wire ID.");
      }

      if (wireIds.has(wire.id)) {
        throw new Error("Duplicate wire ID.");
      }

      wireIds.add(wire.id);

      const source = nodes.get(wire.from);
      const target = nodes.get(wire.to);

      if (!source || !target) {
        throw new Error("Wire endpoint does not exist.");
      }

      if (source.type === "LED" || target.type === "INPUT") {
        throw new Error("Invalid wire direction.");
      }

      if (!Number.isInteger(wire.input) ||
          wire.input < 0 ||
          wire.input >= INPUT_COUNT[target.type]) {
        throw new Error("Invalid input pin.");
      }

      const pinKey = `${wire.to}:${wire.input}`;

      if (occupiedInputs.has(pinKey)) {
        throw new Error("Input pin already connected.");
      }

      occupiedInputs.add(pinKey);
    }
  }

  function getNode(id) {
    return state.nodes.find(n => n.id === id);
  }

  function createNode(type, x, y, value = 0) {
    if (!TYPES.includes(type)) return null;

    const node = {
      id: uid(),
      type,
      x: Math.max(0, Math.min(1050, x)),
      y: Math.max(0, Math.min(650, y)),
      value: value ? 1 : 0
    };

    state.nodes.push(node);

    if (type === "INPUT") {
      state.outputs[node.id] = node.value;
    } else {
      state.outputs[node.id] = 0;
    }

    render();
    save();

    return node;
  }

  function addComponent(type) {
    const x = 100 + (state.nodes.length % 5) * 175;
    const y = 100 + (Math.floor(state.nodes.length / 5) % 4) * 125;

    createNode(type, x, y);
    toast(`${type} component added.`);
  }

  function getNodeWidth() {
    return 142;
  }

  function getNodeHeight() {
    return 76;
  }

  function getOutputValue(id, values = state.outputs) {
    return values[id] ? 1 : 0;
  }

  function getInputValue(node, pin, values) {
    const wire = state.wires.find(w =>
      w.to === node.id && w.input === pin
    );

    if (!wire) return 0;

    return values[wire.from] ? 1 : 0;
  }

  function calculateGate(type, a, b) {
    switch (type) {
      case "AND": return a && b ? 1 : 0;
      case "OR": return a || b ? 1 : 0;
      case "NOT": return a ? 0 : 1;
      case "XOR": return a !== b ? 1 : 0;
      default: return 0;
    }
  }

  /* Double-buffered simulation */

  function stepSimulation() {
    const previousOutputs = { ...state.outputs };
    const nextOutputs = { ...previousOutputs };

    const previousWireStates = {};

    for (const wire of state.wires) {
      previousWireStates[wire.id] =
        previousOutputs[wire.from] ? 1 : 0;
    }

    for (const node of state.nodes) {
      if (node.type === "INPUT") {
        nextOutputs[node.id] = node.value ? 1 : 0;
        continue;
      }

      if (node.type === "LED") {
        const wire = state.wires.find(w =>
          w.to === node.id && w.input === 0
        );

        nextOutputs[node.id] =
          wire ? previousWireStates[wire.id] : 0;

        continue;
      }

      const inputWire = (pin) => state.wires.find(w =>
        w.to === node.id && w.input === pin
      );

      const w0 = inputWire(0);
      const w1 = inputWire(1);

      const a = w0 ? previousWireStates[w0.id] : 0;
      const b = w1 ? previousWireStates[w1.id] : 0;

      nextOutputs[node.id] = calculateGate(
        node.type, a, b
      );
    }

    const nextWireStates = {};

    for (const wire of state.wires) {
      nextWireStates[wire.id] =
        nextOutputs[wire.from] ? 1 : 0;
    }

    state.outputs = nextOutputs;
    state.wireStates = nextWireStates;

    tickCount++;

    updateSimulationUI();
    render();
    save();
  }

  function startSimulation() {
    if (running) return;

    running = true;
    updateSimulationUI();

    timer = setInterval(() => {
      stepSimulation();
    }, 1000 / tickSpeed);
  }

  function pauseSimulation() {
    running = false;

    clearInterval(timer);
    timer = null;

    updateSimulationUI();
  }

  function toggleSimulation() {
    if (running) pauseSimulation();
    else startSimulation();
  }

  function updateSimulationUI() {
    if ($("simState")) {
      $("simState").textContent = running ? "RUNNING" : "PAUSED";
    }

    if ($("playBtn")) {
      $("playBtn").textContent = running ? "Ⅱ" : "▶";
    }

    if ($("tickCount")) {
      $("tickCount").textContent =
        String(tickCount).padStart(4, "0");
    }
  }

  function resetSimulation() {
    pauseSimulation();

    for (const node of state.nodes) {
      state.outputs[node.id] =
        node.type === "INPUT" ? node.value : 0;
    }

    state.wireStates = {};
    tickCount = 0;

    updateSimulationUI();
    render();
    save();

    toast("Simulation reset.");
  }

  /* Rendering */

  function createGateElement(node) {
    const gate = document.createElement("div");

    gate.className = "gate";
    gate.dataset.id = node.id;
    gate.style.left = `${node.x}px`;
    gate.style.top = `${node.y}px`;

    if (node.id === selectedId) {
      gate.classList.add("selected");
    }

    const value = getOutputValue(node.id);

    let symbol = {
      INPUT: "↯",
      AND: "∧",
      OR: "≥1",
      NOT: "¬",
      XOR: "⊕",
      LED: "●"
    }[node.type];

    gate.innerHTML = `
      <div class="gate-head">
        <span class="gate-badge">${node.type}</span>
        <span class="gate-id">${node.id.slice(-6)}</span>
      </div>
      <div class="gate-body">
        ${node.type === "INPUT"
          ? `<button class="toggle-switch ${node.value ? "" : "off"}"
              data-toggle="${node.id}">
              ${node.value ? "HIGH · 1" : "LOW · 0"}
            </button>`
          : node.type === "LED"
            ? `<span class="led-lamp ${value ? "on" : ""}"></span>`
            : `<span class="gate-symbol">${symbol}</span>`
        }
        <span class="gate-value ${value ? "high" : ""}">
          ${value ? "1" : "0"}
        </span>
      </div>
    `;

    if (node.type !== "INPUT") {
      for (let i = 0; i < INPUT_COUNT[node.type]; i++) {
        const pin = document.createElement("span");

        pin.className =
          `pin input ${INPUT_COUNT[node.type] === 1
            ? "single" : `p${i}`}`;

        pin.dataset.node = node.id;
        pin.dataset.pin = i;

        const wire = state.wires.find(w =>
          w.to === node.id && w.input === i
        );

        if (wire && state.wireStates[wire.id]) {
          pin.classList.add("high");
        }

        gate.appendChild(pin);
      }
    }

    if (node.type !== "LED") {
      const outputPin = document.createElement("span");

      outputPin.className = "pin output";
      outputPin.dataset.output = node.id;

      if (value) outputPin.classList.add("high");

      gate.appendChild(outputPin);
    }

    return gate;
  }

  function renderWires() {
    wireLayer.innerHTML = "";

    for (const wire of state.wires) {
      const from = getNode(wire.from);
      const to = getNode(wire.to);

      if (!from || !to) continue;

      const x1 = from.x + getNodeWidth();
      const y1 = from.y + getNodeHeight() / 2;

      const x2 = to.x;
      const y2 = to.y +
        (INPUT_COUNT[to.type] === 1
          ? 38
          : wire.input === 0 ? 34 : 59);

      const middle = (x1 + x2) / 2;

      const path = document.createElementNS(
        "http://www.w3.org/2000/svg", "path"
      );

      path.setAttribute(
        "d",
        `M ${x1} ${y1} C ${middle} ${y1}, ${middle} ${y2}, ${x2} ${y2}`
      );

      path.setAttribute("class",
        `wire ${state.wireStates[wire.id] ? "high" : "low"}`
      );

      path.dataset.wire = wire.id;

      wireLayer.appendChild(path);
    }
  }

  function render() {
    board.querySelectorAll(".gate").forEach(el => el.remove());

    state.nodes.forEach(node => {
      board.appendChild(createGateElement(node));
    });

    if (emptyState) {
      emptyState.style.display =
        state.nodes.length ? "none" : "flex";
    }

    renderWires();
    updateCounts();
    renderInspector();
  }

  function updateCounts() {
    const nodes = state.nodes.length;
    const wires = state.wires.length;

    if ($("nodeCount")) $("nodeCount").textContent = `${nodes} NODES`;
    if ($("wireCount")) $("wireCount").textContent = `${wires} WIRES`;
    if ($("dataNodes")) $("dataNodes").textContent = nodes;
    if ($("dataWires")) $("dataWires").textContent = wires;
  }

  /* Inspector */

  function renderInspector() {
    const panel = $("inspectorContent");
    if (!panel) return;

    const node = getNode(selectedId);

    if (!node) {
      panel.innerHTML = `
        <div class="inspect-empty">
          <div>◈</div>
          <b>No selection</b>
          <p>Select a component to inspect its state and properties.</p>
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <div class="property-card">
        <div class="property-title">${node.type} Component</div>
        <div class="property-sub">${node.id}</div>
        <div class="property-row">
          <span>Signal</span>
          <b>${getOutputValue(node.id) ? "HIGH (1)" : "LOW (0)"}</b>
        </div>
        <div class="property-row">
          <span>Position X</span><b>${Math.round(node.x)}</b>
        </div>
        <div class="property-row">
          <span>Position Y</span><b>${Math.round(node.y)}</b>
        </div>
        ${node.type === "INPUT" ? `
          <div class="property-row">
            <span>Input value</span><b>${node.value}</b>
          </div>
        ` : ""}
        <div class="property-actions">
          <button class="mini-btn danger" id="inspectorDelete">
            DELETE
          </button>
        </div>
      </div>
    `;

    $("inspectorDelete")?.addEventListener("click", () => {
      deleteNode(node.id);
    });
  }

  /* Wiring */

  function connectNodes(from, to, input) {
    if (from === to) {
      toast("Cannot connect a component to itself.");
      return false;
    }

    const source = getNode(from);
    const target = getNode(to);

    if (!source || !target) return false;

    if (source.type === "LED" || target.type === "INPUT") {
      toast("Invalid connection direction.");
      return false;
    }

    if (state.wires.some(w =>
      w.to === to && w.input === input
    )) {
      toast("Input pin is already connected.");
      return false;
    }

    state.wires.push({
      id: uid("wire"),
      from,
      to,
      input
    });

    render();
    save();

    toast("Wire connected.");
    return true;
  }

  function deleteWire(id) {
    const oldLength = state.wires.length;

    state.wires = state.wires.filter(w => w.id !== id);
    delete state.wireStates[id];

    if (oldLength !== state.wires.length) {
      render();
      save();
      toast("Wire deleted.");
    }
  }

  function deleteNode(id) {
    if (!getNode(id)) return;

    const attached = state.wires.filter(w =>
      w.from === id || w.to === id
    );

    for (const wire of attached) {
      delete state.wireStates[wire.id];
    }

    state.wires = state.wires.filter(w =>
      w.from !== id && w.to !== id
    );

    state.nodes = state.nodes.filter(n => n.id !== id);

    delete state.outputs[id];

    if (selectedId === id) selectedId = null;

    if (pendingConnection === id) pendingConnection = null;

    render();
    save();

    toast("Component and attached wires deleted.");
  }

  /* Input toggle */

  function toggleInput(id) {
    const node = getNode(id);

    if (!node || node.type !== "INPUT") return;

    node.value = node.value ? 0 : 1;
    state.outputs[id] = node.value;

    render();
    save();
  }

  /* Presets */

  function resetCircuit() {
    pauseSimulation();

    state = {
      nodes: [],
      wires: [],
      outputs: {},
      wireStates: {}
    };

    selectedId = null;
    pendingConnection = null;
    tickCount = 0;

    render();
    updateSimulationUI();
    save();
  }

  function addPresetWire(from, to, input) {
    state.wires.push({
      id: uid("wire"),
      from,
      to,
      input
    });
  }

  function loadHalfAdder() {
    resetCircuit();

    const a = createNode("INPUT", 100, 220);
    const b = createNode("INPUT", 100, 400);

    const xor = createNode("XOR", 450, 220);
    const and = createNode("AND", 450, 400);

    const sum = createNode("LED", 800, 220);
    const carry = createNode("LED", 800, 400);

    addPresetWire(a.id, xor.id, 0);
    addPresetWire(b.id, xor.id, 1);

    addPresetWire(a.id, and.id, 0);
    addPresetWire(b.id, and.id, 1);

    addPresetWire(xor.id, sum.id, 0);
    addPresetWire(and.id, carry.id, 0);

    render();
    save();

    toast("Half Adder preset loaded.");
  }

  function loadSRLatch() {
    resetCircuit();

    const s = createNode("INPUT", 70, 170);
    const r = createNode("INPUT", 70, 440);

    const orQ = createNode("OR", 340, 170);
    const notQ = createNode("NOT", 570, 170);

    const orQB = createNode("OR", 340, 440);
    const notQB = createNode("NOT", 570, 440);

    const ledQ = createNode("LED", 870, 170);
    const ledQB = createNode("LED", 870, 440);

    // Q = NOT(S OR Qbar)
    addPresetWire(s.id, orQ.id, 0);
    addPresetWire(notQB.id, orQ.id, 1);
    addPresetWire(orQ.id, notQ.id, 0);

    // Qbar = NOT(R OR Q)
    addPresetWire(r.id, orQB.id, 0);
    addPresetWire(notQ.id, orQB.id, 1);
    addPresetWire(orQB.id, notQB.id, 0);

    // LED display branches
    addPresetWire(notQ.id, ledQ.id, 0);
    addPresetWire(notQB.id, ledQB.id, 0);

    render();
    save();

    toast("SR-Latch preset loaded.");
  }

  /* Dragging components */

  board.addEventListener("pointerdown", event => {
    const gate = event.target.closest(".gate");

    if (!gate || event.target.closest(".pin") ||
        event.target.closest(".toggle-switch")) return;

    const node = getNode(gate.dataset.id);
    if (!node) return;

    selectedId = node.id;

    drag = {
      id: node.id,
      startX: event.clientX,
      startY: event.clientY,
      originalX: node.x,
      originalY: node.y,
      moved: false
    };

    gate.setPointerCapture?.(event.pointerId);

    renderInspector();
    board.querySelectorAll(".gate").forEach(el => {
      el.classList.toggle("selected", el.dataset.id === selectedId);
    });
  });

  board.addEventListener("pointermove", event => {
    if (!drag) return;

    const node = getNode(drag.id);
    if (!node) return;

    const scale = 1;

    const dx = (event.clientX - drag.startX) / scale;
    const dy = (event.clientY - drag.startY) / scale;

    if (Math.abs(dx) + Math.abs(dy) > 2) {
      drag.moved = true;
    }

    if (!drag.moved) return;

    node.x = Math.max(0, Math.min(1050, drag.originalX + dx));
    node.y = Math.max(0, Math.min(650, drag.originalY + dy));

    const gate = board.querySelector(
      `.gate[data-id="${node.id}"]`
    );

    if (gate) {
      gate.style.left = `${node.x}px`;
      gate.style.top = `${node.y}px`;
    }

    renderWires();
  });

  board.addEventListener("pointerup", () => {
    if (drag && drag.moved) {
      save();
      render();
    }

    drag = null;
  });

  board.addEventListener("pointercancel", () => {
    drag = null;
  });

  /* Click delegation */

  board.addEventListener("click", event => {
    const toggle = event.target.closest("[data-toggle]");

    if (toggle) {
      toggleInput(toggle.dataset.toggle);
      return;
    }

    const output = event.target.closest("[data-output]");

    if (output) {
      const id = output.dataset.output;

      if (pendingConnection === null) {
        pendingConnection = id;
        toast("Now select an input pin.");
      } else {
        pendingConnection = id;
      }

      return;
    }

    const input = event.target.closest("[data-node][data-pin]");

    if (input) {
      if (pendingConnection === null) {
        toast("Select an output pin first.");
        return;
      }

      connectNodes(
        pendingConnection,
        input.dataset.node,
        Number(input.dataset.pin)
      );

      pendingConnection = null;
      return;
    }

    const wire = event.target.closest("[data-wire]");

    if (wire) {
      deleteWire(wire.dataset.wire);
      return;
    }

    const gate = event.target.closest(".gate");

    if (gate) {
      selectedId = gate.dataset.id;
      render();
    }
  });

  /* Toolbar controls */

  document.querySelectorAll("[data-add]").forEach(button => {
    button.addEventListener("click", () => {
      addComponent(button.dataset.add);
    });
  });

  $("playBtn")?.addEventListener("click", toggleSimulation);

  $("stepBtn")?.addEventListener("click", () => {
    if (running) pauseSimulation();
    stepSimulation();
  });

  $("resetBtn")?.addEventListener("click", resetSimulation);

  $("halfAdderBtn")?.addEventListener("click", loadHalfAdder);
  $("srLatchBtn")?.addEventListener("click", loadSRLatch);

  $("newCircuitBtn")?.addEventListener("click", () => {
    if (confirm("Create a new circuit? Current circuit will be cleared.")) {
      resetCircuit();
      toast("New circuit created.");
    }
  });

  $("clearBtn")?.addEventListener("click", () => {
    if (confirm("Clear the entire workspace?")) {
      resetCircuit();
      toast("Workspace cleared.");
    }
  });

  $("clearWiresBtn")?.addEventListener("click", () => {
    state.wires = [];
    state.wireStates = {};

    render();
    save();

    toast("All wires cleared.");
  });

  $("deleteBtn")?.addEventListener("click", () => {
    if (selectedId) deleteNode(selectedId);
    else toast("Select a component first.");
  });

  $("fitBtn")?.addEventListener("click", () => {
    const scroll = board.closest(".board-scroll");
    if (scroll) {
      scroll.scrollTo({ left: 0, top: 0, behavior: "smooth" });
    }
  });

  /* Tick speed */

  $("speedRange")?.addEventListener("input", event => {
    tickSpeed = Number(event.target.value) || 2;

    if ($("speedValue")) {
      $("speedValue").textContent = `${tickSpeed} ticks/s`;
    }

    if (running) {
      pauseSimulation();
      startSimulation();
    }
  });

  /* Keyboard controls */

  document.addEventListener("keydown", event => {
    if (event.key === "Delete" || event.key === "Backspace") {
      if (event.target.matches("input, textarea")) return;

      if (selectedId) {
        event.preventDefault();
        deleteNode(selectedId);
      }
    }

    if (event.key === "Escape") {
      pendingConnection = null;
      selectedId = null;
      render();
    }
  });

  /* JSON Export */

  $("exportBtn")?.addEventListener("click", () => {
    const data = {
      format: "gatecraft-lite",
      version: 1,
      name: "GateCraft Circuit",
      idCounter,
      nodes: state.nodes,
      wires: state.wires,
      outputs: state.outputs,
      wireStates: state.wireStates,
      savedAt: new Date().toISOString()
    };

    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "gatecraft-circuit.json";
    link.click();

    URL.revokeObjectURL(url);

    toast("Circuit exported.");
  });

  /* JSON Import */

  $("importFile")?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);

      validateCircuit(data);

      pauseSimulation();

      state.nodes = data.nodes;
      state.wires = data.wires;
      state.outputs = {};
      state.wireStates = {};

      for (const node of state.nodes) {
        state.outputs[node.id] =
          node.type === "INPUT" ? node.value : 0;
      }

      idCounter = Number(data.idCounter) || 1;

      // Avoid ID collisions with imported IDs.
      while (
        state.nodes.some(n => n.id === `node-${idCounter}`) ||
        state.wires.some(w => w.id === `wire-${idCounter}`)
      ) {
        idCounter++;
      }

      selectedId = null;
      pendingConnection = null;
      tickCount = 0;

      render();
      updateSimulationUI();
      save();

      toast("Circuit imported successfully.");
    } catch (error) {
      console.error("Import failed:", error);
      toast(`Import failed: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  });

  /* Start */

  if (!loadSaved()) {
    state = {
      nodes: [],
      wires: [],
      outputs: {},
      wireStates: {}
    };
  }

  if ($("speedRange")) {
    tickSpeed = Number($("speedRange").value) || 2;
  }

  if ($("speedValue")) {
    $("speedValue").textContent = `${tickSpeed} ticks/s`;
  }

  render();
  updateSimulationUI();

  window.addEventListener("beforeunload", () => {
    pauseSimulation();
  });

  console.log("GateCraft Lite initialized successfully.");
})();
