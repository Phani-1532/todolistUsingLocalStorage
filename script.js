const taskInput = document.getElementById('taskInput');
const dueDateInput = document.getElementById('dueDateInput');
const priorityInput = document.getElementById('priorityInput');
const addTaskBtn = document.getElementById('addTaskBtn');
const taskList = document.getElementById('taskList');

// Modal elements
const deleteModal = document.getElementById('deleteModal');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');

// Edit Modal elements
const editModal = document.getElementById('editModal');
const editTaskInput = document.getElementById('editTaskInput');
const editDueDateInput = document.getElementById('editDueDateInput');
const editPriorityInput = document.getElementById('editPriorityInput');
const saveChangesBtn = document.getElementById('saveChangesBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');

const API_URL = 'http://localhost:3000/api/tasks';

// --- Event Listeners ---

// Fetch tasks when the page loads
document.addEventListener('DOMContentLoaded', fetchTasks);

// Add task when button is clicked
addTaskBtn.addEventListener('click', handleAddTask);

// Add task when Enter key is pressed in the input field
taskInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleAddTask();
    }
});

// --- API Functions ---

async function apiRequest(url, options = {}) { // Default options to an empty object
    const response = await fetch(url, options);
    if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'An unknown error occurred' }));
        throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
    }
    // Handle 204 No Content response for DELETE
    return response.status === 204 ? null : response.json();
}

// --- API Functions ---

async function fetchTasks() {
    try {
        const tasks = await apiRequest(API_URL);
        taskList.innerHTML = ''; // Clear existing list
        tasks.forEach(task => renderTask(task));
    } catch (error) {
        console.error('Error fetching tasks:', error);
        showToast('Could not fetch tasks. Is the server running?', 'error');
    }
}

async function addTask(taskText, dueDate, priority) {
    try {
        const newTask = await apiRequest(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ task: taskText, due_date: dueDate, priority: priority }),
        });
        renderTask(newTask, true); // Render new task at the top
        showToast('Task added successfully!', 'success');
    } catch (error) {
        console.error('Error adding task:', error);
        showToast(`Error: ${error.message}`, 'error');
    }
}

async function updateTask(id, updates) {
    try {
        return await apiRequest(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updates),
        });
    } catch (error) {
        console.error('Error updating task:', error);
        showToast(`Error: ${error.message}`, 'error');
        return null; // Indicate failure
    }
}

async function deleteTask(taskId) {
    try {
        await apiRequest(`${API_URL}/${taskId}`, {
            method: 'DELETE',
        });
        return true; // Indicate success
    } catch (error) {
        console.error('Error deleting task:', error);
        showToast(`Error: ${error.message}`, 'error');
        return false; // Indicate failure
    }
}

// --- DOM Manipulation ---

function handleAddTask() {
    const taskText = taskInput.value.trim();
    const dueDate = dueDateInput.value;
    const priority = priorityInput.value;
    if (taskText === '') {
        showToast('Please enter a task.', 'error');
        return;
    }
    addTask(taskText, dueDate, priority);
    taskInput.value = '';
    dueDateInput.value = '';
    priorityInput.value = 'Medium'; // Reset to default
    taskInput.focus();
}

function renderTask(task, prepend = false) {
    const listItem = document.createElement('li');
    listItem.textContent = task.task;
    listItem.dataset.id = task._id; // Use _id from MongoDB
    if (task.completed) {
        listItem.classList.add('completed');
    }

    // Add animation class for new tasks
    if (prepend) {
        listItem.classList.add('task-item-enter');
    }

    // Create a span for the task text to allow for easier editing
    const taskTextSpan = document.createElement('span');
    taskTextSpan.className = 'task-text';
    taskTextSpan.textContent = task.task;

    // Create and append due date element
    if (task.due_date) {
        const dueDateSpan = document.createElement('span');
        dueDateSpan.className = 'due-date';

        // Format date for display and check if it's overdue
        const dueDate = new Date(task.due_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Normalize today's date

        dueDateSpan.textContent = `Due: ${dueDate.toLocaleDateString()}`;
        if (dueDate < today && !task.completed) {
            dueDateSpan.classList.add('overdue');
        }
        taskTextSpan.appendChild(dueDateSpan);
    }

    listItem.textContent = ''; // Clear the li's direct text
    listItem.appendChild(taskTextSpan);

    // Toggle completion on click
    listItem.addEventListener('click', () => toggleComplete(task, listItem));

    // --- Create a container for all controls (badge and buttons) ---
    const controlsContainer = document.createElement('div');
    controlsContainer.className = 'task-controls';

    // --- Create buttons ---
    const buttonContainer = document.createElement('div');
    buttonContainer.className = 'button-group';

    const editBtn = document.createElement('button');
    editBtn.textContent = 'Edit';
    editBtn.className = 'action-btn edit-btn';
    editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        showEditModal(task); // Pass the whole task object
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Delete';
    deleteBtn.className = 'delete-btn';
    deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // Prevent any parent event handlers from being executed
        showDeleteModal(task._id, listItem); // Use _id
    });

    // --- Create and append priority badge ---
    const priorityBadge = document.createElement('span');
    priorityBadge.className = `priority-badge priority-${task.priority}`;
    priorityBadge.textContent = task.priority;

    buttonContainer.appendChild(editBtn);
    buttonContainer.appendChild(deleteBtn);

    controlsContainer.appendChild(priorityBadge);
    controlsContainer.appendChild(buttonContainer);
    listItem.appendChild(controlsContainer);

    if (prepend) {
        taskList.prepend(listItem);
    } else {
        taskList.appendChild(listItem);
    }
}

async function toggleComplete(task, listItem) {
    const newCompletedStatus = !listItem.classList.contains('completed');
    const updatedTask = await updateTask(task._id, { completed: newCompletedStatus }); // Use _id
    if (updatedTask) {
        // The line-through animation is handled by CSS classes, but we need to update the overdue status
        // which requires a full re-render.
        listItem.classList.toggle('completed', updatedTask.completed);
        // A small delay allows the animation to be seen before a potential re-render
        setTimeout(() => {
            fetchTasks();
        }, 600); // Should be slightly longer than the animation
    }
}

function showDeleteModal(taskId, listItem) {
    deleteModal.classList.add('visible');

    const confirmHandler = async () => {
        if (await deleteTask(taskId)) {
            listItem.remove();
            showToast('Task deleted.', 'success');
        }
        closeModal();
    };

    const cancelHandler = () => closeModal();

    const closeModal = () => {
        deleteModal.classList.remove('visible');
        confirmDeleteBtn.removeEventListener('click', confirmHandler);
        cancelDeleteBtn.removeEventListener('click', cancelHandler);
    };

    confirmDeleteBtn.addEventListener('click', confirmHandler);
    cancelDeleteBtn.addEventListener('click', cancelHandler);
}

function showEditModal(task) {
    // Populate the modal with the current task's data
    editTaskInput.value = task.task;
    editDueDateInput.value = task.due_date ? task.due_date.split('T')[0] : '';
    editPriorityInput.value = task.priority;

    editModal.classList.add('visible');

    const saveHandler = async () => {
        const newText = editTaskInput.value.trim();
        const newDueDate = editDueDateInput.value;
        const newPriority = editPriorityInput.value;

        const hasChanged = newText !== task.task ||
            newDueDate !== (task.due_date ? task.due_date.split('T')[0] : '') ||
            newPriority !== task.priority;

        if (newText && hasChanged) {
            const updatedTask = await updateTask(task._id, { task: newText, due_date: newDueDate, priority: newPriority }); // Use _id
            if (updatedTask) {
                showToast('Task updated!', 'success');
                fetchTasks(); // Refresh the entire list to show changes
            }
        }
        closeModal();
    };

    const cancelHandler = () => closeModal();

    const closeModal = () => {
        editModal.classList.remove('visible');
        saveChangesBtn.removeEventListener('click', saveHandler);
        cancelEditBtn.removeEventListener('click', cancelHandler);
    };

    saveChangesBtn.addEventListener('click', saveHandler);
    cancelEditBtn.addEventListener('click', cancelHandler);
}
