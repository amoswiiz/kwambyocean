// Admin photo manager: upload (resized in the browser), reorder, set cover.
const input = document.querySelector("#photo-files");
const grid = document.querySelector("#photo-grid");
const statusLine = document.querySelector("#upload-status");
const template = document.querySelector("#photo-template");
const form = document.querySelector("#unit-form");

const MAX_EDGE = 2000;
let dirty = false;

form?.addEventListener("input", () => { dirty = true; });
form?.addEventListener("submit", () => { dirty = false; });
window.addEventListener("beforeunload", (event) => {
  if (dirty) {
    event.preventDefault();
  }
});

grid?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-move]");
  if (!button) return;
  const item = button.closest(".admin-photo");
  const move = button.dataset.move;
  if (move === "first") {
    grid.prepend(item);
  } else if (move === "-1" && item.previousElementSibling) {
    item.previousElementSibling.before(item);
  } else if (move === "1" && item.nextElementSibling) {
    item.nextElementSibling.after(item);
  }
  dirty = true;
  item.querySelector("[data-move='first']").focus();
});

grid?.addEventListener("change", (event) => {
  if (event.target.matches("input[type=checkbox]")) {
    event.target.closest(".admin-photo").classList.toggle("is-deleted", event.target.checked);
  }
});

function addPhotoRow(photo) {
  const item = template.content.firstElementChild.cloneNode(true);
  item.dataset.photo = photo.id;
  item.querySelector("img").src = photo.thumb;
  const order = item.querySelector("input[type=hidden]");
  order.name = "photo_order[]";
  order.value = photo.id;
  const select = item.querySelector("select");
  select.name = `photo_category[${photo.id}]`;
  select.value = photo.category;
  item.querySelector("input[type=checkbox]").name = `photo_delete[${photo.id}]`;
  grid.append(item);
}

async function shrink(file) {
  if (!window.createImageBitmap) return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 2.5 * 1024 * 1024) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  return blob || file;
}

async function upload(file, category) {
  const body = new FormData();
  body.append("action", "upload_photo");
  body.append("csrf", input.dataset.csrf);
  body.append("unit", input.dataset.unit);
  body.append("category", category);
  body.append("photo", await shrink(file), file.name.replace(/\.\w+$/, "") + ".jpg");
  const response = await fetch("listings.php", { method: "POST", body, credentials: "same-origin" });
  let data = {};
  try {
    data = await response.json();
  } catch {
    // Non-JSON reply, e.g. a proxy error page.
  }
  if (!response.ok || !data.id) {
    throw new Error(data.error || `Upload failed (${response.status}).`);
  }
  return data;
}

input?.addEventListener("change", async () => {
  const files = [...input.files];
  input.value = "";
  if (!files.length) return;
  const room = document.querySelector("#upload-category").value;
  const limit = Number(input.dataset.limit);
  const failures = [];
  let done = 0;
  input.disabled = true;
  for (const [index, file] of files.entries()) {
    if (grid.children.length >= limit) {
      failures.push(`${file.name}: photo limit of ${limit} reached`);
      continue;
    }
    statusLine.textContent = `Uploading ${index + 1} of ${files.length}…`;
    try {
      addPhotoRow(await upload(file, room));
      done += 1;
    } catch (error) {
      failures.push(`${file.name}: ${error.message}`);
    }
  }
  input.disabled = false;
  statusLine.textContent = `${done} photo${done === 1 ? "" : "s"} added.` +
    (failures.length ? ` ${failures.length} failed — ${failures.join("; ")}` : " Rooms and order are saved when you press Save changes.");
  if (done) dirty = true;
});
