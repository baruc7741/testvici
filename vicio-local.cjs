const fs = require("node:fs");
const { execFileSync, spawn } = require("node:child_process");
const net = require("node:net");
const { setTimeout: wait } = require("node:timers/promises");
const path = require("node:path");
process.chdir(__dirname);
const port = 3000;
const state = ".vicio-local.json";
const log = "vicio-local.log";
const command = process.argv[2];
const writeLog = (message) =>
  fs.appendFileSync(log, new Date().toISOString() + " " + message + "\n");
function isActive() {
  try {
    const { pid, started } = JSON.parse(fs.readFileSync(state, "utf8"));
    if (!Number.isInteger(pid) || pid < 1 || !Number.isFinite(started))
      return false;
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
async function check() {
  try {
    const r = await fetch("http://127.0.0.1:" + port + "/", {
      signal: AbortSignal.timeout(800),
    });
    return r.ok && (await r.text()).includes('id="printBrand"');
  } catch {
    return false;
  }
}
async function run() {
  if (command === "servidor") {
    process.on("uncaughtException", (err) => {
      writeLog(err.stack);
      process.exit(1);
    });
    process.env.PORT = String(port);
    const started = Date.now();
    const request = ".vicio-stop-" + process.pid + "-" + started;
    const original = net.Server.prototype.listen;
    // Only mark this instance as ready once Express has bound the port.
    net.Server.prototype.listen = function (...args) {
      net.Server.prototype.listen = original;
      this.once("listening", () => {
        fs.writeFileSync(state, JSON.stringify({ pid: process.pid, started }));
        writeLog("VICIO iniciado");
        const timer = setInterval(() => {
          if (!fs.existsSync(request)) return;
          clearInterval(timer);
          fs.unlinkSync(request);
          this.close(() => {
            fs.unlinkSync(state);
            writeLog("VICIO detenido");
            process.exit(0);
          });
        }, 350);
      });
      return original.apply(this, args);
    };
    require("./server.js");
    return;
  }
  if (command === "detener") {
    if (!isActive())
      throw Error(
        "No hay un VICIO en segundo plano en esta carpeta. Si lo abriste desde CMD, usa Ctrl+C en esa ventana.",
      );
    const { pid, started } = JSON.parse(fs.readFileSync(state, "utf8"));
    fs.writeFileSync(".vicio-stop-" + pid + "-" + started, "");
    for (let i = 0; i < 60; i++) {
      await wait(200);
      if (!isActive()) return;
    }
    throw Error("VICIO sigue cerrando conexiones. Revisa " + log);
  }
  if (command !== "abrir") throw Error("Elige abrir o detener.");
  if (await check()) {
    if (isActive()) return;
    throw Error(
      "VICIO ya esta abierto. Si usas el CMD anterior, cierralo con Ctrl+C y vuelve a intentar.",
    );
  }
  if (process.platform === "win32") {
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Start-Process -FilePath $env:VICIO_NODE -ArgumentList 'vicio-local.cjs servidor' -WorkingDirectory $env:VICIO_HOME -WindowStyle Hidden -ErrorAction Stop",
      ],
      {
        windowsHide: true,
        env: {
          ...process.env,
          VICIO_NODE: process.execPath,
          VICIO_HOME: __dirname,
        },
      },
    );
  } else {
    spawn(process.execPath, [path.basename(__filename), "servidor"], {
      detached: true,
      stdio: "ignore",
    }).unref();
  }
  for (let i = 0; i < 50; i++) {
    await wait(200);
    if (isActive() && (await check())) return;
  }
  throw Error(
    "No se pudo iniciar VICIO. Comprueba el puerto 3000 y revisa " + log,
  );
}
run().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
