const presets = { salon: "./salon.jpg", tools: "./5.jpg" };
let draft;
function assetPath(value) {
  return !value ? "" : value.startsWith("data:") ? value : "./" + value;
}
function decorate(el, brand) {
  const src =
    presets[brand.mode] ||
    assetPath(
      brand.mode === "logo"
        ? brand.logo
        : brand.mode === "custom"
          ? brand.background
          : "",
    );
  el.style.setProperty("--scene", src ? 'url("' + src + '")' : "none");
  el.style.setProperty("--strength", brand.opacity / 100);
  el.style.setProperty("--g", brand.color);
  el.dataset.wall = brand.mode;
}
function appearancePanel() {
  draft = { ...marca };
  return `<div class="studio">
 <form class="box editor" oninput="paintDraft(this)" onsubmit="event.preventDefault();storeBrand(this)">
 <h3>Identidad del negocio</h3>
 <label>Nombre de la barbería<input required maxlength="60" name="nombre" value="${esc(draft.nombre)}"></label>
 <label>Lema<input maxlength="80" name="lema" value="${esc(draft.lema)}"></label>
 <div class="row"><label>Color de acento<input type="color" name="color" value="${draft.color}"></label>
 <div class="flex">${["#e5bf79", "#ef9976", "#83c6ff", "#89dab7", "#dbc0ff"].map((c) => `<button type="button" aria-label="Color ${c}" style="background:${c}" onclick="this.form.elements.color.value='${c}';paintDraft(this.form)"></button>`).join("")}</div></div>
 ${brandUpload("logo", "Logotipo")}
 <h3>Fondo del sistema</h3>
 <div class="modes">${[
   ["salon", "Barbería"],
   ["tools", "Herramientas"],
   ["custom", "Mi foto"],
   ["logo", "Mi logo"],
   ["plain", "Negro"],
 ]
   .map(
     ([k, l]) =>
       `<label><input type="radio" name="mode" value="${k}" ${draft.mode === k ? "checked" : ""}>${l}</label>`,
   )
   .join("")}</div>
 ${brandUpload("background", "Foto de fondo")}
 <label>Intensidad del fondo · <span id="percent"></span><input type="range" min="5" max="55" name="opacity" value="${draft.opacity}"></label>
 <p>JPG, PNG o WebP de hasta 12 MB. Elige una foto horizontal y un logo PNG con transparencia.</p>
 <div class="flex"><button class="primary">Guardar cambios</button>${btn("Descartar", "render()", "plain")}</div>
 ${btn("Restaurar configuración inicial", "resetBrand()", "plain")}
 </form>
 <div class="sample-col"><small>VISTA PREVIA</small>
 <div id="sample"><div class="sample-head"><strong id="sample-name"></strong>${icon("calendar-days")}</div>
 <div class="cover"><small id="sample-tag"></small><h2>Reserva tu cita<span>.</span></h2></div>
 <div class="sample-list"><h3>Elige tus servicios</h3>
 ${D.services
   .slice(0, 3)
   .map(
     (s) =>
       `<div class="option">${icon("scissors")} ${esc(s.name)}<b>${money(s.price)}</b></div>`,
   )
   .join("")}
 <div class="sample-button">Continuar →</div></div></div>
 <p>La marca se aplica a todas las sucursales de esta instalación. Los demás dispositivos verán los cambios al recargar.</p></div></div>`;
}
function brandUpload(key, label) {
  return `<div class="brand-upload"><label>${label}<input type=file accept="image/png,image/jpeg,image/webp" onchange="readBrandImage(this,'${key}')"></label><img alt="" id="thumb-${key}">${btn("Quitar", "clearBrand(this,'" + key + "')", "plain")}</div>`;
}
function clearBrand(button, key) {
  const form = button.form;
  draft[key] = "";
  button.closest(".brand-upload").querySelector("input").value = "";
  if (form.elements.mode.value === (key === "logo" ? "logo" : "custom"))
    form.elements.mode.value = "plain";
  paintDraft(form);
}
async function readBrandImage(input, key) {
  const file = input.files[0],
    form = input.form;
  if (!file) return;
  const submit = form.querySelector(".primary");
  submit.disabled = true;
  form
    .querySelectorAll(".brand-upload input,.brand-upload button")
    .forEach((e) => (e.disabled = true));
  try {
    if (
      file.size > 12 * 1024 * 1024 ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    )
      throw Error();
    const source = await createImageBitmap(file);
    const canvas = document.createElement("canvas"),
      ratio = Math.min(
        1,
        (key === "logo" ? 760 : 1920) / Math.max(source.width, source.height),
      );
    canvas.width = Math.max(1, Math.round(source.width * ratio));
    canvas.height = Math.max(1, Math.round(source.height * ratio));
    canvas
      .getContext("2d")
      .drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close();
    let url = canvas.toDataURL("image/webp", 0.86);
    if (url.length >= 1850000) url = canvas.toDataURL("image/webp", 0.62);
    if (url.length >= 1850000 || url === "data:,") throw Error();
    if (!form.isConnected) return;
    draft[key] = url;
    if (key === "background") form.elements.mode.value = "custom";
    paintDraft(form);
  } catch {
    toast(
      "No se pudo cargar. Prueba una imagen más pequeña en JPG, PNG o WebP.",
    );
  } finally {
    submit.disabled = false;
    form
      .querySelectorAll(".brand-upload input,.brand-upload button")
      .forEach((e) => (e.disabled = false));
    input.value = "";
  }
}
function paintDraft(form) {
  const f = form.elements;
  Object.assign(draft, {
    nombre: f.nombre.value.trim(),
    lema: f.lema.value,
    color: f.color.value,
    mode: f.mode.value,
    opacity: +f.opacity.value,
  });
  decorate($("#sample"), draft);
  $("#percent").textContent = draft.opacity + " %";
  $("#sample-name").textContent = draft.nombre;
  $("#sample-tag").textContent = draft.lema;
  for (const k of ["logo", "background"]) {
    const thumb = $("#thumb-" + k);
    thumb.hidden = !draft[k];
    thumb.nextElementSibling.hidden = !draft[k];
    if (draft[k]) thumb.src = assetPath(draft[k]);
  }
  if (draft.logo) $("#sample-name").prepend($("#thumb-logo").cloneNode(false));
  $("#sample-name img")?.removeAttribute("id");
}
async function storeBrand(form) {
  paintDraft(form);
  const button = form.querySelector(".primary");
  button.disabled = true;
  try {
    await api("appearance", draft);
    location.reload();
  } finally {
    button.disabled = false;
  }
}
async function resetBrand() {
  if (
    !confirm(
      "¿Volver a marca.json y quitar las imágenes personalizadas de la marca?",
    )
  )
    return;
  await api("appearance", { reset: true });
  location.reload();
}
