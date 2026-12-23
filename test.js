const assert = require("node:assert/strict"),
  fs = require("fs"),
  cp = require("child_process");
const dir = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "vicio-"),
);
for (let f of ["server.js", "schema.sql", "branches.sql", "team.sql"])
  fs.copyFileSync(f, dir + "/" + f);
const proc = cp.spawn(process.execPath, ["server.js"], {
  cwd: dir,
  env: { ...process.env, NODE_PATH: __dirname + "/node_modules", PORT: 3098 },
  stdio: "inherit",
});
async function call(action, data = {}, cookie = "") {
  let r = await fetch("http://localhost:3098/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({ action, ...data }),
  });
  return {
    ...(await r.json()),
    cookie: r.headers.get("set-cookie")?.split(";")[0],
  };
}
async function test() {
  for (let i = 0; i < 100 && !fs.existsSync(dir + "/accesos.txt"); i++)
    await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 150));
  let data = {
    name: "Cliente",
    phone: "12345678",
    services: [2],
    price: 300,
    duration: 45,
    branch: 1,
    barber: 2,
    start: 600,
    day: "2099-01-01",
  };
  let results = await Promise.all([
    call("book", data),
    call("book", { ...data, start: 615 }),
  ]);
  assert.equal(results.filter((x) => x.key).length, 1);
  assert.equal((await call("data")).appointments.length, 0);
  let secret = results.find((x) => x.key).key;
  assert.ok((await call("status", { secret, status: "Completada" })).error);
  assert.equal(
    (await call("book", { ...data, secret, start: 720 })).key,
    secret,
  );
  assert.ok((await call("book", { ...data, start: 765 })).key);
  let cookies = [];
  for (let line of fs
    .readFileSync(dir + "/accesos.txt", "utf8")
    .trim()
    .split("\n")) {
    let [login, password] = line.split(" ");
    let { cookie } = await call("login", { login, password });
    assert.ok(cookie);
    cookies.push(cookie);
  }
  let [admin, barber, other] = cookies;
  assert.equal((await call("data", {}, other)).appointments.length, 0);
  assert.ok(
    (await call("status", { secret, status: "Completada" }, other)).error,
  );
  assert.ok(
    !(await call("status", { secret, status: "Completada" }, barber)).error,
  );
  assert.ok(
    (await call("book", { ...data, block: true, minutes: 30 }, barber)).key,
  );
  assert.ok((await call("book", data)).error);
  assert.ok(
    (await call("move", { id: 1, kind: "Entrada", qty: 1 }, barber)).error,
  );
  assert.ok(
    !(await call("move", { id: 1, kind: "Venta", qty: 1 }, admin)).error,
  );
  assert.equal((await call("data", {}, admin)).products[0].stock, 11);
  assert.ok(
    !(
      await call(
        "status",
        { secret: results.find((x) => x.key).key, status: "Cancelada" },
        barber,
      )
    ).error,
  );
  const combo = {
    ...data,
    start: 900,
    services: [1, 3],
    price: 430,
    duration: 60,
  };
  for (const bad of [
    { branch: 2 },
    { services: [1, 1] },
    { price: 1 },
    { duration: 1 },
  ]) {
    assert.ok((await call("book", { ...combo, ...bad })).error);
  }
  const booking = await call("book", combo);
  assert.equal(booking.price, 430);
  assert.ok((await call("book", { ...data, start: 945 })).error);
  assert.ok((await call("book", { ...data, start: 960 })).key);
  assert.ok((await call("branch", { name: "Sur" }, barber)).error);
  await call("branch", { name: "Sur" }, admin);
  let snapshot = await call("data", {}, admin);
  assert.equal(snapshot.branches.length, 3);
  assert.equal(
    snapshot.appointments.find((a) => a.secret === booking.key).items.length,
    2,
  );
  let person = snapshot.barbers.find((b) => b.id === 4);
  assert.ok(!(await call("barber", { ...person, branch: 3 }, admin)).error);
  assert.ok((await call("book", { ...combo, barber: 4, branch: 3 })).key);
  assert.ok((await call("barber", { ...person, branch: 2 }, admin)).error);
  assert.ok(
    !(await call("service", { ...snapshot.services[0], price: 260 }, admin))
      .error,
  );
  assert.ok((await call("book", { ...combo, start: 1080 })).error);
  assert.equal(
    (await call("data", {}, admin)).appointments.find(
      (a) => a.secret === booking.key,
    ).price,
    430,
  );
  const cashier = cookies[4];
  const direct = {
    reference: "direct",
    barber: 2,
    branch: 1,
    services: [1, 3],
    quoted: 440,
    total: 75.5,
    method: "QR",
  };
  assert.ok((await call("charge", direct, barber)).error);
  assert.ok((await call("charge", direct)).error);
  assert.ok((await call("charge", { ...direct, total: -5 }, cashier)).error);
  assert.ok((await call("charge", direct, cashier)).number);
  assert.ok((await call("charge", direct, cashier)).error);
  assert.ok((await call("branch", { name: "Otra" }, cashier)).error);
  assert.ok(
    (await call("move", { id: 1, qty: 1, kind: "Entrada" }, cashier)).error,
  );
  const theme = {
    nombre: "Casa del Corte",
    lema: "Barbería",
    mode: "salon",
    color: "#ffeedd",
    opacity: 25,
  };
  assert.ok((await call("appearance", theme, barber)).error);
  assert.ok((await call("appearance", theme, cashier)).error);
  assert.ok(
    (await call("appearance", { ...theme, mode: "logo" }, admin)).error,
  );
  assert.ok(!(await call("appearance", theme, admin)).error);
  assert.equal(
    (await (await fetch("http://localhost:3098/appearance.json")).json())
      .nombre,
    theme.nombre,
  );
  const first = snapshot.barbers.find((b) => b.id === 2);
  assert.ok((await call("barber", { ...first, salesRate: 110 }, admin)).error);
  assert.ok(
    !(await call("barber", { ...first, salesRate: 12.5 }, admin)).error,
  );
  let sell = { id: 1, qty: 2, kind: "Venta", reference: "prod" };
  assert.ok(!(await call("move", sell, barber)).error);
  assert.ok((await call("move", sell, barber)).error);
  assert.ok(
    (await call("move", { ...sell, reference: "over", qty: 1000 }, barber))
      .error,
  );
  const after = await call("data", {}, barber);
  assert.equal(after.products[0].stock, 9);
  assert.equal(after.movements[0].seller, 2);
  assert.equal(after.receipts, undefined);
  assert.equal(after.movements[0].bonusCents, 7000);
  assert.ok(!(await call("barber", { ...first, salesRate: 5 }, admin)).error);
  assert.ok(
    !(await call("move", { ...sell, reference: "second" }, barber)).error,
  );
  assert.ok(
    !(await call("move", { ...sell, reference: "desk" }, cashier)).error,
  );
  const moves = (await call("data", {}, admin)).movements;
  assert.equal(moves.find((m) => m.reference === "prod").bonusCents, 7000);
  assert.equal(moves.find((m) => m.reference === "second").bonusCents, 2800);
  assert.equal(moves.find((m) => m.reference === "desk").bonusCents, 0);
  assert.ok(!(await call("appearance", { reset: true }, admin)).error);
  assert.equal(
    await (await fetch("http://localhost:3098/appearance.json")).json(),
    null,
  );
  assert.ok((await call("book", { ...data, start: 1110 }, cashier)).key);
  const booked = (await call("data", {}, cashier)).appointments.find(
    (a) => a.start === 1110,
  );
  assert.ok(booked);
  assert.ok(
    (
      await call(
        "charge",
        { ...direct, appointment: booked.id, reference: "future" },
        cashier,
      )
    ).error,
  );
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(dir + "/vicio.db");
  db.prepare("update appointments set day='2020-01-01' where id=?").run(
    booked.id,
  );
  assert.equal(db.prepare("pragma foreign_key_check").all().length, 0);
  db.close();
  const linked = {
    appointment: booked.id,
    services: [2],
    quoted: 300,
    method: "Efectivo",
    total: 240,
  };
  const pair = await Promise.all(
    ["ref1", "ref2"].map((reference) =>
      call("charge", { ...linked, reference }, cashier),
    ),
  );
  assert.equal(pair.filter((x) => x.number).length, 1);
  assert.ok(
    (
      await call(
        "status",
        { secret: booked.secret, status: "Cancelada" },
        admin,
      )
    ).error,
  );
  const report = await call("data", {}, admin);
  assert.equal(report.receipts.length, 2);
  assert.equal(
    report.receipts.reduce((n, r) => n + r.price, 0),
    315.5,
  );
  assert.equal(report.appointments.find((a) => a.id === booked.id).paid, true);
  const edit = {
    id: 1,
    revision: 0,
    name: "Pomada nueva",
    price: 35.5,
    minimum: 4,
  };
  const original = report.products.find((p) => p.id === 1);
  assert.ok((await call("product", edit, cashier)).error);
  assert.ok((await call("product", { ...edit, price: -1 }, admin)).error);
  assert.ok(!(await call("product", edit, admin)).error);
  assert.ok(
    (await call("move", { ...sell, revision: 0, reference: "stale" }, barber))
      .error,
  );
  const updated = await call("data", {}, admin);
  assert.equal(updated.products[0].stock, original.stock);
  assert.equal(updated.products[0].price, 35.5);
  assert.equal(
    updated.movements.find((m) => m.reference === "prod").productName,
    original.name,
  );
  assert.equal(
    updated.movements.find((m) => m.reference === "prod").bonusCents,
    7000,
  );
  assert.ok(
    !(await call("move", { ...sell, revision: 1, reference: "fresh" }, barber))
      .error,
  );
  const remove = { id: 1, active: 0, revision: 1 };
  assert.ok((await call("archiveProduct", remove, barber)).error);
  assert.ok(!(await call("archiveProduct", remove, admin)).error);
  assert.ok(
    (await call("move", { ...sell, reference: "removed" }, barber)).error,
  );
  const hidden = await call("data", {}, barber);
  assert.ok(!hidden.products.some((p) => p.id === 1));
  assert.equal(hidden.movements.find((m) => m.reference === "fresh").total, 71);
  assert.equal(
    hidden.movements.find((m) => m.reference === "fresh").bonusCents,
    355,
  );
  assert.ok(
    !(await call("archiveProduct", { id: 1, active: 1, revision: 2 }, admin))
      .error,
  );
  assert.equal(
    (await call("data", {}, barber)).products.find((p) => p.id === 1).stock,
    original.stock - 2,
  );
  console.log("OK");
}
test().finally(() => proc.kill());
