const STORAGE_KEY = "studyflow-planner-v1";
const defaults = { tasks: [], schedule: null, startTime: "09:00", endTime: "17:00" };

function loadState() {
    try {
        return { ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") };
    } catch {
        return { ...defaults };
    }
}

const state = loadState();
let editingId = null;
const taskForm = document.getElementById("task-form");
const taskView = document.getElementById("task-view");
const calendarView = document.getElementById("calendar-view");
const saveNote = document.getElementById("save-note");
const message = document.getElementById("form-message");
const generateButton = document.getElementById("generate-schedule");

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        saveNote.textContent = "Your plan saves automatically";
    } catch {
        saveNote.textContent = "Could not save in this browser";
    }
}

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function formatDate(dateString) {
    if (!dateString) return "No due date";
    const date = new Date(`${dateString}T12:00:00`);
    return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function renderTasks() {
    taskView.replaceChildren();
    document.getElementById("task-count").textContent = state.tasks.length;

    if (!state.tasks.length) {
        const empty = makeElement("div", "empty-tasks");
        empty.append(makeElement("span", "empty-task-icon", "＋"), makeElement("p", "", "Your task list is clear. Add your first task to get started."));
        taskView.append(empty);
        return;
    }

    state.tasks.forEach((task) => {
        const card = makeElement("article", "task-card");
        const details = makeElement("div", "task-details");
        details.append(makeElement("h4", "", task.name));
        const meta = makeElement("p", "task-meta", `${formatDate(task.duedate)} · ${task.effort} ${Number(task.effort) === 1 ? "hour" : "hours"}`);
        const priority = makeElement("span", `priority priority-${task.importance || 2}`, ["", "Low", "Medium", "High"][task.importance || 2]);
        details.append(meta, priority);
        const actions = makeElement("div", "task-actions");
        const edit = makeElement("button", "icon-button", "Edit");
        edit.type = "button";
        edit.setAttribute("aria-label", `Edit ${task.name}`);
        edit.addEventListener("click", () => startEditing(task));
        const remove = makeElement("button", "icon-button remove-button", "Remove");
        remove.type = "button";
        remove.setAttribute("aria-label", `Remove ${task.name}`);
        remove.addEventListener("click", () => removeTask(task.id));
        actions.append(edit, remove);
        card.append(details, actions);
        taskView.append(card);
    });
}

function renderSchedule() {
    calendarView.replaceChildren();
    const result = state.schedule;
    if (!result || !Array.isArray(result.schedule) || result.schedule.length === 0) {
        const empty = makeElement("div", "empty-schedule");
        empty.append(makeElement("span", "empty-icon", "✳"), makeElement("h3", "", "Your next step starts here"), makeElement("p", "", "Add a few tasks, then build a schedule that gives each one a place."));
        calendarView.append(empty);
        return;
    }

    const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const dayIndex = (value) => weekdays.findIndex((day) => new RegExp(`\\b${day.slice(0, 3)}\\w*\\b`, "i").test(value || ""));
    const minutes = (value) => {
        const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
        if (!match) return null;
        let hours = Number(match[1]);
        const mins = Number(match[2]);
        if (mins > 59 || hours > 23) return null;
        if (match[3]) {
            hours %= 12;
            if (match[3].toUpperCase() === "PM") hours += 12;
        }
        return hours * 60 + mins;
    };
    const clockLabel = (value) => {
        const hour = Math.floor(value / 60);
        const minute = value % 60;
        const suffix = hour >= 12 ? "PM" : "AM";
        return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
    };
    const blocks = result.schedule.map((block) => ({
        ...block,
        weekday: dayIndex(block.day),
        start: minutes(block.startTime),
        end: minutes(block.endTime),
    })).filter((block) => block.weekday >= 0 && block.start !== null && block.end !== null && block.end > block.start);

    if (!blocks.length) {
        const empty = makeElement("div", "empty-schedule error-state");
        empty.append(makeElement("span", "empty-icon", "↻"), makeElement("h3", "", "We couldn’t display this schedule"), makeElement("p", "", "The schedule didn’t include recognizable weekdays and times. Try generating it again."));
        calendarView.append(empty);
        return;
    }

    const content = makeElement("div", "schedule-results");
    content.append(makeElement("p", "schedule-summary", result.summary || "Your schedule is ready. Take it one block at a time."));
    const grid = makeElement("div", "week-grid");
    grid.setAttribute("role", "grid");
    grid.setAttribute("aria-label", "Weekly schedule, Monday through Sunday");
    const firstSlot = Math.floor(Math.min(...blocks.map((block) => block.start)) / 30) * 30;
    const lastSlot = Math.ceil(Math.max(...blocks.map((block) => block.end)) / 30) * 30;
    const slotCount = Math.max(1, (lastSlot - firstSlot) / 30);
    grid.style.setProperty("--slot-count", slotCount);
    grid.style.gridTemplateRows = `42px repeat(${slotCount}, 38px)`;

    const corner = makeElement("div", "week-corner");
    corner.setAttribute("role", "columnheader");
    grid.append(corner);
    weekdays.forEach((day) => {
        const heading = makeElement("div", "week-day", day.slice(0, 3));
        heading.setAttribute("role", "columnheader");
        grid.append(heading);
    });

    for (let slot = 0; slot < slotCount; slot += 1) {
        const slotTime = firstSlot + slot * 30;
        const label = makeElement("div", `week-time${slotTime % 60 ? " half-hour" : ""}`, slotTime % 60 ? "" : clockLabel(slotTime));
        label.setAttribute("role", "rowheader");
        grid.append(label);
        weekdays.forEach(() => {
            const cell = makeElement("div", "week-cell");
            cell.setAttribute("role", "gridcell");
            grid.append(cell);
        });
    }

    blocks.forEach((block) => {
        const item = makeElement("article", `week-event ${block.type === "break" ? "is-break" : ""}`);
        item.style.gridColumn = String(block.weekday + 2);
        const startOffset = Math.max(0, Math.floor((block.start - firstSlot) / 30));
        const endOffset = Math.min(slotCount, Math.ceil((block.end - firstSlot) / 30));
        item.style.gridRow = `${startOffset + 2} / span ${Math.max(1, endOffset - startOffset)}`;
        item.append(makeElement("strong", "week-event-time", `${clockLabel(block.start)} – ${clockLabel(block.end)}`));
        item.append(makeElement("span", "week-event-title", block.title || "Study session"));
        if (block.notes) item.append(makeElement("span", "week-event-notes", block.notes));
        item.setAttribute("aria-label", `${weekdays[block.weekday]}, ${clockLabel(block.start)} to ${clockLabel(block.end)}: ${block.title || "Study session"}${block.notes ? `. ${block.notes}` : ""}`);
        grid.append(item);
    });
    content.append(grid);
    calendarView.append(content);
}

function invalidateSchedule() {
    state.schedule = null;
    saveState();
    renderSchedule();
}

function startEditing(task) {
    editingId = task.id;
    document.getElementById("task-name").value = task.name;
    document.getElementById("due-date").value = task.duedate;
    document.getElementById("effort").value = task.effort;
    document.getElementById("importance").value = String(task.importance || 2);
    document.getElementById("task-form-title").textContent = "Edit task";
    document.getElementById("task-submit").textContent = "Save changes";
    document.getElementById("cancel-edit").hidden = false;
    document.getElementById("task-name").focus();
}

function resetEditor() {
    editingId = null;
    taskForm.reset();
    document.getElementById("importance").value = "2";
    document.getElementById("task-form-title").textContent = "Add a task";
    document.getElementById("task-submit").textContent = "＋ Add to my list";
    document.getElementById("cancel-edit").hidden = true;
}

function removeTask(id) {
    state.tasks = state.tasks.filter((task) => task.id !== id);
    if (editingId === id) resetEditor();
    renderTasks();
    invalidateSchedule();
    message.textContent = "Task removed.";
}

taskForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const task = {
        id: editingId || (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`),
        name: document.getElementById("task-name").value.trim(),
        effort: Number(document.getElementById("effort").value),
        duedate: document.getElementById("due-date").value,
        importance: Number(document.getElementById("importance").value),
    };
    if (!task.name || !task.duedate || !Number.isFinite(task.effort) || task.effort <= 0) return;

    if (editingId) {
        state.tasks = state.tasks.map((existing) => existing.id === editingId ? task : existing);
        message.textContent = "Task updated.";
    } else {
        state.tasks.push(task);
        message.textContent = "Task added to your list.";
    }
    resetEditor();
    renderTasks();
    invalidateSchedule();
});

document.getElementById("cancel-edit").addEventListener("click", resetEditor);

document.getElementById("start-time").value = state.startTime;
document.getElementById("end-time").value = state.endTime;
for (const id of ["start-time", "end-time"]) {
    document.getElementById(id).addEventListener("change", () => {
        state.startTime = document.getElementById("start-time").value;
        state.endTime = document.getElementById("end-time").value;
        invalidateSchedule();
    });
}

generateButton.addEventListener("click", async () => {
    message.textContent = "";
    if (!state.tasks.length) {
        message.textContent = "Add at least one task before building your schedule.";
        return;
    }
    const startTime = document.getElementById("start-time").value;
    const endTime = document.getElementById("end-time").value;
    if (!startTime || !endTime || endTime <= startTime) {
        message.textContent = "Choose a valid study window. The end time must be after the start time.";
        return;
    }

    generateButton.disabled = true;
    generateButton.innerHTML = '<span class="spinner" aria-hidden="true"></span> Making your plan…';
    calendarView.replaceChildren(makeElement("div", "loading-state", "Finding a good rhythm for your tasks…"));
    try {
        const response = await fetch("/api/generate-schedule", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ tasks: state.tasks, availableHours: `${startTime} - ${endTime}` }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "The schedule could not be created.");
        if (!Array.isArray(data.schedule)) throw new Error("The response did not contain a schedule. Please try again.");
        state.schedule = data;
        saveState();
        renderSchedule();
        message.textContent = "Your schedule is ready.";
    } catch (error) {
        calendarView.replaceChildren();
        const empty = makeElement("div", "empty-schedule error-state");
        empty.append(makeElement("span", "empty-icon", "↻"), makeElement("h3", "", "We couldn’t make your plan"), makeElement("p", "", error.message || "Check your connection and try again."));
        calendarView.append(empty);
        message.textContent = "Please check your setup and try again.";
    } finally {
        generateButton.disabled = false;
        generateButton.innerHTML = "<span>✨</span> Build my schedule";
    }
});

renderTasks();
renderSchedule();
