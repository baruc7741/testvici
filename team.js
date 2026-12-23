let desk = false;
const keyForSale = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function portrait(x, fallback = "") {
  return x.photo
    ? '<img class="portrait" alt="" src="' +
        (x.photo.startsWith("photo:")
          ? "./photos/" + esc(x.photo.slice(6))
          : "./" + esc(x.photo)) +
        '">'
    : fallback;
}
function upload(x) {
  return (
    '<div class="upload">' +
    portrait(x) +
    '<label>Foto · JPG, PNG o WebP<input type="file" accept="image/jpeg,image/png,image/webp" onchange="previewPhoto(this)"></label>' +
    (x.photo ? btn("Quitar foto", "removePhoto(this)", "plain") : "") +
    "</div>"
  );
}
function removePhoto(button) {
  const box = button.closest(".upload");
  box.querySelector("img")?.remove();
  box.querySelector("input").value = "";
  box.dataset.photo = "";
}
async function previewPhoto(input) {
  const f = input.files[0],
    box = input.closest(".upload");
  if (!f) return;
  const submit = input.form.querySelector(".primary");
  submit.disabled = true;
  try {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
      f.size > 12582912
    )
      throw Error();
    const image = await createImageBitmap(f);
    const canvas = document.createElement("canvas"),
      side = Math.min(image.width, image.height);
    canvas.width = canvas.height = 420;
    if (input.closest("[data-product-photo]")) {
      const ratio = 420 / Math.max(image.width, image.height);
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#151515";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    } else
      canvas
        .getContext("2d")
        .drawImage(
          image,
          (image.width - side) / 2,
          (image.height - side) / 2,
          side,
          side,
          0,
          0,
          420,
          420,
        );
    image.close();
    const src = canvas.toDataURL("image/jpeg", 0.84);
    box.dataset.photo = src;
    box.querySelector("img")?.remove();
    const img = new Image();
    img.className = "portrait";
    img.src = src;
    box.prepend(img);
  } catch {
    input.value = "";
    toast("Usa una imagen JPG, PNG o WebP de hasta 12 MB.");
  } finally {
    submit.disabled = false;
  }
}
function cashierProfiles() {
  return [{}, ...D.cashiers]
    .map(
      (x) =>
        "<details class=box><summary>" +
        esc(x.name || "+ Nuevo cajero") +
        (x.active === 0 ? " · Inactivo" : "") +
        "</summary>" +
        form(
          "cashier",
          field("Nombre", "name", x.name) +
            field("Usuario", "login", x.login) +
            field(
              "Contraseña de 10 caracteres o más" +
                (x.id ? " · Vacía para conservar" : ""),
              "password",
              "",
              "password",
              x.id ? "" : "required",
            ) +
            (x.id
              ? select(
                  "active",
                  [
                    [1, "Activo"],
                    [0, "Desactivar"],
                  ],
                  x.active,
                )
              : ""),
          "Guardar",
          x.id,
        ) +
        "</details>",
    )
    .join("");
}
function productImage(p) {
  return p.photo
    ? '<img class="stockPhoto" alt="" src="/photos/' + esc(p.photo) + '">'
    : "";
}
function productsPanel() {
  const sales = D.movements.filter((m) => m.kind === "Venta").reverse();
  return (
    (desk
      ? ""
      : '<div class="box row">Incentivo por venta · ' +
        D.u.salesRate +
        " %<span>Acumulado histórico · " +
        money(sales.reduce((n, m) => n + m.bonusCents, 0) / 100) +
        "</span></div>") +
    "<div class=grid>" +
    D.products
      .filter((p) => p.active)
      .map(
        (p) =>
          "<div class=box>" +
          productImage(p) +
          "<h3>" +
          esc(p.name) +
          "</h3>" +
          money(p.price) +
          " · " +
          p.stock +
          " disponibles" +
          (p.stock
            ? form(
                "move",
                "<input type=hidden name=kind value=Venta>" +
                  field(
                    "Unidades",
                    "qty",
                    1,
                    "number",
                    "required min=1 max=" +
                      p.stock +
                      " oninput=\"this.form.querySelector('button').textContent='Vender · '+money(this.value*" +
                      p.price +
                      ')"',
                  ),
                "Vender · " + money(p.price),
                p.id,
              )
            : "<p>Agotado</p>") +
          "</div>",
      )
      .join("") +
    "</div><h3>" +
    (desk ? "Ventas registradas" : "Mis ventas") +
    "</h3>" +
    table([
      ["Fecha", "Vendedor", "Producto", "Unidades", "Total", "%", "Incentivo"],
      ...sales.map((m) => [
        m.day,
        m.vendor || "—",
        m.productName || "Producto eliminado",
        m.qty,
        money(m.total),
        m.salesRate + " %",
        money(m.bonusCents / 100),
      ]),
    ])
  );
}
function chargeFor(id) {
  const a = D.appointments.find((a) => a.id === id);
  d = {
    appointment: id,
    branch: a.branch,
    barber: a.barber,
    services: a.items.map((i) => i.service),
  };
  page = "Caja";
  render();
  scrollTo(0, 0);
}
function cashPick() {
  d.services = Array.from(
    document.querySelectorAll(".cash-options input:checked"),
    (e) => +e.value,
  );
  const total = quote().price;
  $("#suggestion").textContent = money(total);
  $("#payment [name=total]").value = total;
}
function switchBranch(branch) {
  d.branch = branch;
  $("#payment [name=barber]").innerHTML = teamAt(branch)
    .map((b) => '<option value="' + b.id + '">' + esc(b.name) + "</option>")
    .join("");
}
function cashPanel() {
  const a = D.appointments.find((x) => x.id === d.appointment);
  const total = a ? a.items.reduce((v, i) => v + i.price, 0) : quote().price;
  const options = a
    ? "<p>" +
      esc(branchName(a.branch)) +
      " · " +
      esc(barber(a.barber)) +
      "</p><strong>" +
      esc(a.name) +
      "</strong>" +
      a.items
        .map(
          (i) =>
            "<div class=row>" +
            esc(i.name) +
            "<span>" +
            money(i.price) +
            "</span></div>",
        )
        .join("")
    : '<div class="cash-options">' +
      D.services
        .map(
          (s) =>
            '<label class="option"><input type=checkbox value="' +
            s.id +
            '" onchange="cashPick()" ' +
            (d.services.includes(s.id) ? "checked" : "") +
            ">" +
            esc(s.name) +
            "<b>" +
            money(s.price) +
            "</b></label>",
        )
        .join("") +
      "</div>";
  const paid = D.receipts.filter((r) => r.day === D.today);
  const amounts = ["Efectivo", "QR", "Tarjeta"]
    .map(
      (method) =>
        '<div class="box">' +
        method +
        " · <span>" +
        money(
          paid
            .filter((r) => r.method === method)
            .reduce((n, r) => n + r.price, 0),
        ) +
        "</span></div>",
    )
    .join("");
  const pending = D.appointments.filter(
    (a) =>
      !a.paid && a.service && a.status === "Completada" && a.day <= D.today,
  );
  const due = pending.length
    ? '<h3>Pendientes de cobro</h3><div class="flex">' +
      pending
        .map((a) =>
          btn(
            esc(a.name) +
              " · " +
              esc(barber(a.barber)) +
              " · " +
              fmt(a.day) +
              " · " +
              money(a.price),
            "chargeFor(" + a.id + ")",
          ),
        )
        .join("") +
      "</div>"
    : "";
  return (
    '<div class="till"><div class=box><h3>' +
    (a ? "Cobrar cita #" + a.id : "Atención sin reserva") +
    "</h3>" +
    (a
      ? btn("Volver a la agenda", "go('Agenda')")
      : "<p>Marca los servicios realizados. Si había una reserva, cóbrala desde Agenda.</p>") +
    options +
    "</div><div class=box id=payment><h3>Detalle del cobro</h3>" +
    form(
      "charge",
      (a
        ? ""
        : "<label>Sucursal" +
          select(
            "branch",
            D.branches.map((b) => [b.id, b.name]),
            d.branch,
            "switchBranch(+this.value)",
          ) +
          "</label><label>Barbero" +
          select(
            "barber",
            teamAt(d.branch).map((b) => [b.id, b.name]),
          ) +
          "</label>" +
          field("Cliente (opcional)", "name", "", "text", "")) +
        "<div>Tarifa de lista · <span id=suggestion>" +
        money(total) +
        "</span></div>" +
        field(
          "Total a cobrar en Bs",
          "total",
          total,
          "number",
          "required min=0 step=0.01 max=1000000",
        ) +
        "<label>Forma de pago" +
        select(
          "method",
          ["Efectivo", "QR", "Tarjeta"].map((x) => [x, x]),
        ) +
        "</label>",
      "Registrar cobro",
    ) +
    "</div></div>" +
    due +
    "<h3>Cobros de servicios de hoy · " +
    money(paid.reduce((n, r) => n + r.price, 0)) +
    "</h3><div class=flex>" +
    amounts +
    "</div>" +
    table([
      [
        "N.º",
        "Hora",
        "Caja",
        "Cliente",
        "Barbero",
        "Servicios",
        "Pago",
        "Importe",
      ],
      ...paid.map((r) => [
        r.id,
        time(r.minute),
        r.cashier,
        r.name,
        barber(r.barber),
        r.items.map((i) => i.name).join(" + "),
        r.method,
        money(r.price),
      ]),
    ])
  );
}
async function submitSale(f, action, v) {
  if (action === "move")
    v.revision = D.products.find((p) => p.id === v.id)?.revision;
  if (action === "charge") {
    if (!d.services.length) return toast("Selecciona los servicios realizados");
    if (!d.appointment && !v.barber)
      return toast("Elige una sucursal con barberos");
    Object.assign(v, {
      appointment: d.appointment,
      services: d.services,
      quoted: d.appointment
        ? D.appointments.find((a) => a.id === d.appointment).price
        : quote().price,
    });
    if (
      !confirm(
        "¿Confirmas que recibiste " + money(v.total) + " por " + v.method + "?",
      )
    )
      return;
  }
  v.reference = f.dataset.ref ||= keyForSale();
  const button = f.querySelector(".primary");
  button.disabled = true;
  try {
    const result = await api(action, v);
    await go(page);
    toast(
      action === "charge"
        ? "Cobro #" + result.number + " · " + money(v.total)
        : "Movimiento registrado",
    );
  } finally {
    button.disabled = false;
  }
}
function weekGrid() {
  const team = D.barbers.filter((b) =>
    desk ? !filter || filter === b.id : b.id === D.u.id,
  );
  const days = Array.from({ length: 7 }, (_, i) => shift(date, i));
  const head =
    '<div class="row"><div class=flex>' +
    btn("‹ 7 días", "date=shift(date,-7);render()") +
    btn("Hoy", "date=D.today;render()") +
    btn("7 días ›", "date=shift(date,7);render()") +
    '</div><div class="flex legend"><span>Pendiente</span><span class=working>En curso</span><span class=finished>Completada</span><span class=blocked>Bloqueo</span></div></div><p>La tabla muestra toda la ocupación. Selecciona una cita para ver el día. El filtro de estado se aplica a la lista inferior.</p>';
  return (
    head +
    team
      .map((b) => {
        const list = D.appointments.filter(
          (a) =>
            a.barber === b.id &&
            days.includes(a.day) &&
            a.status !== "Cancelada",
        );
        const from =
          Math.floor(Math.min(b.start, ...list.map((a) => a.start)) / 60) * 60;
        const until =
          Math.ceil(Math.max(b.end, ...list.map((a) => a.end)) / 60) * 60;
        let html =
          "<h3>" +
          portrait(b) +
          esc(b.name) +
          " · " +
          esc(branchName(b.branch)) +
          "</h3><div class=weekwrap><table class=week><thead><tr><th>Hora</th>" +
          days.map((day) => "<th>" + fmt(day) + "</th>").join("") +
          "</tr></thead><tbody>";
        const skip = {};
        for (let m = from; m < until; m += 30) {
          html += "<tr><th>" + time(m) + "</th>";
          for (const day of days) {
            if (skip[day] > m) continue;
            const busy = list.filter(
              (a) => a.day === day && a.start < m + 30 && a.end > m,
            );
            const off =
              !b.active ||
              !b.days.includes(String(new Date(day).getUTCDay() || 7)) ||
              m + 30 <= b.start ||
              m >= b.end;
            let span = 1;
            if (busy.length === 1 && busy[0].start >= m) {
              span = Math.max(1, Math.floor((busy[0].end - m) / 30));
              skip[day] = m + span * 30;
            }
            html +=
              '<td rowspan="' +
              span +
              '" class="' +
              (off ? "off" : "") +
              '">' +
              busy
                .map((a) =>
                  btn(
                    "<strong>" +
                      time(a.start) +
                      "–" +
                      time(a.end) +
                      "</strong><br>" +
                      esc(a.name) +
                      "<br>" +
                      esc(a.title),
                    "date='" +
                      day +
                      "';filter=" +
                      b.id +
                      ";week=false;state='';render()",
                    !a.service
                      ? "blocked"
                      : a.status === "Completada"
                        ? "finished"
                        : a.status === "En curso"
                          ? "working"
                          : "pending",
                  ),
                )
                .join("") +
              (!busy.length ? (off ? "—" : "Libre") : "") +
              "</td>";
          }
          html += "</tr>";
        }
        return html + "</tbody></table></div>";
      })
      .join("")
  );
}
