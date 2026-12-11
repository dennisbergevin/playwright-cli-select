const { spawn } = require("child_process");
const { resolve } = require("path");

const ROOT = resolve(__dirname, "../..");
const CLI = resolve(ROOT, "index.js");

const KEYS = {
  Enter: "\r",
  Space: " ",
  Backspace: "\x08",
  Escape: "\x1b",
  ArrowUp: "\x1b[A",
  ArrowDown: "\x1b[B",
  ArrowRight: "\x1b[C",
  ArrowLeft: "\x1b[D",
};

const ANSI_PATTERN = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b[@-_]/g;

const instances = new Set();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Splits "abc[Enter]" into ["a", "b", "c", "\r"]
function toKeystrokes(input) {
  const strokes = [];
  const pattern = /\[(\w+)\]|([^[])/g;
  let match;
  while ((match = pattern.exec(input))) {
    if (match[1]) {
      if (!(match[1] in KEYS)) throw new Error(`Unknown key: [${match[1]}]`);
      strokes.push(KEYS[match[1]]);
    } else {
      strokes.push(match[2]);
    }
  }
  return strokes;
}

function render(args = [], { timeout = 5000 } = {}) {
  // detached puts the CLI and the `npx playwright test` it spawns in one
  // process group so cleanup() can kill both
  const child = spawn(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    detached: true,
    env: { ...process.env, FORCE_COLOR: "0" },
  });

  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));

  const instance = {
    child,
    getOutput: () => output.replace(ANSI_PATTERN, ""),

    async findByText(text) {
      const deadline = Date.now() + timeout;
      while (Date.now() < deadline) {
        if (instance.getOutput().includes(text)) return true;
        await sleep(50);
      }
      throw new Error(
        `Timed out after ${timeout}ms waiting for "${text}".\n\nOutput:\n${instance.getOutput()}`
      );
    },

    queryByText(text) {
      return instance.getOutput().includes(text);
    },

    async keyboard(input, { delay = 0 } = {}) {
      for (const stroke of toKeystrokes(input)) {
        child.stdin.write(stroke);
        if (delay) await sleep(delay);
      }
    },
  };

  instances.add(instance);
  return instance;
}

function cleanup() {
  for (const { child } of instances) {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      // process group already exited
    }
  }
  instances.clear();
}

module.exports = { render, cleanup };
