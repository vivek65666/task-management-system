// Global App State
let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let editIndex = -1;

// Sorting State
let currentSortColumn = null;
let isAscending = true;

// Chart.js References
let categoryChartInstance = null;
let priorityChartInstance = null;

// Pomodoro Timer State
let timerInterval = null;
let timerSeconds = 25 * 60;
let isTimerRunning = false;

// Drag and Drop State
let dragStartIndex = -1;

// 1. INITIALIZATION & SHORTCUTS
document.addEventListener("DOMContentLoaded", () => {
    initTheme();
    setupKeyboardShortcuts();
    renderTasks();

    // Web Notifications Setup
    requestNotificationPermission();
    checkTaskDeadlines();
    setInterval(checkTaskDeadlines, 60000); // Check deadlines every 60 seconds
});

function setupKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
        // Ctrl + N or Cmd + N: Focus Task Input
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "n") {
            e.preventDefault();
            const input = document.getElementById("taskName");
            if (input) input.focus();
        }

        // / : Focus Search Input
        if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
            e.preventDefault();
            const searchInput = document.getElementById("search");
            if (searchInput) searchInput.focus();
        }

        // Escape: Clear Focus or Close Modal
        if (e.key === "Escape") {
            const modal = document.getElementById("pomodoroModal");
            if (modal && modal.style.display === "flex") {
                togglePomodoroModal();
            } else {
                document.activeElement.blur();
            }
        }
    });
}

// 2. LOCAL STORAGE MANAGEMENT
function saveTasks() {
    localStorage.setItem("tasks", JSON.stringify(tasks));
}

// 3. TASK CRUD OPERATIONS
function addTask() {
    const taskName = document.getElementById("taskName").value.trim();
    const priority = document.getElementById("priority").value;
    const category = document.getElementById("category").value;
    const dueDate = document.getElementById("dueDate").value;

    if (!taskName || !dueDate) {
        alert("Please provide both a Task Name and a Due Date.");
        return;
    }

    if (editIndex >= 0) {
        tasks[editIndex] = {
            taskName,
            priority,
            category,
            dueDate,
            status: tasks[editIndex].status,
            notifiedToday: tasks[editIndex].dueDate === dueDate ? tasks[editIndex].notifiedToday : false
        };
        editIndex = -1;
        document.getElementById("submitBtn").innerHTML = `<i class="fa-solid fa-plus"></i> Add Task`;
    } else {
        tasks.push({
            taskName,
            priority,
            category,
            dueDate,
            status: "Pending",
            notifiedToday: false
        });
    }

    saveTasks();
    resetForm();
    renderTasks();
}

function resetForm() {
    document.getElementById("taskName").value = "";
    document.getElementById("dueDate").value = "";
    document.getElementById("priority").selectedIndex = 1;
    document.getElementById("category").selectedIndex = 0;
}

function editTask(index) {
    document.getElementById("taskName").value = tasks[index].taskName;
    document.getElementById("priority").value = tasks[index].priority;
    document.getElementById("category").value = tasks[index].category;
    document.getElementById("dueDate").value = tasks[index].dueDate;

    editIndex = index;
    document.getElementById("submitBtn").innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Update Task`;
    document.getElementById("taskName").focus();
}

function completeTask(index) {
    tasks[index].status = tasks[index].status === "Completed" ? "Pending" : "Completed";
    saveTasks();
    renderTasks();
}

function deleteTask(index) {
    if (confirm("Are you sure you want to delete this task?")) {
        tasks.splice(index, 1);
        if (editIndex === index) {
            editIndex = -1;
            document.getElementById("submitBtn").innerHTML = `<i class="fa-solid fa-plus"></i> Add Task`;
            resetForm();
        }
        saveTasks();
        renderTasks();
    }
}

// Inline Title Editing
function makeEditable(element, index) {
    const currentText = tasks[index].taskName;
    const input = document.createElement("input");
    input.type = "text";
    input.value = currentText;
    input.className = "inline-edit-input";

    input.onblur = function () {
        if (input.value.trim() !== "") {
            tasks[index].taskName = input.value.trim();
            saveTasks();
        }
        renderTasks();
    };

    input.onkeydown = function (e) {
        if (e.key === "Enter") {
            input.blur();
        }
    };

    element.innerHTML = "";
    element.appendChild(input);
    input.focus();
}

// 4. SORTING
function sortTasks(column) {
    if (currentSortColumn === column) {
        isAscending = !isAscending;
    } else {
        currentSortColumn = column;
        isAscending = true;
    }

    tasks.sort((a, b) => {
        let valA = a[column].toLowerCase();
        let valB = b[column].toLowerCase();

        if (column === 'dueDate') {
            valA = new Date(a.dueDate);
            valB = new Date(b.dueDate);
        }

        if (valA < valB) return isAscending ? -1 : 1;
        if (valA > valB) return isAscending ? 1 : -1;
        return 0;
    });

    saveTasks();
    renderTasks();
}

// 5. DATE BADGES
function getDueDateBadge(dueDateStr, isCompleted) {
    if (isCompleted) return `<span>${dueDateStr}</span>`;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const taskDate = new Date(dueDateStr + "T00:00:00");

    if (taskDate < today) {
        return `<span class="badge badge-overdue"><i class="fa-solid fa-triangle-exclamation"></i> Overdue (${dueDateStr})</span>`;
    } else if (taskDate.getTime() === today.getTime()) {
        return `<span class="badge badge-due-today"><i class="fa-solid fa-bell"></i> Due Today</span>`;
    }
    return `<span>${dueDateStr}</span>`;
}

// 6. RENDER ENGINE & EMPTY STATES
function renderTasks() {
    const search = document.getElementById("search").value.toLowerCase();
    const filterPriority = document.getElementById("filterPriority").value;
    const filterCategory = document.getElementById("filterCategory").value;

    const table = document.getElementById("taskTable");
    table.innerHTML = "";

    let completedCount = 0;

    const filteredTasks = tasks
        .map((task, originalIndex) => ({ ...task, originalIndex }))
        .filter(item => {
            const matchesSearch = item.taskName.toLowerCase().includes(search);
            const matchesPriority = filterPriority === "All" || item.priority === filterPriority;
            const matchesCategory = filterCategory === "All" || item.category === filterCategory;
            return matchesSearch && matchesPriority && matchesCategory;
        });

    if (filteredTasks.length === 0) {
        table.innerHTML = `
            <tr>
                <td colspan="7" class="empty-state-cell">
                    <div class="empty-state-box">
                        <i class="fa-solid fa-folder-open empty-icon"></i>
                        <h3>No Tasks Found</h3>
                        <p>${tasks.length === 0 ? 'Start by adding a task above!' : 'Try adjusting your search or filter options.'}</p>
                    </div>
                </td>
            </tr>
        `;
    } else {
        filteredTasks.forEach(item => {
            const isCompleted = item.status === "Completed";

            const row = document.createElement("tr");
            row.setAttribute("draggable", "true");
            row.dataset.index = item.originalIndex;

            row.addEventListener("dragstart", handleDragStart);
            row.addEventListener("dragover", handleDragOver);
            row.addEventListener("drop", handleDrop);
            row.addEventListener("dragend", handleDragEnd);

            row.innerHTML = `
                <td class="drag-handle"><i class="fa-solid fa-grip-vertical"></i></td>
                <td ondblclick="makeEditable(this, ${item.originalIndex})"><strong>${item.taskName}</strong></td>
                <td><span class="badge badge-category">${item.category}</span></td>
                <td><span class="badge badge-priority-${item.priority.toLowerCase()}">${item.priority}</span></td>
                <td>${getDueDateBadge(item.dueDate, isCompleted)}</td>
                <td class="${isCompleted ? 'completed' : 'pending'}">${item.status}</td>
                <td>
                    <button class="action-btn edit-btn" onclick="editTask(${item.originalIndex})"><i class="fa-solid fa-pen"></i></button>
                    <button class="action-btn complete-btn" onclick="completeTask(${item.originalIndex})"><i class="fa-solid fa-check"></i></button>
                    <button class="action-btn delete-btn" onclick="deleteTask(${item.originalIndex})"><i class="fa-solid fa-trash"></i></button>
                </td>
            `;

            table.appendChild(row);
        });
    }

    // Compute Statistics
    tasks.forEach(t => { if (t.status === "Completed") completedCount++; });
    const totalCount = tasks.length;
    const pendingCount = totalCount - completedCount;
    const percentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    document.getElementById("total").innerText = totalCount;
    document.getElementById("completed").innerText = completedCount;
    document.getElementById("pending").innerText = pendingCount;
    document.getElementById("progressPercent").innerText = `${percentage}%`;
    document.getElementById("progressBar").style.width = `${percentage}%`;

    updateCharts();
}

// 7. CHART.JS ANALYTICS
function updateCharts() {
    const categories = ["Work", "Personal", "Urgent", "Others"];
    const categoryCounts = categories.map(cat => tasks.filter(t => t.category === cat).length);

    const priorities = ["High", "Medium", "Low"];
    const priorityCounts = priorities.map(p => tasks.filter(t => t.priority === p).length);

    const ctxCat = document.getElementById("categoryChart").getContext("2d");
    if (categoryChartInstance) categoryChartInstance.destroy();

    categoryChartInstance = new Chart(ctxCat, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: categoryCounts,
                backgroundColor: ['#0969da', '#28a745', '#dc3545', '#6c757d']
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    const ctxPri = document.getElementById("priorityChart").getContext("2d");
    if (priorityChartInstance) priorityChartInstance.destroy();

    priorityChartInstance = new Chart(ctxPri, {
        type: 'bar',
        data: {
            labels: priorities,
            datasets: [{
                label: 'Tasks',
                data: priorityCounts,
                backgroundColor: ['#dc3545', '#ffc107', '#28a745']
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
        }
    });
}

// 8. DATA MANAGEMENT (EXPORT / IMPORT)
function exportData(format = 'json') {
    if (tasks.length === 0) {
        alert("No tasks available to export!");
        return;
    }

    const todayStr = new Date().toISOString().slice(0, 10);

    if (format === 'json') {
        const jsonString = JSON.stringify(tasks, null, 2);
        const blob = new Blob([jsonString], { type: "application/json" });
        downloadBlob(blob, `tasks_backup_${todayStr}.json`);
    } else if (format === 'csv') {
        const headers = ["Task Name", "Priority", "Category", "Due Date", "Status"];
        const csvRows = [headers.join(",")];

        tasks.forEach(t => {
            const row = [
                `"${(t.taskName || '').replace(/"/g, '""')}"`,
                `"${t.priority || ''}"`,
                `"${t.category || ''}"`,
                `"${t.dueDate || ''}"`,
                `"${t.status || ''}"`
            ];
            csvRows.push(row.join(","));
        });

        const csvString = csvRows.join("\n");
        const blob = new Blob([csvString], { type: "text/csv;charset=utf-8;" });
        downloadBlob(blob, `tasks_export_${todayStr}.csv`);
    }
}

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const importedTasks = JSON.parse(e.target.result);
            if (Array.isArray(importedTasks) && validateTaskArray(importedTasks)) {
                if (confirm(`Importing ${importedTasks.length} tasks will replace your current list. Proceed?`)) {
                    tasks = importedTasks;
                    saveTasks();
                    renderTasks();
                    alert("Tasks imported successfully!");
                }
            } else {
                alert("Invalid format: Backup file must be a JSON array containing valid tasks.");
            }
        } catch (err) {
            alert("Error reading JSON file.");
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

function validateTaskArray(data) {
    return data.every(item => 
        typeof item === 'object' && 
        'taskName' in item && 
        'priority' in item && 
        'category' in item && 
        'dueDate' in item && 
        'status' in item
    );
}

// 9. WEB NOTIFICATIONS API
function requestNotificationPermission() {
    if (!("Notification" in window)) return;

    if (Notification.permission === "default") {
        Notification.requestPermission().then(permission => {
            if (permission === "granted") {
                new Notification("Task Alerts Activated!", {
                    body: "You will now receive desktop notifications for upcoming task deadlines.",
                    icon: "https://cdn-icons-png.flaticon.com/512/906/906334.png"
                });
            }
        });
    }
}

function checkTaskDeadlines() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const todayStr = new Date().toISOString().slice(0, 10);

    tasks.forEach(task => {
        if (task.status === "Pending" && task.dueDate === todayStr && !task.notifiedToday) {
            new Notification(`Task Due Today: ${task.taskName}`, {
                body: `Priority: ${task.priority} | Category: ${task.category}`,
                icon: "https://cdn-icons-png.flaticon.com/512/906/906334.png"
            });
            task.notifiedToday = true;
        }
    });

    saveTasks();
}

// 10. DRAG & DROP REORDERING
function handleDragStart(e) {
    dragStartIndex = parseInt(this.dataset.index);
    this.classList.add("dragging");
}

function handleDragOver(e) {
    e.preventDefault();
}

function handleDrop(e) {
    e.preventDefault();
    const dragEndIndex = parseInt(this.dataset.index);

    if (dragStartIndex !== dragEndIndex) {
        const draggedTask = tasks.splice(dragStartIndex, 1)[0];
        tasks.splice(dragEndIndex, 0, draggedTask);
        saveTasks();
        renderTasks();
    }
}

function handleDragEnd() {
    this.classList.remove("dragging");
}

// 11. DARK / LIGHT MODE
function toggleTheme() {
    const currentTheme = document.body.getAttribute("data-theme");
    const newTheme = currentTheme === "dark" ? "light" : "dark";
    
    document.body.setAttribute("data-theme", newTheme);
    localStorage.setItem("theme", newTheme);

    const themeBtn = document.getElementById("themeToggle");
    themeBtn.innerHTML = newTheme === "dark" 
        ? `<i class="fa-solid fa-sun"></i> Light Mode`
        : `<i class="fa-solid fa-moon"></i> Dark Mode`;
}

function initTheme() {
    const savedTheme = localStorage.getItem("theme") || "light";
    if (savedTheme === "dark") {
        document.body.setAttribute("data-theme", "dark");
        document.getElementById("themeToggle").innerHTML = `<i class="fa-solid fa-sun"></i> Light Mode`;
    }
}

// 12. POMODORO TIMER MODAL
function togglePomodoroModal() {
    const modal = document.getElementById("pomodoroModal");
    modal.style.display = modal.style.display === "flex" ? "none" : "flex";
}

function updateTimerDisplay() {
    const mins = Math.floor(timerSeconds / 60);
    const secs = timerSeconds % 60;
    document.getElementById("timerDisplay").innerText = 
        `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function startTimer() {
    if (isTimerRunning) return;
    isTimerRunning = true;
    timerInterval = setInterval(() => {
        if (timerSeconds > 0) {
            timerSeconds--;
            updateTimerDisplay();
        } else {
            clearInterval(timerInterval);
            isTimerRunning = false;
            alert("Pomodoro finished! Take a break.");
            resetTimer();
        }
    }, 1000);
}

function pauseTimer() {
    clearInterval(timerInterval);
    isTimerRunning = false;
}

function resetTimer() {
    pauseTimer();
    timerSeconds = 25 * 60;
    updateTimerDisplay();
}