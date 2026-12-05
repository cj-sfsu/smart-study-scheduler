const tasks = [];

// Create a new section for the tasks in the task view
function createTask(task) {
    // The structure of the task card.
    const taskCard = document.createElement("div");
    taskCard.classList.add("task-card");
    
    const taskCardTitle = document.createElement("h3");
    taskCardTitle.textContent = task.name;
    const taskCardEffort = document.createElement("p");
    taskCardEffort.textContent = `Effort: ${task.effort}`;
    const taskCardDueDate = document.createElement("p");
    taskCardDueDate.textContent = `Due Date: ${task.duedate}`;
    const taskCardImportance = document.createElement("p");
    taskCardImportance.textContent = `Importance: ${task.importance}`;

    // Add all the necessary task information onto the task card.
    taskCard.append(taskCardTitle, taskCardEffort, taskCardDueDate, taskCardImportance);

    return taskCard;

}

// Add the task to the list of tasks the user currently has
document.getElementById('task-form').addEventListener('submit', async function(e) {
    e.preventDefault();

    const taskName = document.getElementById('task-name').value;
    const effort = document.getElementById('effort').value;
    const dueDate = document.getElementById('due-date').value;
    const importance = document.getElementById('importance').value;

    const task = {
        name: taskName,
        effort: Number(effort),
        duedate: dueDate,
        importance: importance,
    };

    // Add the task to the list of tasks.
    tasks.push(task);

    // Add the task card onto the task view.
    const taskView = document.getElementById('task-view');

    taskView.appendChild(createTask(task));

    e.target.reset();
});


// Sending the tasks to the model in the backend.
document.getElementById('generate-schedule').addEventListener('click', async function(e) {

    const startTime = document.getElementById('start-time').value;
    const endTime = document.getElementById('end-time').value;

    const response = await fetch("/api/generate-schedule", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            tasks: tasks,
            availableHours: `${startTime} - ${endTime}`,
        })
    });

    const data = await response.json();

    const calendarView = document.getElementById('calendar-view');
    calendarView.innerHTML = `
        <div style="background: #e9ecef; padding: 10px; border-radius: 4px; width: 100%;">
            <strong>Scheduled:</strong> ${data.schedule[0].day} <br>
            <em>Allocating 5 hours of focus time...</em>
        </div>
    `;

});