const seedBooks = [];

let books = [];
let activeFilter = "all";
let selectedBook = null;
let signedInUser = null;
let studentProfile = null;
let requiredProfile = false;
let dashboardTab = "listings";

const grid = document.getElementById("bookGrid");
const searchInput = document.getElementById("searchInput");
const listingModal = document.getElementById("modal");
const requestModal = document.getElementById("requestModal");
const profileModal = document.getElementById("profileModal");
const dashboardModal = document.getElementById("dashboardModal");
const pendingBadge = document.getElementById("pendingBadge");

function esc(value) {
  return String(value ?? "").replace(/[&<>"]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[char]));
}
function signInUrl() {
  const next = location.pathname + location.search + location.hash;
  return "/login?next=" + encodeURIComponent(next || "/");
}
async function api(path, options) {
  const response = await fetch(path, Object.assign({credentials:"same-origin"}, options || {}));
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }
  return data;
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3800);
}
function showModal(element) {
  element.hidden = false;
  document.body.style.overflow = "hidden";
}
function hideModal(element) {
  element.hidden = true;
  if (![listingModal, requestModal, profileModal, dashboardModal].some(item => !item.hidden)) {
    document.body.style.overflow = "";
  }
}
function updateHeader() {
  const link = document.getElementById("accountLink");
  if (signedInUser) {
    link.textContent = studentProfile ? studentProfile.display_name : "My account";
    link.href = "#account";
    link.setAttribute("aria-label", "Open student account");
  } else {
    link.textContent = "Sign in";
    link.href = signInUrl();
    link.removeAttribute("aria-label");
  }
}
function displayProfile(profile) {
  return esc(profile.display_name) + " · " + esc(profile.registration) + " · " +
    esc(profile.block) + " / room " + esc(profile.room) + " · Contact: " + esc(profile.contact);
}
function fillProfileForm(profile) {
  const form = document.getElementById("profileForm");
  form.elements.display_name.value = profile ? profile.display_name : (signedInUser && signedInUser.name) || "";
  form.elements.registration.value = profile ? profile.registration : "";
  form.elements.block.value = profile ? profile.block : "";
  form.elements.room.value = profile ? profile.room : "";
  form.elements.contact.value = profile ? profile.contact : "";
  form.elements.contact_consent.checked = Boolean(profile);
  document.getElementById("profileTitle").textContent = profile ? "Student details" : "Set up your student details";
  document.getElementById("profileError").hidden = true;
}
function openProfile(required) {
  if (!signedInUser) {
    location.href = signInUrl();
    return;
  }
  requiredProfile = Boolean(required);
  fillProfileForm(studentProfile);
  document.getElementById("closeProfile").hidden = requiredProfile;
  document.getElementById("profileSignOut").hidden = !requiredProfile;
  showModal(profileModal);
  setTimeout(() => profileModal.querySelector('input[name="display_name"]').focus(), 40);
}
function requireProfile() {
  if (!signedInUser) {
    location.href = signInUrl();
    return false;
  }
  if (!studentProfile) {
    openProfile(true);
    return false;
  }
  return true;
}
function setPendingBadge(requests) {
  const count = (requests || []).filter(item => item.status === "pending").length;
  pendingBadge.textContent = String(count);
  pendingBadge.hidden = count === 0;
  document.getElementById("openInbox").setAttribute("aria-label", count ? "My shelf, " + count + " pending requests" : "My shelf");
  document.getElementById("incomingCount").textContent = count ? String(count) : "";
}
async function refreshPendingBadge() {
  if (!signedInUser || !studentProfile) {
    setPendingBadge([]);
    return;
  }
  try {
    const data = await api("/api/requests");
    setPendingBadge(data.requests || []);
  } catch (error) {
    if (error.status === 401) setPendingBadge([]);
  }
}
function renderBooks() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = books.filter(book =>
    (activeFilter === "all" || (activeFilter === "free" ? book.kind === "free" : book.kind === "rental")) &&
    [book.title, book.author, book.subject].join(" ").toLowerCase().includes(query)
  );
  document.getElementById("allCount").textContent = String(books.length).padStart(2, "0");
  grid.innerHTML = visible.length ? visible.map((book, index) => {
    const sample = String(book.id).startsWith("s");
    const color = book.color || ("c" + (index % 8 + 1));
    const action = sample ? "Example" : book.account_linked ? "Borrow / exchange ↗" : "Owner sign-in needed";
    const disabled = sample || !book.account_linked;
    return '<article class="book-card"><div class="cover ' + color + '"><span class="availability">' +
      (book.kind === "free" ? "FREE EXCHANGE" : "FOR RENT") +
      '</span><div class="cover-title">' + esc(book.title) + '<small>' + esc(book.author || book.subject) +
      '</small></div></div><div class="card-body"><div class="card-head"><h3 class="card-title">' + esc(book.title) +
      '</h3><span class="price">' + (book.kind === "free" || !Number(book.price) ? "Free" : "₹" + esc(book.price)) +
      '</span></div><p class="author">' + esc(book.author || book.subject) + " · " + esc(book.days) + " days" +
      (book.kind === "rental" && Number(book.price) ? " · ₹" + esc(book.price) + " for period" : "") +
      '</p><div class="card-meta"><span>OWNER<br><b>' + esc(book.registration) + '</b></span><span>BLOCK<br><b>' +
      esc(book.block) + '</b></span><span>ROOM<br><b>' + esc(book.room) +
      '</b></span></div><p class="owner-contact"><b>Contact:</b> ' + esc(book.owner_contact || ("Block " + book.block + ", room " + book.room)) +
      '</p><div class="card-bottom"><span class="tag">' + esc(book.subject || "Other") +
      '</span><button class="request-btn" data-id="' + esc(book.id) + '"' + (disabled ? " disabled" : "") + ">" +
      action + '</button></div>' + (!book.account_linked && !sample ? '<p class="listing-hint">The owner needs to sign in once to receive requests for this older listing.</p>' : "") +
      '</div></article>';
  }).join("") : '<div class="empty">No books match that search yet. Try another title or list one yourself.</div>';
}
async function loadBooks() {
  const accessNote = document.getElementById("bookAccessNote");
  try {
    const data = await api("/api/books");
    books = [...data, ...seedBooks];
    accessNote.hidden = true;
  } catch (error) {
    books = seedBooks;
    accessNote.hidden = error.status !== 401;
  }
  renderBooks();
}
function openListing() {
  if (!requireProfile()) return;
  document.getElementById("listingProfileSummary").textContent = displayProfile(studentProfile);
  document.getElementById("formError").hidden = true;
  showModal(listingModal);
  setTimeout(() => listingModal.querySelector('input[name="title"]').focus(), 40);
}
function openRequest(book) {
  if (!requireProfile()) return;
  selectedBook = book;
  const form = document.getElementById("requestForm");
  form.reset();
  form.elements.book_id.value = book.id;
  form.elements.desired_days.value = book.days;
  document.getElementById("requestTitle").textContent = book.title;
  document.getElementById("requestOwner").textContent = "Owner: " + book.registration + " · " + book.block + " / room " + book.room + " · Contact: " + book.owner_contact;
  document.getElementById("borrowerProfileSummary").textContent = "Requesting as " + studentProfile.display_name + " · " + studentProfile.registration + " · " + studentProfile.block + " / room " + studentProfile.room;
  document.getElementById("requestError").hidden = true;
  updateDurationHint();
  showModal(requestModal);
}
function updateDurationHint() {
  if (!selectedBook) return;
  const form = document.getElementById("requestForm");
  const days = Number(form.elements.desired_days.value);
  const offer = form.elements.offer_book.value.trim();
  const offerDays = Number(form.elements.offer_days.value);
  const hint = document.getElementById("durationHint");
  if (offer && offerDays === days && days === Number(selectedBook.days)) {
    hint.textContent = "The two lending periods match — this is a free exchange.";
  } else if (Number(selectedBook.price) > 0) {
    hint.textContent = "Estimated fee: ₹" + Math.ceil(Number(selectedBook.price) * days / Number(selectedBook.days)) + " for " + days + " days. Matching book swaps are free.";
  } else {
    hint.textContent = "Matching the listed duration is free. If timings differ, agree on a fee directly with the owner.";
  }
}
async function loadDashboard(tab) {
  dashboardTab = tab || dashboardTab;
  document.querySelectorAll("[data-dashboard]").forEach(button => button.classList.toggle("active", button.dataset.dashboard === dashboardTab));
  const content = document.getElementById("dashboardContent");
  content.innerHTML = '<p class="loading">Loading your account…</p>';
  try {
    if (dashboardTab === "listings") {
      const data = await api("/api/listings");
      const rows = data.listings || [];
      content.innerHTML = rows.length ? '<div class="account-list">' + rows.map(book =>
        '<article class="account-card"><div><h3>' + esc(book.title) + '</h3><p>' + esc(book.author || book.subject) + ' · ' +
        (book.kind === "free" ? "free exchange" : "₹" + esc(book.price) + " for " + esc(book.days) + " days") +
        '</p><small>' + esc(book.block) + ' · Room ' + esc(book.room) + '</small></div><button type="button" class="delete-listing-button" data-delete-listing data-listing-id="' + esc(book.id) + '" data-listing-title="' + esc(book.title) + '">Delete</button></article>'
      ).join("") + '</div>' : '<p class="request-empty">You haven’t listed a book yet. Add one from the shelf when you’re ready.</p>';
    } else if (dashboardTab === "incoming") {
      const data = await api("/api/requests");
      const rows = data.requests || [];
      setPendingBadge(rows);
      content.innerHTML = rows.length ? rows.map(request => renderRequestCard(request, true)).join("") :
        '<p class="request-empty">No requests for your listings yet. New ones will show up here.</p>';
    } else {
      const data = await api("/api/my-requests");
      const rows = data.requests || [];
      content.innerHTML = rows.length ? rows.map(request => renderSentCard(request)).join("") :
        '<p class="request-empty">You haven’t sent a borrow request yet.</p>';
    }
  } catch (error) {
    content.innerHTML = '<p class="request-empty">' + esc(error.message) + '</p>';
  }
}
function feeLabel(request) {
  if (request.free_exchange) return "Free exchange";
  if (Number(request.fee_quote) === 0) return "No fee";
  return request.fee_quote == null ? "Fee to agree" : "₹" + esc(request.fee_quote) + " estimated";
}
function renderRequestCard(request, allowDecision) {
  const status = ["pending", "accepted", "declined"].includes(request.status) ? request.status : "pending";
  const decisionButtons = allowDecision && status === "pending"
    ? '<div class="request-actions"><button type="button" class="decision-button accept-request" data-decision="accept" data-request-id="' + esc(request.id) + '">Accept</button><button type="button" class="decision-button decline-request" data-decision="decline" data-request-id="' + esc(request.id) + '">Decline</button></div>'
    : "";
  return '<article class="request-card"><div class="request-card-head"><h3>' + esc(request.title) + ' · ' + feeLabel(request) +
    '</h3><span class="request-status status-' + status + '">' + status + '</span></div><p><b>Borrower:</b> ' +
    esc(request.borrower_name) + ' (' + esc(request.borrower_registration) + ')</p><p><b>Room:</b> ' +
    esc(request.borrower_block) + ' · ' + esc(request.borrower_room) + ' · <b>Contact:</b> ' +
    esc(request.borrower_contact) + '</p><p><b>Needs it:</b> ' + esc(request.desired_days) + ' days' +
    (request.offer_book ? '; offers ' + esc(request.offer_book) + ' for ' + esc(request.offer_days) + ' days' : "") +
    '</p>' + (request.message ? '<p><b>Message:</b> ' + esc(request.message) + '</p>' : "") + decisionButtons + '</article>';
}
function renderSentCard(request) {
  const status = ["pending", "accepted", "declined"].includes(request.status) ? request.status : "pending";
  return '<article class="request-card"><div class="request-card-head"><h3>' + esc(request.title) + ' · ' + feeLabel(request) +
    '</h3><span class="request-status status-' + status + '">' + status + '</span></div><p><b>Owner:</b> ' +
    esc(request.owner_registration) + ' · ' + esc(request.owner_block) + ' / room ' + esc(request.owner_room) +
    '</p><p><b>Contact:</b> ' + esc(request.owner_contact) + '</p><p><b>You asked for:</b> ' +
    esc(request.desired_days) + ' days</p></article>';
}
async function signOut() {
  if (window.hatchable && window.hatchable.auth) {
    await window.hatchable.auth.signOut();
  }
  location.reload();
}
function openShelf() {
  if (!requireProfile()) return;
  document.getElementById("accountEmail").textContent = signedInUser.email || "Signed in";
  showModal(dashboardModal);
  loadDashboard("listings");
}
function closeAllModals() {
  [listingModal, requestModal, dashboardModal].forEach(hideModal);
  if (!requiredProfile) hideModal(profileModal);
}
async function initializeAccount() {
  try {
    const auth = window.hatchable && window.hatchable.auth;
    if (!auth) return updateHeader();
    const session = await auth.getSession();
    signedInUser = session && session.user ? session.user : null;
    if (!signedInUser) return updateHeader();
    updateHeader();
    const data = await api("/api/profile");
    studentProfile = data.profile || null;
    updateHeader();
    if (!studentProfile) {
      openProfile(true);
      return;
    }
    await refreshPendingBadge();
  } catch (error) {
    updateHeader();
  }
}

document.querySelectorAll("[data-filter]").forEach(button => button.addEventListener("click", () => {
  document.querySelector(".tab.active")?.classList.remove("active");
  button.classList.add("active");
  activeFilter = button.dataset.filter;
  renderBooks();
}));
searchInput.addEventListener("input", renderBooks);
grid.addEventListener("click", event => {
  const button = event.target.closest("button.request-btn[data-id]");
  if (!button) return;
  const book = books.find(item => String(item.id) === button.dataset.id);
  if (book) openRequest(book);
});
document.getElementById("themeToggle").addEventListener("click", () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("rr-theme", document.body.classList.contains("dark") ? "dark" : "light");
});
if (localStorage.getItem("rr-theme") === "dark") document.body.classList.add("dark");

["listTop", "listHero", "browseList"].forEach(id => document.getElementById(id).addEventListener("click", openListing));
document.getElementById("openInbox").addEventListener("click", openShelf);
document.getElementById("accountLink").addEventListener("click", event => {
  if (signedInUser) {
    event.preventDefault();
    if (studentProfile) openShelf();
    else openProfile(true);
  }
});
document.getElementById("closeModal").addEventListener("click", () => hideModal(listingModal));
document.getElementById("closeRequest").addEventListener("click", () => hideModal(requestModal));
document.getElementById("closeDashboard").addEventListener("click", () => hideModal(dashboardModal));
document.getElementById("closeProfile").addEventListener("click", () => { if (!requiredProfile) hideModal(profileModal); });
[listingModal, requestModal, profileModal, dashboardModal].forEach(modal => modal.addEventListener("click", event => {
  if (event.target === modal && (modal !== profileModal || !requiredProfile)) hideModal(modal);
}));
document.addEventListener("keydown", event => { if (event.key === "Escape") closeAllModals(); });
document.getElementById("profileSignOut").addEventListener("click", signOut);
document.getElementById("dashboardSignOut").addEventListener("click", signOut);
document.getElementById("editProfile").addEventListener("click", () => {
  hideModal(dashboardModal);
  openProfile(false);
});
document.querySelectorAll("[data-dashboard]").forEach(button => button.addEventListener("click", () => loadDashboard(button.dataset.dashboard)));

document.getElementById("profileForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const error = document.getElementById("profileError");
  error.hidden = true;
  button.disabled = true;
  try {
    const values = Object.fromEntries(new FormData(form).entries());
    const data = await api("/api/profile", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
    studentProfile = data.profile;
    requiredProfile = false;
    hideModal(profileModal);
    updateHeader();
    await loadBooks();
    await refreshPendingBadge();
    showToast("Student details saved to your account.");
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});

document.getElementById("bookForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  values.days = Number(values.days);
  values.price = Number(values.price);
  const error = document.getElementById("formError");
  const button = form.querySelector('button[type="submit"]');
  error.hidden = true;
  button.disabled = true;
  button.textContent = "Adding…";
  try {
    const data = await api("/api/listings", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
    books.unshift(data.book);
    renderBooks();
    hideModal(listingModal);
    form.reset();
    showToast("Book listed on your account.");
    if (!dashboardModal.hidden) loadDashboard("listings");
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Put it on the shelf <span>↗</span>';
  }
});

["desired_days", "offer_days", "offer_book"].forEach(name =>
  document.getElementById("requestForm").elements[name].addEventListener("input", updateDurationHint)
);
document.getElementById("requestForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  values.book_id = Number(values.book_id);
  values.desired_days = Number(values.desired_days);
  if (values.offer_days) values.offer_days = Number(values.offer_days);
  const error = document.getElementById("requestError");
  const button = form.querySelector('button[type="submit"]');
  error.hidden = true;
  button.disabled = true;
  button.textContent = "Sending…";
  try {
    const data = await api("/api/requests", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
    hideModal(requestModal);
    form.reset();
    await refreshPendingBadge();
    showToast(data.free_exchange ? "Request sent — the matching book periods make it a free exchange." :
      data.free_borrow ? "Request sent — this book is free for the listed period." :
      data.fee_quote == null ? "Request sent. Please agree on any fee with the owner." :
      "Request sent. Estimated fee: ₹" + data.fee_quote + ". Confirm with the owner.");
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
    button.innerHTML = 'Send borrow request <span>↗</span>';
  }
});

document.getElementById("dashboardContent").addEventListener("click", async event => {
  const deleteButton = event.target.closest("button[data-delete-listing]");
  if (deleteButton) {
    const title = deleteButton.dataset.listingTitle || "this book";
    if (!window.confirm('Remove "' + title + '" from your listings? Any requests for it will also be removed.')) return;
    deleteButton.disabled = true;
    try {
      await api("/api/listings", {method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:deleteButton.dataset.listingId})});
      await loadBooks();
      await refreshPendingBadge();
      await loadDashboard("listings");
      showToast("Book removed from your listings.");
    } catch (exception) {
      deleteButton.disabled = false;
      showToast(exception.message);
    }
    return;
  }
  const button = event.target.closest("button[data-decision]");
  if (!button) return;
  button.disabled = true;
  try {
    const result = await api("/api/requests", {method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({
      request_id:button.dataset.requestId, decision:button.dataset.decision
    })});
    await refreshPendingBadge();
    await loadDashboard("incoming");
    showToast(result.status === "accepted" ? "Request accepted. Contact the student to arrange the handover." : "Request declined.");
  } catch (exception) {
    button.disabled = false;
    showToast(exception.message);
  }
});

document.getElementById("claimForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.getElementById("claimError");
  const button = form.querySelector('button[type="submit"]');
  error.hidden = true;
  button.disabled = true;
  try {
    const data = await api("/api/claim-listings", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({pin:form.elements.pin.value})});
    form.reset();
    showToast(data.claimed + " older listing" + (data.claimed === 1 ? "" : "s") + " added to your account.");
    await loadBooks();
    await refreshPendingBadge();
    if (dashboardTab === "listings" || dashboardTab === "incoming") await loadDashboard(dashboardTab);
  } catch (exception) {
    error.textContent = exception.message;
    error.hidden = false;
  } finally {
    button.disabled = false;
  }
});

loadBooks();
initializeAccount();