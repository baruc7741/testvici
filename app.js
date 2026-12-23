const $ = (s) => document.querySelector(s),
  main = $("main");
let D = {},
  staff,
  admin,
  page = "",
  step = 0,
  d = {},
  date = "",
  week = false,
  filter = 0,
  state = "",
  timer,
  revision = 0;
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;")
    .replaceAll(">", "&gt;");
const icon = (x) => '<i data-lucide="' + x + '"></i>',
  btn = (label, code, c = "", off = false) =>
    '<button type="button" class="' +
    c +
    '" onclick="' +
    esc(code) +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    label +
    "</button>";
const pad = (n) => String(n).padStart(2, "0"),
  time = (n) => pad(Math.floor(n / 60)) + ":" + pad(n % 60),
  shift = (date, n) =>
    new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
const boliviaToday = () => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/La_Paz",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    })
      .formatToParts(new Date())
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
};
const fmt = (
  day,
  opts = { weekday: "short", day: "numeric", month: "short" },
) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("es-BO", {
    ...opts,
    timeZone: "America/La_Paz",
  });
const money = (n) =>
    "Bs " +
    n.toLocaleString("es-BO", {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    }),
  barber = (id) => D.barbers.find((b) => b.id === id)?.name || "Barbero #" + id,
  branchName = (id) => D.branches.find((b) => b.id === id)?.name || "",
  teamAt = (id) =>
    D.barbers.filter(
      (b) => b.active && b.branch === id && (!staff || desk || b.id === D.u.id),
    ),
  chosen = () => D.services.filter((s) => d.services.includes(s.id));
function quote() {
  const items = chosen();
  d.price = items.reduce((n, s) => n + s.price, 0);
  d.duration = items.reduce((n, s) => n + s.minutes, 0);
  return {
    price: d.price,
    minutes: d.duration,
    name: items.map((s) => s.name).join(" + "),
  };
}
function updateQuote() {
  d.services = Array.from(
    document.querySelectorAll(".option input:checked"),
    (e) => +e.value,
  );
  quote();
  const count = d.services.length;
  $("#amount").textContent = money(d.price);
  $("#duration").textContent =
    count +
    " servicio" +
    (count === 1 ? "" : "s") +
    " · " +
    d.duration +
    " min";
  $("#continue").disabled = !count || !teamAt(d.branch).length;
}
function catalog() {
  const branches = D.branches.filter(
    (b) => !staff || desk || teamAt(b.id).length,
  );
  const branch = branches.find((b) => b.id === d.branch);
  const available = teamAt(d.branch).length;
  const names = [
    "Corte de pelo",
    "Tinte",
    "Limpieza facial",
    "Ondulación",
    "Perfilado de cejas",
    "Perfilado de barba",
  ];
  const icons = [
    "scissors",
    "paintbrush",
    "sparkles",
    "waves",
    "scan-eye",
    "brush",
  ];
  const rank = (s) => (names.includes(s.name) ? names.indexOf(s.name) : 6);
  const list = D.services.slice().sort((a, b) => rank(a) - rank(b));
  const options = list
    .map(
      (s) =>
        `<label class="option">${portrait(s, '<span class="symbol">' + icon(icons[rank(s)] || "scissors") + "</span>")}<div><strong>${esc(s.name)}</strong><div class="muted">${s.minutes} min</div></div><b>${money(s.price)}</b><input type="checkbox" value="${s.id}" onchange="updateQuote()" ${d.services.includes(s.id) ? "checked" : ""}></label>`,
    )
    .join("");
  quote();
  return `<div class="place"><h2>Elige tus servicios</h2><label>${icon("map-pin")} Sucursal ${select(
    "sucursal",
    branches.map((b) => [b.id, b.name]),
    d.branch,
    "d.branch=+this.value;delete d.barber;render()",
  )}</label></div>
 ${branch?.address ? "<p>" + esc(branch.address) + "</p>" : ""}
 ${available ? "" : "<p class=gold>Esta sucursal aún no tiene barberos disponibles.</p>"}
 <div class="options">${options}</div>
 <div class="checkout"><div aria-live="polite"><strong>Total <span id="amount">${money(d.price)}</span></strong><div id="duration" class="muted">${d.services.length} servicio${d.services.length === 1 ? "" : "s"} · ${d.duration} min</div></div>
 <button id="continue" class="primary" onclick="next(1)" ${available && d.services.length ? "" : "disabled"}>Continuar ${icon("arrow-right")}</button></div>`;
}
function toast(msg) {
  clearTimeout(timer);
  $("aside").hidden = false;
  $("aside").textContent = msg;
  timer = setTimeout(() => ($("aside").hidden = true), 4200);
}
async function api(action, data = {}) {
  try {
    let r = await fetch("./api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, action }),
      }),
      j = await r.json();
    if (j.error) throw Error(j.error);
    return j;
  } catch (e) {
    if (!location.hostname.endsWith("github.io"))
      toast(e.message);
    throw e;
  }
}
function demoData() {
  return {
    u: null,
    today: boliviaToday(),
    branches: [{ id: 1, name: "VICIO", address: "Paseo de Vinto 2do piso" }],
    barbers: [
      { id: 1, name: "Mateo Cruz", active: true, branch: 1 },
      { id: 2, name: "Diego Reyes", active: true, branch: 1 },
      { id: 3, name: "Leo Vargas", active: true, branch: 1 },
    ],
    services: [
      { id: 1, name: "Corte de pelo", minutes: 45, price: 40, active: true, photo: "1.jpg" },
      { id: 2, name: "Tinte", minutes: 120, price: 250, active: true, photo: "2.jpg" },
      { id: 3, name: "Limpieza facial", minutes: 60, price: 120, active: true, photo: "3.jpg" },
    ],
    appointments: [],
    receipts: [],
    products: [],
    movements: [],
  };
}
async function refresh() {
  if (location.hostname.endsWith("github.io"))
    D = demoData();
  else
    D = await api("data", { keys: JSON.parse(localStorage.keysVicio || "[]") });
  // Adapt only the original example service, never client or staff names.
  for (const item of D.services) adaptRitual(item);
  for (const record of [...D.appointments, ...(D.receipts || [])]) {
    if (record.items.some(adaptRitual) && record.title)
      record.title = record.items.map((i) => i.name).join(" + ");
  }
  admin = D.u?.role === "admin";
  desk = admin || D.u?.role === "cashier";
  staff = desk || D.u?.role === "barber";
  date ||= D.today;
}
async function go(p = "") {
  await refresh();
  page = p || (staff ? "Agenda" : "Reserva");
  step = 0;
  d = {
    services: [],
    branch: D.branches.find((b) => teamAt(b.id).length)?.id || 1,
    day: date < D.today ? D.today : date,
  };
  render();
  scrollTo(0, 0);
}
function render() {
  revision++;
  $("#hero").hidden = page !== "Reserva" || staff;
  $("header").innerHTML =
    btn(esc(marca.nombre), "go()", "logo") +
    '<div class="flex">' +
    (staff
      ? esc(D.u.name)
      : btn(
          icon("calendar-days") + "Mis reservas",
          "go('Mis reservas')",
          "plain",
        )) +
    btn(
      icon(D.u ? "log-out" : "user-round") + (D.u ? "Salir" : "Ingresar"),
      D.u
        ? "api('logout').then(()=>{date='';filter=0;state='';go()})"
        : "go('Ingresar')",
      "outline",
    ) +
    "</div>";
  if (marca.logo) {
    const image = new Image();
    image.alt = "";
    image.onload = () => {
      if (image.naturalWidth) image.hidden = false;
    };
    image.hidden = true;
    image.src = assetPath(marca.logo);
    $(".logo").prepend(image);
  }
  let tabs = staff
    ? '<div class="flex toolbar">' +
      [
        "Agenda",
        ...(desk ? ["Caja"] : []),
        "Ventas",
        ...(admin
          ? [
              "Reportes",
              "Sucursales",
              "Cajeros",
              "Barberos",
              "Servicios",
              "Inventario",
              "Personalizar",
            ]
          : []),
      ]
        .map((x) => btn(x, "go('" + x + "')", page === x ? "chosen" : ""))
        .join("") +
      "</div>"
    : "";
  main.innerHTML =
    tabs + (page === "Reserva" ? booking() : "<h2>" + page + "</h2>" + panel());
  if ($("#sample")) paintDraft($(".editor"));
  lucide.createIcons();
  if (page === "Reserva" && step === 2) slots();
}
function next(n) {
  step = n;
  render();
  if (innerWidth < 741) main.scrollIntoView();
}
function booking() {
  let html =
    "<nav>" +
    ["Servicios", "Barbero", "Fecha y hora", "Tus datos"]
      .map(
        (x, i) =>
          (i ? "<b></b>" : "") +
          btn(
            "<i>" + (i < step ? "✓" : i + 1) + "</i>" + x,
            "next(" + i + ")",
            i <= step ? "gold" : "",
            i > step || (d.block && i < 2),
          ),
      )
      .join("") +
    "</nav>";
  if (!step) return html + catalog();
  if (d.block) d.branch = D.barbers.find((b) => b.id === d.barber)?.branch;
  else quote();
  html +=
    '<div class="box receipt"><strong>' +
    esc(branchName(d.branch)) +
    (step > 1 ? " · " + esc(barber(d.barber)) : "") +
    "</strong>";
  if (!d.block)
    html +=
      chosen()
        .map(
          (s) =>
            "<div class=row>" +
            esc(s.name) +
            "<span>" +
            money(s.price) +
            "</span></div>",
        )
        .join("") +
      "<strong class=row>Total · " +
      d.duration +
      " min<span>" +
      money(d.price) +
      "</span></strong>";
  html += "</div>";
  if (step === 1)
    return (
      html +
      '<h2>Elige tu barbero</h2><div class="grid">' +
      teamAt(d.branch)
        .map((b) =>
          btn(
            portrait(b, icon("scissors")) +
              esc(b.name) +
              " · " +
              time(b.start) +
              " – " +
              time(b.end),
            "d.barber=" + b.id + ";next(2)",
            "box",
          ),
        )
        .join("") +
      "</div>"
    );
  if (step === 2)
    return (
      html +
      "<h2>Fecha y hora</h2>" +
      (d.block
        ? (desk
            ? select(
                "barbero",
                D.barbers.filter((b) => b.active).map((b) => [b.id, b.name]),
                d.barber,
                "d.barber=+this.value;render()",
              )
            : "") +
          '<label>Duración en minutos<input type=number min=1 max=720 value="' +
          d.minutes +
          '" onchange="d.minutes=+this.value;slots()"></label>'
        : "") +
      "<div class=row>" +
      btn(
        "‹",
        "d.day=shift(d.day,-7)<D.today?D.today:shift(d.day,-7);render()",
        "",
        d.day === D.today,
      ) +
      '<input type=date min="' +
      D.today +
      '" value="' +
      d.day +
      '" onchange="if(this.value){d.day=this.value;render()}">' +
      btn("›", "d.day=shift(d.day,7);render()") +
      "</div><div class=days>" +
      Array.from({ length: 7 }, (_, i) => {
        let day = shift(d.day, i);
        return btn(
          fmt(day, { weekday: "short" }) + "\n" + day.slice(-2),
          "d.day='" + day + "';render()",
          i ? "" : "chosen",
        );
      }).join("") +
      "</div><p>Hora de Bolivia (BOT) · Los horarios tachados no están disponibles.</p><div class=slots>Consultando…</div>"
    );
  return (
    html +
    "<h3>" +
    fmt(d.day) +
    " · " +
    time(d.start) +
    "</h3>" +
    form(
      "book",
      field(
        d.block ? "Motivo" : "Nombre",
        "name",
        d.name || (!staff && D.u?.name) || "",
      ) + (d.block ? "" : field("Teléfono", "phone", d.phone, "tel")),
      d.block
        ? "Bloquear horario"
        : d.secret
          ? "Reprogramar"
          : "Confirmar reserva",
    )
  );
}
async function slots() {
  let r = ++revision,
    j = await api("slots", d);
  if (r !== revision) return;
  $(".slots").innerHTML =
    j.slots
      .map(([m, f]) => btn(time(m), "d.start=" + m + ";next(3)", "", !f))
      .join("") +
    (!j.slots.some((x) => x[1]) ? "<p>Sin disponibilidad</p>" : "");
}
setInterval(() => {
  if (document.hidden) return;
  if (page === "Reserva" && step === 2) slots();
  if (
    ["Agenda", "Mis reservas"].includes(page) &&
    !document.activeElement.matches("input,select")
  ) {
    let r = revision;
    refresh().then(() => {
      if (r === revision) {
        const offsets = Array.from(
          document.querySelectorAll(".weekwrap"),
          (e) => [e.scrollLeft, e.scrollTop],
        );
        render();
        document.querySelectorAll(".weekwrap").forEach((e, i) => {
          if (offsets[i]) e.scrollTo(...offsets[i]);
        });
      }
    });
  }
}, 5000);
function field(label, k, v = "", type = "text", extra = "required") {
  return (
    "<label>" +
    label +
    '<input name="' +
    k +
    '" type="' +
    type +
    '" value="' +
    esc(v) +
    '" ' +
    extra +
    "></label>"
  );
}
function select(k, options, value, code = "") {
  return (
    '<select aria-label="' +
    k +
    '" name="' +
    k +
    '" onchange="' +
    code +
    '">' +
    options
      .map(
        ([v, l]) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (v == value ? "selected" : "") +
          ">" +
          esc(l) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function form(action, fields, label = "Guardar", id = 0) {
  return (
    "<form class=form onsubmit=\"event.preventDefault();save(this,'" +
    action +
    "'," +
    id +
    ')">' +
    fields +
    "<button class=primary>" +
    label +
    "</button></form>"
  );
}
async function save(f, a, id) {
  let v = { id };
  for (let e of f.elements)
    if (e.name)
      v[e.name] =
        e.type === "number" ||
        ["active", "cut", "branch", "barber"].includes(e.name)
          ? +e.value
          : e.type === "time"
            ? e.valueAsNumber / 60000
            : e.value;
  if (a === "product" && id)
    v.revision = D.products.find((p) => p.id === id).revision;
  if (a === "move" || a === "charge") return submitSale(f, a, v);
  const photo = f.querySelector(".upload")?.dataset.photo;
  if (photo !== undefined) v.photo = photo || null;
  let result = await api(a, a === "book" ? { ...d, ...v } : v);
  if (a === "book") {
    if (!staff && !D.u)
      localStorage.keysVicio = JSON.stringify([
        ...JSON.parse(localStorage.keysVicio || "[]"),
        result.key,
      ]);
    date = d.day;
    filter = 0;
    state = "";
    let block = d.block;
    await go(staff ? "Agenda" : "Mis reservas");
    toast(block ? "Horario bloqueado" : "Reserva confirmada · " + fmt(date));
    return;
  }
  await go(["login", "register"].includes(a) ? "" : page);
  toast("Listo, cambios guardados");
}
const states = ["Pendiente", "En curso", "Completada", "Cancelada"];
async function change(id, status) {
  if (status === "Cancelada" && !confirm("¿Confirmas la cancelación?")) return;
  await api("status", {
    secret: D.appointments.find((a) => a.id === id).secret,
    status,
  });
  await go(page);
  toast("Estado actualizado");
}
function edit(id) {
  d = { ...D.appointments.find((a) => a.id === id) };
  if (d.day < D.today) d.day = D.today;
  page = "Reserva";
  d.services = d.items
    .map((i) => i.service)
    .filter((id) => D.services.some((s) => s.id === id));
  next(0);
  if (d.services.length !== d.items.length)
    toast("Un servicio ya no está disponible. Revisa la selección.");
}
function agenda() {
  let html = staff
    ? '<div class="flex toolbar">' +
      btn(
        "+ Nueva cita",
        "date=date<D.today?D.today:date;go('Reserva')",
        "primary",
      ) +
      btn(
        "Bloquear horario",
        "d={day:date,barber:filter||" +
          (desk ? D.barbers.find((b) => b.active)?.id : D.u.id) +
          ",block:true,minutes:60};page='Reserva';next(2)",
      ) +
      '</div><div class=flex><input type=date value="' +
      date +
      '" onchange="if(this.value){date=this.value;render()}">' +
      btn(week ? "Ver día" : "Ver semana", "week=!week;render()") +
      (desk
        ? select(
            "barbero",
            [
              [0, "Todos los barberos"],
              ...D.barbers.map((b) => [b.id, b.name]),
            ],
            filter,
            "filter=+this.value;render()",
          )
        : "") +
      select(
        "estado",
        [["", "Todos los estados"], ...states.map((s) => [s, s])],
        state,
        "state=this.value;render()",
      ) +
      "</div>"
    : btn("Nueva reserva", "go()", "primary");
  let list = D.appointments
    .filter(
      (a) =>
        !staff ||
        (a.day >= date &&
          a.day <= shift(date, week ? 6 : 0) &&
          (!filter || a.barber === filter) &&
          (!state || a.status === state)),
    )
    .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
  if (staff && week) html += weekGrid();
  return (
    html +
    (list
      .map(
        (a) =>
          "<div class=box><div class=row><strong>" +
          fmt(a.day) +
          " · " +
          time(a.start) +
          " – " +
          time(a.end) +
          "</strong><span>" +
          a.status +
          "</span></div>" +
          esc(branchName(a.branch)) +
          " · " +
          esc(a.title) +
          " · " +
          esc(barber(a.barber)) +
          " · " +
          money(a.price) +
          "<p>" +
          esc(a.name) +
          " " +
          esc(a.phone) +
          "</p><div class=flex>" +
          (a.paid && !a.legacy && desk
            ? "<span>Importe recibido · " +
              money(
                D.receipts.find((r) => r.appointment === a.id)?.price ??
                  a.price,
              ) +
              "</span>"
            : "") +
          (a.status === "Pendiente" && a.service
            ? btn("Reprogramar", "edit(" + a.id + ")")
            : "") +
          (a.paid
            ? a.legacy
              ? "<span>Histórico</span>"
              : "<span>Cobrado</span>"
            : desk && a.service && a.day <= D.today && a.status !== "Cancelada"
              ? btn("Cobrar", "chargeFor(" + a.id + ")", "primary")
              : "") +
          (a.paid || a.status === "Cancelada"
            ? ""
            : (staff && a.service ? states : ["Cancelada"])
                .filter(
                  (s) => s !== a.status && (staff || a.status === "Pendiente"),
                )
                .map((s) =>
                  btn(
                    s === "Cancelada" ? "Cancelar" : s,
                    "change(" + a.id + ",'" + s + "')",
                  ),
                )
                .join("")) +
          "</div></div>",
      )
      .join("") || "<p>No hay reservas para mostrar.</p>")
  );
}
function panel() {
  if (page === "Personalizar" && admin) return appearancePanel();
  if (page === "Cajeros" && admin) return cashierProfiles();
  if (page === "Ventas" && staff) return productsPanel();
  if (page === "Caja" && desk) return cashPanel();
  if (["Agenda", "Mis reservas"].includes(page)) return agenda();
  if (["Ingresar", "Crear cuenta"].includes(page)) {
    let login = page === "Ingresar";
    return (
      form(
        login ? "login" : "register",
        (login ? "" : field("Nombre", "name")) +
          field("Usuario", "login") +
          field("Contraseña", "password", "", "password"),
        login ? "Ingresar" : "Registrarme",
      ) +
      btn(
        login ? "Crear cuenta de cliente" : "Ya tengo cuenta",
        login ? "go('Crear cuenta')" : "go('Ingresar')",
        "plain gold",
      )
    );
  }
  let name = (x) => field("Nombre", "name", x.name),
    price = (x) =>
      field("Precio (Bs)", "price", x.price, "number", "required min=0");
  if (page === "Sucursales")
    return [{}, ...D.branches]
      .map(
        (x) =>
          "<details class=box><summary>" +
          esc(x.name || "+ Nueva sucursal") +
          (x.id ? " · " + teamAt(x.id).length + " barberos" : "") +
          "</summary>" +
          form(
            "branch",
            name(x) +
              field("Dirección (opcional)", "address", x.address, "text", ""),
            "Guardar",
            x.id,
          ) +
          (x.id
            ? "<p>" +
              teamAt(x.id)
                .map((b) => esc(b.name))
                .join(" · ") +
              "</p>" +
              btn("Asignar desde Barberos", "go('Barberos')")
            : "") +
          "</details>",
      )
      .join("");
  if (page === "Servicios")
    return [...D.services, {}]
      .map(
        (x) =>
          "<details class=box><summary>" +
          esc(x.name || "+ Nuevo servicio") +
          " " +
          (x.id ? money(x.price) + " · " + x.minutes + " min" : "") +
          "</summary>" +
          form(
            "service",
            upload(x) +
              name(x) +
              price(x) +
              field("Minutos", "minutes", x.minutes, "number") +
              select(
                "cut",
                [
                  [1, "Incluye corte"],
                  [0, "Sin corte"],
                ],
                x.cut ?? 1,
              ) +
              (x.id
                ? select(
                    "active",
                    [
                      [1, "Activo"],
                      [0, "Eliminar del catálogo"],
                    ],
                    1,
                  )
                : ""),
            "Guardar",
            x.id,
          ) +
          "</details>",
      )
      .join("");
  if (page === "Barberos")
    return [...D.barbers, {}]
      .map(
        (x) =>
          "<details class=box><summary>" +
          esc(x.name || "+ Nuevo barbero") +
          (x.id ? " · " + esc(branchName(x.branch)) : "") +
          (x.active === 0 ? " · Inactivo" : "") +
          "</summary>" +
          form(
            "barber",
            upload(x) +
              name(x) +
              "<label>Sucursal" +
              select(
                "branch",
                D.branches.map((b) => [b.id, b.name]),
                x.branch || 1,
              ) +
              "</label>" +
              field("Usuario", "login", x.login) +
              field(
                "Clave de 10 caracteres o más" +
                  (x.id ? " (vacía para conservar)" : ""),
                "password",
                "",
                "password",
                x.id ? "" : "required",
              ) +
              field(
                "Días trabajados (1 lunes a 7 domingo)",
                "days",
                x.days || "123456",
              ) +
              field("Inicio", "start", time(x.start ?? 540), "time") +
              field("Fin", "end", time(x.end ?? 1200), "time") +
              field(
                "Comisión de servicios (%)",
                "rate",
                x.rate ?? 40,
                "number",
              ) +
              field(
                "Incentivo por venta de productos (%)",
                "salesRate",
                x.salesRate ?? 0,
                "number",
                "required min=0 max=100 step=0.01",
              ) +
              select(
                "active",
                [
                  [1, "Activo"],
                  [0, "Desactivar"],
                ],
                x.active ?? 1,
              ),
            "Guardar",
            x.id,
          ) +
          "</details>",
      )
      .join("");
  if (page === "Inventario") return inventoryPanel();
  return reports();
}
function productEditor(p = {}) {
  return form(
    "product",
    field(
      "Nombre del producto",
      "name",
      p.name,
      "text",
      "required maxlength=100",
    ) +
      field(
        "Precio de venta (Bs)",
        "price",
        p.price,
        "number",
        "required min=0 max=1000000 step=0.01",
      ) +
      (p.id
        ? ""
        : field("Existencias", "stock", 0, "number", "required min=0")) +
      field(
        "Stock mínimo",
        "minimum",
        p.minimum ?? 3,
        "number",
        "required min=0",
      ) +
      "<div data-product-photo>" +
      upload(p) +
      "</div>",
    p.id ? "Guardar cambios" : "Crear producto",
    p.id,
  );
}
async function setProductActive(id, active) {
  const p = D.products.find((x) => x.id === id);
  if (
    !active &&
    !confirm(
      "¿Eliminar «" +
        p.name +
        "» del inventario y de Ventas? Se conservarán sus " +
        p.stock +
        " unidades y su historial. Puedes restaurarlo después.",
    )
  )
    return;
  await api("archiveProduct", { id, active, revision: p.revision });
  await go("Inventario");
  toast(active ? "Producto restaurado" : "Producto retirado de la venta");
}
function inventoryPanel() {
  const archived = D.products.filter((p) => !p.active);
  const cards = D.products
    .filter((p) => p.active)
    .map(
      (p) => `
 <article class="box stock-card">${productImage(p)}<h3>${esc(p.name)}</h3>
 <div class="row"><strong>${money(p.price)}</strong><div>${p.stock} unidades · Mín. ${p.minimum}</div></div>
 ${p.stock <= p.minimum ? "<span>⚠ Stock bajo</span>" : ""}
 <div class="stock-actions">${btn(icon("pencil") + "Editar producto", "toggleEditor(this)", "", false)}
 ${btn(icon("trash-2") + "Eliminar", "setProductActive(" + p.id + ",0)", "remove-product")}</div>
 <div class="edit-product" hidden>${productEditor(p)}</div>
 <details class="move-product"><summary>Registrar movimiento</summary>${form(
   "move",
   select(
     "kind",
     ["Entrada", "Salida", "Venta"].map((x) => [x, x]),
   ) + field("Cantidad", "qty", 1, "number", "required min=1"),
   "Registrar",
   p.id,
 )}</details></article>`,
    )
    .join("");
  return (
    "<details class=box><summary>+ Nuevo producto</summary>" +
    productEditor() +
    "</details>" +
    "<div class=grid>" +
    (cards || "<p>No hay productos activos.</p>") +
    "</div>" +
    "<details class=box><summary>Productos eliminados (" +
    archived.length +
    ")</summary>" +
    archived
      .map(
        (p) =>
          "<div class=row>" +
          esc(p.name) +
          " · " +
          money(p.price) +
          " · " +
          p.stock +
          " unidades" +
          btn("Restaurar", "setProductActive(" + p.id + ",1)") +
          "</div>",
      )
      .join("") +
    "</details><h3>Historial de movimientos</h3>" +
    table([
      ["Fecha", "Producto", "Movimiento", "Cantidad", "Total"],
      ...D.movements
        .slice()
        .reverse()
        .map((m) => [m.day, m.productName, m.kind, m.qty, money(m.total)]),
    ])
  );
}
function toggleEditor(button) {
  const editor = button.closest("article").querySelector(".edit-product");
  editor.hidden = !editor.hidden;
  button.lastChild.textContent = editor.hidden
    ? "Editar producto"
    : "Cerrar edición";
  if (!editor.hidden) editor.querySelector("input").focus();
}
let monthly = false,
  rows = [];
function table(data) {
  return (
    "<div class=scroll><table>" +
    data
      .map(
        (r) =>
          "<tr>" + r.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>",
      )
      .join("") +
    "</table></div>"
  );
}
function reports() {
  let start = monthly
      ? date.slice(0, 8) + "01"
      : shift(date, 1 - (new Date(date).getUTCDay() || 7)),
    end = monthly
      ? shift(shift(start, 32).slice(0, 8) + "01", -1)
      : shift(start, 6);
  let inside = (a) => a.day >= start && a.day <= end,
    sum = (a, k) => a.reduce((v, b) => v + b[k], 0);
  let done = D.appointments
      .filter((a) => inside(a) && a.legacy && a.status === "Completada")
      .concat(D.receipts.filter(inside)),
    sales = sum(D.movements.filter(inside), "total"),
    income = sum(done, "price");
  let team = D.barbers.map((b) => {
    let l = done.filter((a) => a.barber === b.id);
    const serviceFee = Math.round(l.reduce((n, a) => n + a.price * a.rate, 0));
    const incentives = sum(
      D.movements.filter((m) => inside(m) && m.seller === b.id),
      "bonusCents",
    );
    return [
      b.name,
      l.length,
      sum(l, "price"),
      serviceFee / 100,
      sum(
        D.movements.filter((m) => inside(m) && m.seller === b.id),
        "total",
      ),
      incentives / 100,
      (serviceFee + incentives) / 100,
    ];
  });
  const sold = done.flatMap((a) => a.items.map((i) => i.name));
  let top = [...new Set(sold)]
    .map((t) => [t, sold.filter((name) => name === t).length])
    .sort((a, b) => b[1] - a[1]);
  const pending = D.appointments.filter(
    (a) => inside(a) && a.status === "Completada" && !a.paid,
  );
  let stats = [
    ["Ingresos", income + sales],
    ["Servicios", income],
    ["Ventas", sales],
    ["Atenciones liquidadas", done.length],
    ["Pendientes de cobro", pending.length],
    ["Cortes realizados", sum(done, "cut")],
  ];
  let data = [
    [
      "Barbero",
      "Atenciones",
      "Servicios",
      "Comisión de servicios",
      "Ventas de productos",
      "Incentivo",
      "Total comisiones",
    ],
    ...team,
  ];
  rows = [
    [marca.nombre],
    [start, end, "Bolivianos (BOB)"],
    ...stats,
    ...data,
    ["Servicios", "Completadas"],
    ...top,
    [
      "N.º",
      "Fecha",
      "Cajero",
      "Barbero",
      "Servicios",
      "Método",
      "Cobrado (Bs)",
    ],
    ...D.receipts
      .filter(inside)
      .map((r) => [
        r.id,
        r.day,
        r.cashier,
        barber(r.barber),
        r.items.map((i) => i.name).join(" + "),
        r.method,
        r.price,
      ]),
  ];
  return (
    '<div class="flex toolbar"><input type=date value="' +
    date +
    '" onchange="if(this.value){date=this.value;render()}">' +
    btn("Semanal", "monthly=false;render()", monthly ? "" : "chosen") +
    btn("Mensual", "monthly=true;render()", monthly ? "chosen" : "") +
    btn("CSV", "csv()") +
    btn("Imprimir / PDF", "print()") +
    "</div><p>" +
    start +
    " — " +
    end +
    " · Bolivianos (Bs)</p><div class=grid>" +
    stats
      .map(
        ([k, v], i) =>
          "<div class=box>" +
          k +
          "<h2>" +
          (i >= 3 ? v : money(v)) +
          "</h2></div>",
      )
      .join("") +
    "</div>" +
    table([
      data[0],
      ...team.map(([name, count, revenue, fee, products, bonus, combined]) => [
        name,
        count,
        money(revenue),
        money(fee),
        money(products),
        money(bonus),
        money(combined),
      ]),
    ]) +
    "<div class=box><h3>Servicios más solicitados</h3>" +
    top
      .map(
        ([t, n]) =>
          esc(t) +
          " · " +
          n +
          '<meter value="' +
          n +
          '" max="' +
          top[0][1] +
          '"></meter>',
      )
      .join("") +
    "</div><div class=box><h3>Ingresos por barbero</h3>" +
    team
      .map(
        ([t, , n]) =>
          esc(t) +
          " · " +
          money(n) +
          '<meter value="' +
          n +
          '" max="' +
          (income || 1) +
          '"></meter>',
      )
      .join("") +
    "</div>"
  );
}
function csv() {
  let link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          rows
            .map((r) =>
              r
                .map(
                  (x) =>
                    '"' +
                    String(x)
                      .replace(/^[=+@-]/, "'$&")
                      .replaceAll('"', '""') +
                    '"',
                )
                .join(","),
            )
            .join("\r\n"),
      ],
      { type: "text/csv" },
    ),
  );
  link.download =
    marca.nombre.replace(/[^\p{L}\p{N}_-]+/gu, "-") + "-" + date + ".csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

let marca = {
  nombre: "Barbería",
  lema: "Reservas",
  logo: "",
  mode: "salon",
  opacity: 28,
  background: "",
  color: "#e5bf79",
};
function adaptRitual(item) {
  if ((item.service ?? item.id) === 5 && item.name === "Ritual VICIO") {
    item.name = "Ritual " + marca.nombre;
    return true;
  }
  return false;
}
async function startShop() {
  if (location.hostname.endsWith("github.io")) {
    marca = {
      nombre: "VICIO",
      lema: "BARBERÍA & GROOMING",
      logo: "",
      mode: "salon",
      opacity: 28,
      background: "",
      color: "#e5bf79",
    };
  } else {
  try {
    const stored = await (
      await fetch("./appearance.json", { cache: "no-store" })
    ).json();
    const config =
      stored ||
      (await (await fetch("./marca.json", { cache: "no-store" })).json());
    if (stored) marca = stored;
    if (
      typeof config.nombre !== "string" ||
      !config.nombre.trim() ||
      config.nombre.length > 60
    )
      throw Error();
    marca.nombre = config.nombre.trim();
    if (typeof config.lema === "string") marca.lema = config.lema;
    if (/^#[a-f0-9]{6}$/i.test(config.color)) marca.color = config.color;
    if (/^[a-z0-9_-]+\.(png|jpe?g|webp)$/i.test(config.logo))
      marca.logo = config.logo;
  } catch {
    toast("Revisa el nombre y las comillas de public/marca.json.");
  }
  }
  decorate(document.body, marca);
  document.title = marca.nombre + " — Reservas";
  $("#printBrand").textContent = marca.nombre;
  $("#hero small").textContent = marca.lema;
  document.body.classList.toggle(
    "long-brand",
    marca.nombre.length > 8 || !!marca.logo,
  );
  await go();
}
startShop();
