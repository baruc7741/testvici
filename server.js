const express = require("express"),
  app = express(),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const db = new (require("node:sqlite").DatabaseSync)(
  process.env.DB || "vicio.db",
);
const all = (q, ...p) => db.prepare(q).all(...p),
  one = (...a) => all(...a)[0],
  run = (q, ...p) => db.prepare(q).run(...p);
const token = () => crypto.randomBytes(24).toString("hex");
function hash(p, s = token()) {
  return s + ":" + crypto.scryptSync(p, s, 64).toString("hex");
}
function now() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/La_Paz",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .map(({ type, value }) => [type, value]),
  );
  return {
    today: `${parts.year}-${parts.month}-${parts.day}`,
    minute: Number(parts.hour) * 60 + Number(parts.minute),
  };
}
if (!one("select 1 from sqlite_master where name='users'")) {
  db.exec(fs.readFileSync("schema.sql", "utf8"));
  let keys = "";
  for (let [i, n] of [
    "Administración",
    "Mateo Cruz",
    "Diego Reyes",
    "Leo Vargas",
  ].entries()) {
    let login = i ? "barbero" + i : "admin",
      p = token().slice(0, 14);
    keys += login + " " + p + "\n";
    run(
      "insert into users(name,login,hash,role) values(?,?,?,?)",
      n,
      login,
      hash(p),
      i ? "barber" : "admin",
    );
  }
  fs.writeFileSync("accesos.txt", keys, { mode: 0o600 });
}
if (!one("select 1 from sqlite_master where name='branches'"))
  db.exec(fs.readFileSync("branches.sql", "utf8"));
const check = (x, msg = "Datos inválidos") => {
  if (!x) throw Error(msg);
};
function str(s) {
  check(typeof s === "string" && s.trim() && s.length <= 100);
  return s.trim();
}
function num(x, min = 0, max = 1000000) {
  check(Number.isInteger(x) && x >= min && x <= max);
  return x;
}
function valid(day) {
  check(
    /^\d{4}-\d\d-\d\d$/.test(day) &&
      !isNaN(Date.parse(day)) &&
      new Date(day).toISOString().startsWith(day),
  );
  return new Date(day).getUTCDay() || 7;
}
if (!one("select 1 from sqlite_master where name='receipts'")) {
  db.exec(fs.readFileSync("team.sql", "utf8"));
  const pw = token().slice(0, 14);
  const login = one("select id from users where login='caja'")
    ? "caja-" + token().slice(0, 6)
    : "caja";
  run(
    "insert into users(name,login,hash,role) values('Caja',?,?,'cashier')",
    login,
    hash(pw),
  );
  fs.appendFileSync("accesos.txt", login + " " + pw + "\n", { mode: 0o600 });
}
if (!one("select 1 from sqlite_master where name='appearance'")) {
  db.exec(`BEGIN IMMEDIATE;
 CREATE TABLE appearance(id INTEGER PRIMARY KEY CHECK(id=1),settings TEXT NOT NULL);
 ALTER TABLE products ADD COLUMN photo TEXT;
 ALTER TABLE users ADD COLUMN salesRate REAL NOT NULL DEFAULT 0;
 ALTER TABLE movements ADD COLUMN salesRate REAL NOT NULL DEFAULT 0;
 ALTER TABLE movements ADD COLUMN bonusCents INTEGER NOT NULL DEFAULT 0;
 COMMIT;`);
}
function brandImage(value, logo) {
  if (!value) return "";
  if (
    logo &&
    /^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i.test(value) &&
    typeof value === "string"
  )
    return value;
  check(
    typeof value === "string" &&
      value.length < 1850000 &&
      /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/]+=*$/.test(value),
    "Imagen inválida o demasiado grande",
  );
  return value;
}
if (!one("select 1 from pragma_table_info('products') where name='active'")) {
  db.exec(`BEGIN IMMEDIATE;
 ALTER TABLE products ADD COLUMN active INTEGER NOT NULL DEFAULT 1;
 ALTER TABLE products ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE movements ADD COLUMN productName TEXT;
 UPDATE movements SET productName=(SELECT name FROM products WHERE id=movements.product);
 COMMIT;`);
}
function productPrice(value) {
  check(
    Number.isFinite(value) &&
      value >= 0 &&
      value <= 1000000 &&
      Number(value.toFixed(2)) === value,
    "Precio inválido. Usa como máximo dos decimales.",
  );
  return value;
}
function updatePhoto(type, id, photo) {
  if (photo === undefined) return;
  const table =
    type === "service" ? "services" : type === "product" ? "products" : "users";
  const prev = one(
    "select photo from " +
      table +
      " where id=?" +
      (table === "users" ? " and role='barber'" : ""),
    num(id),
  );
  check(prev);
  let key = null;
  if (photo !== null) {
    check(
      typeof photo === "string" &&
        photo.length < 400000 &&
        photo.startsWith("data:image/jpeg;base64,"),
      "Imagen demasiado grande o inválida",
    );
    const bytes = Buffer.from(photo.split(",")[1], "base64");
    check(
      bytes.readUInt16BE(0) === 0xffd8 &&
        bytes.readUInt16BE(bytes.length - 2) === 0xffd9,
      "JPEG inválido",
    );
    key = token();
    run("insert into photos values(?,?)", key, bytes);
  }
  run("update " + table + " set photo=? where id=?", key, id);
  if (prev.photo) run("delete from photos where id=?", prev.photo);
}
const attempts = new Map();
function api(req, res) {
  const d = req.body,
    { action, id, day, start } = d,
    { today, minute } = now();
  let sid = req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || "";
  let u = one(
    "select users.id,role,name,salesRate from sessions join users on users.id=user where token=? and expires>? and active=1",
    sid,
    Date.now(),
  );
  let admin = u?.role === "admin",
    desk = admin || u?.role === "cashier",
    staff = desk || u?.role === "barber";
  if (action === "appearance") {
    check(admin, "Solo administración puede modificar la apariencia");
    if (d.reset === true) {
      run("delete from appearance");
      return;
    }
    const nombre = str(d.nombre);
    check(
      nombre.length <= 60 && typeof d.lema === "string" && d.lema.length <= 80,
    );
    check(typeof d.color === "string" && /^#[a-f0-9]{6}$/i.test(d.color));
    check(["salon", "tools", "custom", "logo", "plain"].includes(d.mode));
    const logo = brandImage(d.logo, true),
      background = brandImage(d.background, false);
    check(d.mode !== "custom" || background, "Selecciona una foto de fondo");
    check(d.mode !== "logo" || logo, "Selecciona un logo");
    const settings = {
      nombre,
      lema: d.lema,
      color: d.color,
      logo,
      background,
      mode: d.mode,
      opacity: num(d.opacity, 5, 55),
    };
    run(
      "insert or replace into appearance values(1,?)",
      JSON.stringify(settings),
    );
    return;
  }
  if (action === "logout") {
    run("delete from sessions where token=?", sid);
    res.clearCookie("sid");
    return;
  }
  if (["login", "register"].includes(action)) {
    let k = req.ip,
      t = attempts.get(k) || [];
    t = t.filter((x) => Date.now() - x < 60000);
    check(t.length < 20, "Espera un minuto");
    t.push(Date.now());
    attempts.set(k, t);
    let login = str(d.login).toLowerCase(),
      pw = str(d.password);
    if (action === "register") {
      check(pw.length >= 10, "Usa al menos 10 caracteres");
      check(
        !one("select id from users where login=?", login),
        "Usuario no disponible",
      );
      run(
        "insert into users(name,login,hash,role) values(?,?,?,'client')",
        str(d.name),
        login,
        hash(pw),
      );
    }
    let a = one("select * from users where login=? and active=1", login);
    check(a && hash(pw, a.hash.split(":")[0]) === a.hash, "Acceso incorrecto");
    sid = token();
    run("insert into sessions values(?,?,?)", sid, a.id, Date.now() + 43200000);
    res.cookie("sid", sid, {
      httpOnly: true,
      sameSite: "strict",
      secure: req.secure || req.headers["x-forwarded-proto"] === "https",
      maxAge: 43200000,
    });
    return;
  }
  if (action === "data") {
    let services = all("select * from services where active=1"),
      barbers = all(
        "select id,name,photo,branch,days,start,end,active" +
          (admin ? ",rate,login,salesRate" : "") +
          " from users where role='barber'" +
          (admin ? "" : " and active=1"),
      );
    let appointments = desk
      ? all("select * from appointments")
      : staff
        ? all("select * from appointments where barber=?", u.id)
        : all(
            "select * from appointments where client=? or secret in (select value from json_each(?))",
            u?.id || 0,
            JSON.stringify(d.keys || []),
          );
    return {
      today,
      minute,
      u,
      branches: all("select * from branches"),
      services,
      barbers,
      appointments: appointments.map((a) => ({
        ...a,
        paid:
          !!a.legacy ||
          !!one("select 1 from receipts where appointment=?", a.id),
        items: all(
          "select service,name,price,minutes from appointment_items where appointment=? order by rowid",
          a.id,
        ),
      })),
      ...(admin && {
        cashiers: all(
          "select id,name,login,active from users where role='cashier'",
        ),
      }),
      ...(desk && {
        receipts: all(
          "select r.*,u.name as cashier from receipts r join users u on u.id=r.operator order by r.id desc",
        ).map((r) => ({ ...r, items: JSON.parse(r.items) })),
      }),
      ...(staff && {
        products: all(
          "select * from products" + (admin ? "" : " where active=1"),
        ),
        movements: all(
          "select m.*,u.name as vendor from movements m left join users u on m.seller=u.id" +
            (desk ? "" : " where m.seller=?"),
          ...(desk ? [] : [u.id]),
        ),
      }),
    };
  }
  let old = d.secret
    ? one("select * from appointments where secret=?", str(d.secret))
    : null;
  if (d.secret)
    check(
      old && (!staff || desk || old.barber === u.id),
      "Reserva no disponible",
    );
  if (old)
    check(
      !old.legacy && !one("select 1 from receipts where appointment=?", old.id),
      "Esta cita ya fue cobrada",
    );
  if (action === "status") {
    check(
      old &&
        ["Pendiente", "En curso", "Completada", "Cancelada"].includes(d.status),
    );
    check(
      staff || (old.status === "Pendiente" && d.status === "Cancelada"),
      "No autorizado",
    );
    check(
      old.status !== "Cancelada" && (old.service || d.status === "Cancelada"),
      "Registro cerrado",
    );
    run("update appointments set status=? where id=?", d.status, old.id);
    return;
  }
  if (["slots", "book"].includes(action)) {
    let weekday = valid(day),
      b = one(
        "select * from users where id=? and active=1 and role='barber'",
        num(d.barber),
      );
    check(b && (desk || !staff || b.id === u.id), "Barbero no disponible");
    const block = staff && d.block === true;
    check(
      block || b.branch === d.branch,
      "El barbero no pertenece a esa sucursal",
    );
    const items = [];
    let s = { minutes: 0, price: 0, name: "Bloqueo" };
    if (block) {
      check(!old);
      s.minutes = num(d.minutes, 1, 720);
    } else {
      check(
        Array.isArray(d.services) &&
          d.services.length &&
          new Set(d.services).size === d.services.length,
        "Selecciona servicios distintos",
      );
      for (const id of d.services) {
        const item = one(
          "select * from services where active=1 and id=?",
          num(id),
        );
        check(item, "Servicio no disponible. Actualiza la página.");
        items.push(item);
        s.minutes += item.minutes;
        s.price += item.price;
      }
      s.id = items[0].id;
      s.name = items.map((i) => i.name).join(" + ");
      s.cut = Number(items.some((i) => i.cut));
      check(
        d.price === s.price && d.duration === s.minutes,
        "Cambió el precio o la duración. Actualiza la página y revisa el total.",
      );
    }
    if (old)
      check(
        old.status === "Pendiente" && old.service,
        "No se puede reprogramar",
      );
    let busy = all(
      "select start,end from appointments where barber=? and day=? and status!='Cancelada' and id!=?",
      b.id,
      day,
      old?.id || 0,
    );
    let free = (m) =>
      day >= today &&
      (day !== today || m >= minute) &&
      b.days.includes(String(weekday)) &&
      m >= b.start &&
      m + s.minutes <= b.end &&
      !busy.some((a) => m < a.end && m + s.minutes > a.start);
    if (action === "slots") {
      let slots = [];
      for (let m = b.start; m < b.end; m += 15) slots.push([m, free(m)]);
      return { slots };
    }
    check(free(num(start)), "Horario no disponible. Elige otro.");
    let key = old?.secret || token(),
      phone = s.id ? str(d.phone) : "";
    check(
      !s.id ||
        (/^[+() 0-9-]+$/.test(phone) && phone.replace(/\D/g, "").length >= 7),
      "Teléfono inválido",
    );
    let values = [
      b.id,
      s.id || null,
      day,
      start,
      start + s.minutes,
      str(d.name),
      phone,
      s.price,
      b.rate,
      s.name,
      s.cut || 0,
      b.branch,
      key,
    ];
    if (old)
      run(
        "update appointments set barber=?,service=?,day=?,start=?,end=?,name=?,phone=?,price=?,rate=?,title=?,cut=?,branch=? where secret=?",
        ...values,
      );
    else
      run(
        "insert into appointments(barber,service,day,start,end,name,phone,price,rate,title,cut,branch,secret,client) values(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        ...values,
        staff ? null : u?.id || null,
      );
    const appointment = one(
      "select id from appointments where secret=?",
      key,
    ).id;
    run("delete from appointment_items where appointment=?", appointment);
    for (const i of items)
      run(
        "insert into appointment_items values(?,?,?,?,?)",
        appointment,
        i.id,
        i.name,
        i.price,
        i.minutes,
      );
    return { key, price: s.price, minutes: s.minutes };
  }

  if (action === "charge") {
    check(desk, "No autorizado");
    check(
      Number.isFinite(d.total) &&
        d.total >= 0 &&
        d.total <= 1000000 &&
        Number(d.total.toFixed(2)) === d.total,
      "Total inválido",
    );
    check(["Efectivo", "QR", "Tarjeta"].includes(d.method));
    const ref = str(d.reference);
    check(
      !one("select 1 from receipts where reference=?", ref),
      "Cobro ya registrado",
    );
    let b, items, name;
    if (d.appointment) {
      const a = one(
        "select * from appointments where id=?",
        num(d.appointment),
      );
      check(
        a?.service && !a.legacy && a.status !== "Cancelada" && a.day <= today,
        "La cita no se puede cobrar",
      );
      check(
        !one("select 1 from receipts where appointment=?", a.id),
        "Esta cita ya fue cobrada",
      );
      b = { id: a.barber, rate: a.rate, branch: a.branch };
      name = a.name;
      items = all(
        "select service,name,price,minutes from appointment_items where appointment=? order by rowid",
        a.id,
      );
      check(
        JSON.stringify(items.map((i) => i.service)) ===
          JSON.stringify(d.services),
        "Cambió la reserva. Actualiza la agenda.",
      );
      run("update appointments set status='Completada' where id=?", a.id);
    } else {
      b = one(
        "select * from users where id=? and role='barber' and active=1",
        num(d.barber),
      );
      check(b && b.branch === d.branch, "Revisa la sucursal y el barbero");
      name = d.name ? str(d.name) : "Cliente sin reserva";
      check(
        Array.isArray(d.services) &&
          d.services.length &&
          new Set(d.services).size === d.services.length,
        "Selecciona los servicios realizados",
      );
      items = d.services.map((id) =>
        one(
          "select id as service,name,price,minutes from services where id=? and active=1",
          num(id),
        ),
      );
      check(items.every(Boolean), "Servicio no disponible");
    }
    check(
      items.reduce((n, i) => n + i.price, 0) === d.quoted,
      "Cambió la tarifa. Revisa el total.",
    );
    const cut = d.appointment
      ? one("select cut from appointments where id=?", d.appointment).cut
      : Number(
          items.some(
            (i) => one("select cut from services where id=?", i.service).cut,
          ),
        );
    const result = run(
      "insert into receipts(reference,appointment,operator,barber,branch,day,minute,name,items,price,rate,cut,method) values(?,?,?,?,?,?,?,?,?,?,?,?,?)",
      ref,
      d.appointment || null,
      u.id,
      b.id,
      b.branch,
      today,
      minute,
      name,
      JSON.stringify(items),
      d.total,
      b.rate,
      cut,
      d.method,
    );
    return { number: result.lastInsertRowid };
  }
  check(
    admin || (staff && action === "move" && d.kind === "Venta"),
    "No autorizado",
  );
  if (action === "cashier") {
    const name = str(d.name),
      login = str(d.login).toLowerCase();
    check(
      !one("select 1 from users where login=? and id!=?", login, id || 0),
      "Usuario ocupado",
    );
    if (!id || d.password)
      check(str(d.password).length >= 10, "Clave demasiado corta");
    if (id) {
      check(one("select 1 from users where id=? and role='cashier'", num(id)));
      run(
        "update users set name=?,login=?,active=? where id=?",
        name,
        login,
        num(d.active, 0, 1),
        id,
      );
      if (d.password)
        run("update users set hash=? where id=?", hash(d.password), id);
      if (!d.active || d.password) run("delete from sessions where user=?", id);
    } else
      run(
        "insert into users(name,login,hash,role) values(?,?,?,'cashier')",
        name,
        login,
        hash(d.password),
      );
    return;
  }
  if (action === "branch") {
    const name = str(d.name),
      address = d.address ? str(d.address) : "";
    check(
      !one("select id from branches where name=? and id!=?", name, id || 0),
      "Ya existe una sucursal con ese nombre",
    );
    if (id)
      run(
        "update branches set name=?,address=? where id=?",
        name,
        address,
        num(id),
      );
    else run("insert into branches(name,address) values(?,?)", name, address);
  } else if (action === "service") {
    let p = [
      str(d.name),
      num(d.price),
      num(d.minutes, 1, 720),
      num(d.cut, 0, 1),
    ];
    if (id)
      run(
        "update services set name=?,price=?,minutes=?,cut=?,active=? where id=?",
        ...p,
        num(d.active, 0, 1),
        id,
      );
    else
      run("insert into services(name,price,minutes,cut) values(?,?,?,?)", ...p);
    updatePhoto(
      action,
      id || one("select last_insert_rowid() as id").id,
      d.photo,
    );
  } else if (action === "barber") {
    check(
      one("select id from branches where id=?", num(d.branch)),
      "Sucursal inválida",
    );
    const rate = d.salesRate ?? 0;
    check(
      Number.isFinite(rate) &&
        rate >= 0 &&
        rate <= 100 &&
        Number(rate.toFixed(2)) === rate,
      "Porcentaje de venta inválido",
    );
    check(/^[1-7]+$/.test(d.days) && start < d.end, "Revisa días y horario");
    let p = [
      str(d.name),
      str(d.login).toLowerCase(),
      d.days,
      num(start, 0, 1439),
      num(d.end, 1, 1440),
      num(d.rate, 0, 100),
      num(d.active, 0, 1),
      d.branch,
      rate,
    ];
    check(
      !one("select id from users where login=? and id!=?", p[1], id || 0),
      "Usuario ocupado",
    );
    if (!id || d.password)
      check(str(d.password).length >= 10, "Clave demasiado corta");
    if (id) {
      let pending = all(
        "select day,start,end,branch from appointments where barber=? and day>=? and status in ('Pendiente','En curso') and service is not null",
        id,
        today,
      );
      check(
        pending.every(
          (a) =>
            a.branch === d.branch &&
            d.active &&
            d.days.includes(String(valid(a.day))) &&
            a.start >= start &&
            a.end <= d.end,
        ),
        "Reprograma primero las citas afectadas",
      );
      run(
        "update users set name=?,login=?,days=?,start=?,end=?,rate=?,active=?,branch=?,salesRate=? where id=? and role='barber'",
        ...p,
        id,
      );
      if (d.password)
        run(
          "update users set hash=? where id=? and role='barber'",
          hash(d.password),
          id,
        );
      if (!d.active || d.password) run("delete from sessions where user=?", id);
    } else
      run(
        "insert into users(name,login,days,start,end,rate,active,branch,salesRate,hash,role) values(?,?,?,?,?,?,?,?,?,?,'barber')",
        ...p,
        hash(d.password),
      );
    updatePhoto(
      action,
      id || one("select last_insert_rowid() as id").id,
      d.photo,
    );
  } else if (action === "archiveProduct") {
    const active = num(d.active, 0, 1);
    const change = run(
      "update products set active=?,revision=revision+1 where id=? and active!=? and revision=?",
      active,
      num(id),
      active,
      num(d.revision),
    );
    check(change.changes, "El producto cambió. Actualiza el inventario.");
  } else if (action === "product") {
    if (id) {
      const change = run(
        "update products set name=?,price=?,minimum=?,revision=revision+1 where id=? and active=1 and revision=?",
        str(d.name),
        productPrice(d.price),
        num(d.minimum),
        num(id),
        num(d.revision),
      );
      check(change.changes, "El producto cambió. Actualiza el inventario.");
      updatePhoto(action, id, d.photo);
      return;
    }
    const product = run(
      "insert into products(name,stock,minimum,price) values(?,?,?,?)",
      str(d.name),
      num(d.stock),
      num(d.minimum),
      productPrice(d.price),
    );
    updatePhoto(action, product.lastInsertRowid, d.photo);
  } else if (action === "move") {
    let p = one("select * from products where id=?", num(id)),
      q = num(d.qty, 1);
    check(p?.active, "El producto ya no está disponible.");
    check(
      d.revision === undefined || p.revision === d.revision,
      "El producto cambió. Actualiza la página y revisa su precio.",
    );
    check(["Venta", "Entrada", "Salida"].includes(d.kind));
    if (d.reference)
      check(
        !one("select 1 from movements where reference=?", str(d.reference)),
        "Venta ya registrada",
      );
    const salesRate =
      d.kind === "Venta" && u.role === "barber" ? u.salesRate : 0;
    const totalCents = d.kind === "Venta" ? q * Math.round(p.price * 100) : 0;
    const bonusCents = Number(
      (BigInt(totalCents) * BigInt(Math.round(salesRate * 100)) + 5000n) /
        10000n,
    );
    let delta = d.kind === "Entrada" ? q : -q;
    check(p.stock + delta >= 0, "Stock insuficiente");
    run("update products set stock=stock+? where id=?", delta, id);
    run(
      "insert into movements(product,day,kind,qty,total,seller,reference,salesRate,bonusCents,productName) values(?,?,?,?,?,?,?,?,?,?)",
      id,
      today,
      d.kind,
      q,
      totalCents / 100,
      u.id,
      d.reference || null,
      salesRate,
      bonusCents,
      p.name,
    );
  } else check(false);
}
app.get("/photos/:id", (req, res) => {
  const img = one("select jpeg from photos where id=?", req.params.id);
  if (!img) return res.sendStatus(404);
  res
    .set("X-Content-Type-Options", "nosniff")
    .type("image/jpeg")
    .send(Buffer.from(img.jpeg));
});
app.get("/appearance.json", (_req, res) =>
  res
    .set("Cache-Control", "no-store")
    .type("json")
    .send(one("select settings from appearance")?.settings || "null"),
);
app.use(express.static("public"), express.json({ limit: "4mb" }));
app.post("/api", (req, res) => {
  db.exec("BEGIN IMMEDIATE");
  try {
    check(req.is("application/json"));
    let result = api(req, res);
    db.exec("COMMIT");
    res.json(result || {});
  } catch (e) {
    db.exec("ROLLBACK");
    res.status(400).json({
      error:
        e.code || e instanceof TypeError ? "Solicitud inválida" : e.message,
    });
  }
});
app.listen(process.env.PORT || 3000);
