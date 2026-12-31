const KEY_TYPES = {
  no_school: "No school",
  first_day_back: "First day back",
  early_release: "Early dismissal",
};

const state = {
  months: [],
  monthId: null,
  data: null,
  school: "all",
  view: ["month", "list"].includes(new URLSearchParams(location.search).get("view"))
    ? new URLSearchParams(location.search).get("view")
    : window.matchMedia("(max-width: 800px)").matches
      ? "list"
      : "month",
  selectedDate: null,
};

const els = {
  status: document.getElementById("status"),
  monthSelect: document.getElementById("month-select"),
  hours: document.getElementById("hours"),
  hoursGrid: document.getElementById("hours-grid"),
  keyDates: document.getElementById("key-dates"),
  keyList: document.getElementById("key-list"),
  toolbar: document.getElementById("toolbar"),
  legend: document.getElementById("legend"),
  monthView: document.getElementById("month-view"),
  monthGrid: document.getElementById("month-grid"),
  dayDetail: document.getElementById("day-detail"),
  listView: document.getElementById("list-view"),
  eventList: document.getElementById("event-list"),
  sources: document.getElementById("sources"),
  sourceList: document.getElementById("source-list"),
  filterGroup: document.getElementById("filter-group"),
  legend: document.getElementById("legend"),
  notes: document.getElementById("notes"),
  notesList: document.getElementById("notes-list"),
};

function schoolInfo(name) {
  const school = (state.data?.schools || []).find((item) => item.name === name);
  if (!school) return { id: "other", short: name };
  return { id: school.id, short: school.short_name || school.name };
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function formatTime(value) {
  if (!value) return "";
  const [hourText, minute] = value.split(":");
  let hour = Number(hourText);
  const suffix = hour >= 12 ? "PM" : "AM";
  hour = hour % 12 || 12;
  return `${hour}:${minute} ${suffix}`;
}

function formatDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function formatShortDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function timeRange(event) {
  if (event.start_time && event.end_time) {
    return `${formatTime(event.start_time)} – ${formatTime(event.end_time)}`;
  }
  if (event.start_time) return formatTime(event.start_time);
  if (event.end_time) return `Until ${formatTime(event.end_time)}`;
  return "";
}

function visibleEvents() {
  return state.data.events.filter((event) => {
    if (state.school === "all") return true;
    return schoolInfo(event.school).id === state.school;
  });
}

function eventRank(event) {
  if (event.type === "no_school") return 0;
  if (event.type === "first_day_back") return 1;
  if (event.type === "early_release") return 2;
  return 3;
}

function eventsOn(date) {
  return visibleEvents()
    .filter((event) => event.date === date)
    .sort((a, b) => {
      const rank = eventRank(a) - eventRank(b);
      if (rank) return rank;
      return (a.start_time || "99:99").localeCompare(b.start_time || "99:99");
    });
}

function hoursText(school) {
  if (school.id === "nativity") {
    return {
      main: `${school.arrival || "Arrival 7:30–8:00 AM"} · Dismissal ${formatTime(school.end_time) || "3:25 PM"}`,
      extra: "",
    };
  }
  const main =
    school.start_time && school.end_time
      ? `${formatTime(school.start_time)} – ${formatTime(school.end_time)}`
      : "";
  return {
    main,
    extra: school.arrival || "",
  };
}

function renderFilters() {
  const buttons = [
    `<button type="button" class="chip${state.school === "all" ? " is-active" : ""}" data-school="all">All schools</button>`,
    ...state.data.schools.map((school) => {
      const active = state.school === school.id ? " is-active" : "";
      return `<button type="button" class="chip chip-${school.id}${active}" data-school="${escapeHtml(school.id)}">${escapeHtml(school.short_name || school.name)}</button>`;
    }),
  ];
  els.filterGroup.innerHTML = buttons.join("");
}

function renderLegend() {
  const schools = state.data.schools
    .map(
      (school) =>
        `<span><i class="swatch swatch-${escapeHtml(school.id)}"></i> ${escapeHtml(school.short_name || school.name)}</span>`
    )
    .join("");
  els.legend.innerHTML = `
    ${schools}
    <span><i class="mark mark-no-school"></i> No school</span>
    <span><i class="mark mark-first-day"></i> First day back</span>
    <span><i class="mark mark-early"></i> Early dismissal</span>
  `;
}

function renderNotes() {
  const notes = state.data.notes || [];
  els.notes.hidden = notes.length === 0;
  els.notesList.innerHTML = notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("");
}

function renderHours() {
  els.hoursGrid.innerHTML = state.data.schools
    .map((school) => {
      const hours = hoursText(school);
      return `
        <article class="hour-card ${school.id}">
          <h3>${escapeHtml(school.name)}</h3>
          <p class="place">${escapeHtml(school.organization)} · ${escapeHtml(school.location)}</p>
          <p><strong>${escapeHtml(hours.main)}</strong></p>
          ${hours.extra ? `<p>${escapeHtml(hours.extra)}</p>` : ""}
          <p><a href="${escapeHtml(school.calendar_source)}" target="_blank" rel="noopener noreferrer">Official calendar</a></p>
        </article>
      `;
    })
    .join("");
}

function isWeekend(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return weekday === 0 || weekday === 6;
}

function renderKeyDates() {
  const groups = new Map();
  visibleEvents()
    .filter((event) => KEY_TYPES[event.type])
    .filter((event) => !(event.type === "no_school" && isWeekend(event.date)))
    .forEach((event) => {
      const key = `${event.date}|${event.type}`;
      if (!groups.has(key)) {
        groups.set(key, {
          date: event.date,
          type: event.type,
          titles: [event.title],
          schools: [schoolInfo(event.school).short],
        });
      } else {
        const group = groups.get(key);
        if (!group.titles.includes(event.title)) group.titles.push(event.title);
        if (!group.schools.includes(schoolInfo(event.school).short)) {
          group.schools.push(schoolInfo(event.school).short);
        }
      }
    });

  const items = [...groups.values()].sort((a, b) => a.date.localeCompare(b.date));
  els.keyList.innerHTML = items
    .map(
      (item) => `
        <li class="key-item ${item.type}">
          <strong>${formatShortDate(item.date)} · ${KEY_TYPES[item.type]}</strong>
          <span>${escapeHtml(item.titles.join(" · "))} · ${escapeHtml(item.schools.join(", "))}</span>
        </li>
      `
    )
    .join("");
}

function eventCard(event) {
  const info = schoolInfo(event.school);
  const typeLabel = KEY_TYPES[event.type];
  const times = timeRange(event);
  const until = event.end_date ? ` · through ${formatShortDate(event.end_date)}` : "";
  const sourceBits = [];
  if (event.source_url) {
    sourceBits.push(
      `<a href="${escapeHtml(event.source_url)}" target="_blank" rel="noopener noreferrer">Source</a>`
    );
  }
  if (event.alternate_source_url) {
    sourceBits.push(
      `<a href="${escapeHtml(event.alternate_source_url)}" target="_blank" rel="noopener noreferrer">Alternate source</a>`
    );
  }
  return `
    <article class="event">
      <div class="event-meta">
        <span class="pill ${info.id}">${escapeHtml(info.short)}</span>
        ${typeLabel ? `<span class="pill type-${event.type}">${typeLabel}</span>` : ""}
      </div>
      <h3>${escapeHtml(event.title)}</h3>
      <p>${escapeHtml(times || "All day")}${escapeHtml(until)}${event.source_note ? ` · ${escapeHtml(event.source_note)}` : ""}</p>
      ${event.note ? `<p>${escapeHtml(event.note)}</p>` : ""}
      ${event.uncertain ? `<p>This time may have changed. Check the school’s latest message.</p>` : ""}
      ${sourceBits.length ? `<p>${sourceBits.join(" · ")}</p>` : ""}
    </article>
  `;
}

function dayFlags(events) {
  const flags = [];
  if (events.some((event) => event.type === "no_school")) {
    flags.push('<span class="flag flag-no-school">No school</span>');
  }
  if (events.some((event) => event.type === "first_day_back")) {
    flags.push('<span class="flag flag-first-day">Back</span>');
  }
  if (events.some((event) => event.type === "early_release")) {
    flags.push('<span class="flag flag-early">Early</span>');
  }
  return flags.join("");
}

function renderMonth() {
  const [year, month] = state.data.month.split("-").map(Number);
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const startPad = first.getDay();
  const cells = [];

  for (let i = 0; i < startPad; i += 1) {
    cells.push('<div class="day is-empty" aria-hidden="true"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${state.data.month}-${String(day).padStart(2, "0")}`;
    const events = eventsOn(date);
    const weekday = new Date(year, month - 1, day).getDay();
    const classes = ["day"];
    if (weekday === 0 || weekday === 6) classes.push("is-weekend");
    if (events.some((event) => event.type === "no_school")) classes.push("has-no-school");
    else if (events.some((event) => event.type === "first_day_back")) classes.push("has-first-day");
    else if (events.some((event) => event.type === "early_release")) classes.push("has-early");
    if (state.selectedDate === date) classes.push("is-selected");

    const schools = [...new Set(events.map((event) => schoolInfo(event.school).id))];
    const titles = events
      .slice(0, 2)
      .map((event) => `<li>${escapeHtml(event.title)}</li>`)
      .join("");

    cells.push(`
      <button type="button" class="${classes.join(" ")}" data-date="${date}" aria-label="${formatDate(date)}">
        <div class="day-number">${day}</div>
        <div class="day-flags">${dayFlags(events)}</div>
        <div class="dots">${schools.map((id) => `<span class="dot ${id}"></span>`).join("")}</div>
        ${titles ? `<ul class="day-titles">${titles}</ul>` : ""}
      </button>
    `);
  }

  els.monthGrid.innerHTML = cells.join("");
  renderDayDetail();
}

function renderDayDetail() {
  if (!state.selectedDate) {
    els.dayDetail.hidden = true;
    els.dayDetail.innerHTML = "";
    return;
  }
  const events = eventsOn(state.selectedDate);
  els.dayDetail.hidden = false;
  els.dayDetail.innerHTML = `
    <h3>${formatDate(state.selectedDate)}</h3>
    ${
      events.length
        ? events.map(eventCard).join("")
        : "<p>No listed events. If this is a weekday, it is a regular school day for the selected school(s).</p>"
    }
  `;
}

function renderList() {
  const dates = [...new Set(visibleEvents().map((event) => event.date))].sort();
  els.eventList.innerHTML = dates
    .map((date) => {
      const events = eventsOn(date);
      return `
        <article class="list-day">
          <header>
            <h3>${formatDate(date)}</h3>
            <div class="day-flags">${dayFlags(events)}</div>
          </header>
          ${events.map(eventCard).join("")}
        </article>
      `;
    })
    .join("");
}

function renderSources() {
  const links = [];
  const seen = new Set();
  const add = (label, url) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    links.push(`<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a></li>`);
  };

  state.data.schools.forEach((school) => {
    add(`${school.name} calendar`, school.calendar_source);
    add(`${school.name} hours`, school.hours_source);
    add(`${school.name} detailed calendar`, school.alternate_calendar_source);
  });

  els.sourceList.innerHTML = links.join("");
}

function setView(view) {
  state.view = view;
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === view);
  });
  els.monthView.hidden = view !== "month";
  els.listView.hidden = view !== "list";
}

function render() {
  if (!state.data) return;
  document.title = `School Calendar · ${state.data.label}`;
  renderFilters();
  renderLegend();
  renderHours();
  renderKeyDates();
  renderNotes();
  renderMonth();
  renderList();
  renderSources();
  setView(state.view);
  els.status.hidden = true;
  els.hours.hidden = false;
  els.keyDates.hidden = false;
  els.toolbar.hidden = false;
  els.legend.hidden = false;
  els.sources.hidden = false;
  if (!(state.data.notes || []).length) els.notes.hidden = true;
}

async function loadMonth(monthId) {
  const month = state.months.find((item) => item.id === monthId) || state.months[0];
  const response = await fetch(`data/${month.file}`);
  if (!response.ok) throw new Error("Could not load the month file.");
  state.monthId = month.id;
  state.data = await response.json();
  state.selectedDate = null;
  els.monthSelect.value = month.id;
  render();
}

async function start() {
  try {
    const response = await fetch("data/months.json");
    if (!response.ok) throw new Error("Could not load the month list.");
    const catalog = await response.json();
    state.months = catalog.months || [];
    if (!state.months.length) throw new Error("No months are listed yet.");
    els.monthSelect.innerHTML = state.months
      .map((month) => `<option value="${month.id}">${month.label}</option>`)
      .join("");
    await loadMonth(state.months[0].id);
  } catch (error) {
    els.status.hidden = false;
    els.status.textContent =
      "The calendar could not load. If you opened this file directly, use GitHub Pages or a local web server so the browser can read the data folder.";
  }
}

els.monthSelect.addEventListener("change", () => {
  loadMonth(els.monthSelect.value).catch(() => {
    els.status.hidden = false;
    els.status.textContent = "That month could not be loaded.";
  });
});

els.filterGroup.addEventListener("click", (event) => {
  const button = event.target.closest("[data-school]");
  if (!button) return;
  state.school = button.dataset.school;
  render();
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

els.monthGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-date]");
  if (!button) return;
  state.selectedDate = button.dataset.date;
  renderMonth();
});

start();
