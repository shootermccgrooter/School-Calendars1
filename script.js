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
  kid: "all",
  assignments: { kids: [], items: [] },
  weekStart: null,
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
  schoolwork: document.getElementById("schoolwork"),
  kidFilter: document.getElementById("kid-filter"),
  weekLabel: document.getElementById("week-label"),
  weekView: document.getElementById("week-view"),
  routineView: document.getElementById("routine-view"),
  weekPrev: document.getElementById("week-prev"),
  weekNext: document.getElementById("week-next"),
};

const WORK_TYPES = {
  test: "Test",
  quiz: "Quiz",
  project: "Project",
  assignment: "Assignment",
  reading: "Reading",
  other: "Schoolwork",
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

function kidRecord(initials) {
  return (state.assignments.kids || []).find((kid) => kid.initials === initials);
}

function schoolIdForName(name) {
  return schoolInfo(name).id;
}

function itemMatchesFilters(item) {
  if (state.school !== "all" && schoolIdForName(item.school) !== state.school) return false;
  if (state.kid === "all") return true;
  const kid = kidRecord(state.kid);
  if (!kid) return false;
  if (item.initials === state.kid) return true;
  return item.initials === "unknown" && item.school === kid.school;
}

function visibleEvents() {
  return state.data.events.filter((event) => {
    if (state.kid !== "all") {
      const kid = kidRecord(state.kid);
      if (!kid || event.school !== kid.school) return false;
    }
    if (state.school === "all") return true;
    return schoolInfo(event.school).id === state.school;
  });
}

function visibleAssignments() {
  return (state.assignments.items || []).filter(itemMatchesFilters);
}

function datedAssignmentsOn(date) {
  return visibleAssignments().filter((item) => item.date === date);
}

function workClass(type) {
  if (type === "test" || type === "quiz") return "work-test";
  if (type === "project") return "work-project";
  if (type === "reading") return "work-reading";
  if (type === "assignment") return "work-assignment";
  return "work-other";
}

function assignmentCard(item) {
  const label = item.initials === "unknown" ? "School" : item.initials;
  return `
    <article class="work-item">
      <div class="event-meta">
        <span class="pill initials">${escapeHtml(label)}</span>
        <span class="pill ${workClass(item.type)}">${escapeHtml(WORK_TYPES[item.type] || "Schoolwork")}</span>
      </div>
      <h3>${escapeHtml(item.title)}</h3>
      <p>${escapeHtml(item.subject || "General")}${item.date ? ` · ${escapeHtml(formatShortDate(item.date))}` : ""}${item.recurring ? ` · ${escapeHtml(item.recurring)}` : ""}</p>
      ${item.date_note ? `<p>${escapeHtml(item.date_note)}</p>` : ""}
    </article>
  `;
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

function dayEntries(date) {
  return {
    events: eventsOn(date),
    assignments: datedAssignmentsOn(date),
  };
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
    const { events, assignments } = dayEntries(date);
    const weekday = new Date(year, month - 1, day).getDay();
    const classes = ["day"];
    if (weekday === 0 || weekday === 6) classes.push("is-weekend");
    if (events.some((event) => event.type === "no_school")) classes.push("has-no-school");
    else if (events.some((event) => event.type === "first_day_back")) classes.push("has-first-day");
    else if (events.some((event) => event.type === "early_release")) classes.push("has-early");
    if (state.selectedDate === date) classes.push("is-selected");

    const schools = [...new Set([
      ...events.map((event) => schoolInfo(event.school).id),
      ...assignments.map((item) => schoolInfo(item.school).id),
    ])];
    const titles = [
      ...assignments.map((item) => `${item.initials === "unknown" ? "School" : item.initials}: ${item.title}`),
      ...events.map((event) => event.title),
    ]
      .slice(0, 3)
      .map((title) => `<li>${escapeHtml(title)}</li>`)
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
  const { events, assignments } = dayEntries(state.selectedDate);
  els.dayDetail.hidden = false;
  els.dayDetail.innerHTML = `
    <h3>${formatDate(state.selectedDate)}</h3>
    ${
      events.length || assignments.length
        ? `${events.map(eventCard).join("")}${assignments.map(assignmentCard).join("")}`
        : "<p>No listed events. If this is a weekday, it is a regular school day for the selected school(s).</p>"
    }
  `;
}

function renderList() {
  const dates = [...new Set([
    ...visibleEvents().map((event) => event.date),
    ...visibleAssignments().filter((item) => item.date && item.date.startsWith(state.data.month)).map((item) => item.date),
  ])].sort();
  els.eventList.innerHTML = dates
    .map((date) => {
      const { events, assignments } = dayEntries(date);
      return `
        <article class="list-day">
          <header>
            <h3>${formatDate(date)}</h3>
            <div class="day-flags">${dayFlags(events)}</div>
          </header>
          ${events.map(eventCard).join("")}
          ${assignments.map(assignmentCard).join("")}
        </article>
      `;
    })
    .join("");
}

function toIso(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() - copy.getDay());
  return copy;
}

function weekDates() {
  const start = state.weekStart || startOfWeek(new Date());
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
    return toIso(day);
  });
}

function kidsToShow() {
  const kids = state.assignments.kids || [];
  if (state.kid !== "all") return kids.filter((kid) => kid.initials === state.kid);
  if (state.school === "all") return kids;
  return kids.filter((kid) => schoolIdForName(kid.school) === state.school);
}

function personalItems(initials) {
  return (state.assignments.items || []).filter((item) => item.initials === initials);
}

function renderKidFilters() {
  const kids = state.assignments.kids || [];
  els.kidFilter.innerHTML = [
    `<button type="button" class="chip${state.kid === "all" ? " is-active" : ""}" data-kid="all">All initials</button>`,
    ...kids.map((kid) => {
      const active = state.kid === kid.initials ? " is-active" : "";
      return `<button type="button" class="chip${active}" data-kid="${escapeHtml(kid.initials)}">${escapeHtml(kid.initials)}</button>`;
    }),
  ].join("");
}

function renderWeek() {
  const dates = weekDates();
  const start = dates[0];
  const end = dates[6];
  els.weekLabel.textContent = `${formatShortDate(start)} – ${formatShortDate(end)}`;
  const kids = kidsToShow();
  if (!kids.length) {
    els.weekView.innerHTML = `<p class="empty-state">Nothing posted yet.</p>`;
    return;
  }
  els.weekView.innerHTML = kids
    .map((kid) => {
      const personal = personalItems(kid.initials);
      const weekItems = visibleAssignments().filter((item) => {
        if (!item.date || !dates.includes(item.date)) return false;
        return item.initials === kid.initials || (item.initials === "unknown" && item.school === kid.school);
      });
      const schoolEvents = (state.data.events || []).filter(
        (event) => event.school === kid.school && dates.includes(event.date)
      );
      const body = [];
      if (!personal.length) {
        body.push(`<p class="empty-state">Nothing posted yet.</p>`);
      }
      dates.forEach((date) => {
        const dayItems = weekItems.filter((item) => item.date === date);
        const dayEvents = schoolEvents.filter((event) => event.date === date);
        if (!dayItems.length && !dayEvents.length) return;
        body.push(`<h4>${escapeHtml(formatDate(date))}</h4>`);
        body.push(dayEvents.map(eventCard).join(""));
        body.push(dayItems.map(assignmentCard).join(""));
      });
      if (personal.length && !weekItems.length && !schoolEvents.length) {
        body.push(`<p class="empty-state">No dated schoolwork this week.</p>`);
      }
      return `
        <article class="kid-week">
          <h3>${escapeHtml(kid.initials)} · ${escapeHtml(schoolInfo(kid.school).short)}</h3>
          ${body.join("")}
        </article>
      `;
    })
    .join("");
}

function checkKey(itemId) {
  return `schoolwork-${toIso(state.weekStart || startOfWeek(new Date()))}-${itemId}`;
}

function renderRoutines() {
  const kids = kidsToShow();
  els.routineView.innerHTML = kids
    .map((kid) => {
      const routines = personalItems(kid.initials).filter((item) => item.recurring);
      if (!routines.length) {
        return `
          <article class="kid-routines">
            <h3>${escapeHtml(kid.initials)} routines</h3>
            <p class="empty-state">Nothing posted yet.</p>
          </article>
        `;
      }
      return `
        <article class="kid-routines">
          <h3>${escapeHtml(kid.initials)} routines</h3>
          <ul class="routine-list">
            ${routines
              .map((item) => {
                const checked = localStorage.getItem(checkKey(item.id)) === "yes" ? "checked" : "";
                return `
                  <li>
                    <input type="checkbox" id="${escapeHtml(item.id)}" data-check="${escapeHtml(item.id)}" ${checked} />
                    <label for="${escapeHtml(item.id)}">
                      <strong>${escapeHtml(item.title)}</strong>
                      · ${escapeHtml(item.recurring)}
                      ${item.date_note ? `<br>${escapeHtml(item.date_note)}` : ""}
                    </label>
                  </li>
                `;
              })
              .join("")}
          </ul>
        </article>
      `;
    })
    .join("");
}

function renderSchoolwork() {
  if (!state.weekStart) state.weekStart = startOfWeek(new Date());
  renderKidFilters();
  renderWeek();
  renderRoutines();
  els.schoolwork.hidden = false;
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
  renderSchoolwork();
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
    try {
      const workResponse = await fetch("data/assignments.json");
      if (workResponse.ok) state.assignments = await workResponse.json();
    } catch (error) {
      state.assignments = { kids: [], items: [] };
    }
    render();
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

els.kidFilter.addEventListener("click", (event) => {
  const button = event.target.closest("[data-kid]");
  if (!button) return;
  state.kid = button.dataset.kid;
  render();
});

els.weekPrev.addEventListener("click", () => {
  const start = state.weekStart || startOfWeek(new Date());
  state.weekStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
  renderSchoolwork();
});

els.weekNext.addEventListener("click", () => {
  const start = state.weekStart || startOfWeek(new Date());
  state.weekStart = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  renderSchoolwork();
});

els.routineView.addEventListener("change", (event) => {
  const box = event.target.closest("[data-check]");
  if (!box) return;
  localStorage.setItem(checkKey(box.dataset.check), box.checked ? "yes" : "no");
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
