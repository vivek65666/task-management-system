let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let editIndex = -1;

function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

function addTask() {

    const taskName = document.getElementById("taskName").value.trim();
    const priority = document.getElementById("priority").value;
    const dueDate = document.getElementById("dueDate").value;

    if (!taskName || !dueDate) {
        alert("Please fill all fields");
        return;
    }

    if (editIndex >= 0) {

        tasks[editIndex] = {
            taskName,
            priority,
            dueDate,
            status: tasks[editIndex].status
        };

        editIndex = -1;

    } else {

        tasks.push({
            taskName,
            priority,
            dueDate,
            status: "Pending"
        });
    }

    saveTasks();

    document.getElementById("taskName").value = "";
    document.getElementById("dueDate").value = "";
    document.getElementById("priority").selectedIndex = 0;

    renderTasks();
}

function renderTasks() {

    const search =
        document.getElementById("search").value.toLowerCase();

    const table =
        document.getElementById("taskTable");

    table.innerHTML = "";

    let completed = 0;

    tasks
        .filter(task =>
            task.taskName.toLowerCase().includes(search)
        )
        .forEach((task, index) => {

            if (task.status === "Completed") {
                completed++;
            }

            table.innerHTML += `
            <tr>
                <td>${task.taskName}</td>

                <td>${task.priority}</td>

                <td>${task.dueDate}</td>

                <td class="${task.status === 'Completed' ? 'completed' : 'pending'}">
                    ${task.status}
                </td>

                <td>
                    <button class="action-btn edit-btn"
                    onclick="editTask(${index})">
                    Edit
                    </button>

                    <button class="action-btn complete-btn"
                    onclick="completeTask(${index})">
                    Complete
                    </button>

                    <button class="action-btn delete-btn"
                    onclick="deleteTask(${index})">
                    Delete
                    </button>
                </td>
            </tr>
            `;
        });

    document.getElementById("total").innerText =
        tasks.length;

    document.getElementById("completed").innerText =
        completed;

    document.getElementById("pending").innerText =
        tasks.length - completed;
}

function editTask(index) {

    document.getElementById("taskName").value =
        tasks[index].taskName;

    document.getElementById("priority").value =
        tasks[index].priority;

    document.getElementById("dueDate").value =
        tasks[index].dueDate;

    editIndex = index;
}

function completeTask(index) {

    tasks[index].status = "Completed";

    saveTasks();

    renderTasks();
}

function deleteTask(index) {

    if (confirm("Are you sure you want to delete this task?")) {

        tasks.splice(index, 1);

        saveTasks();

        renderTasks();
    }
}

renderTasks();