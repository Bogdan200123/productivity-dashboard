document.addEventListener('DOMContentLoaded', () => {
    // --- State Management ---
    let state = {
        habits: [], // { id, text, completed, streak, lastCompletedDate }
        tasks: [],  // { id, text, priority, completed }
        lastLoginDate: new Date().toDateString()
    };

    const loadState = () => {
        const saved = localStorage.getItem('productivityDashboardState');
        if (saved) {
            try {
                state = JSON.parse(saved);
                checkNewDay();
            } catch (e) {
                console.error("Error loading state", e);
            }
        }
    };

    const saveState = () => {
        localStorage.setItem('productivityDashboardState', JSON.stringify(state));
        updateUI();
    };

    const checkNewDay = () => {
        const today = new Date().toDateString();
        if (state.lastLoginDate !== today) {
            // New day reset
            state.habits.forEach(habit => {
                if (!habit.completed) {
                    habit.streak = 0; // Lost streak
                }
                habit.completed = false;
            });
            state.lastLoginDate = today;
            saveState(); // Saves and updates UI
        }
    };

    // --- Time and Quotes ---
    const updateTime = () => {
        const now = new Date();
        document.getElementById('current-time').textContent = 
            now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
        
        const hour = now.getHours();
        let greeting = 'Доброй ночи!';
        if (hour >= 6 && hour < 12) greeting = 'Доброе утро!';
        else if (hour >= 12 && hour < 18) greeting = 'Добрый день!';
        else if (hour >= 18 && hour < 23) greeting = 'Добрый вечер!';
        document.getElementById('greeting').textContent = greeting;
    };
    setInterval(updateTime, 1000);
    updateTime();

    const quotes = [
        "«Делай сегодня то, что другие не хотят, завтра будешь жить так, как другие не могут».",
        "«Секрет успеха — в постоянстве цели».",
        "«Дисциплина — это мост между целями и достижениями».",
        "«Даже самый длинный путь начинается с первого шага».",
        "«То, что измеряется, то управляется»."
    ];
    document.getElementById('quote-text').textContent = quotes[Math.floor(Math.random() * quotes.length)];

    // --- Habits Logic ---
    const renderHabits = () => {
        const list = document.getElementById('habits-list');
        list.innerHTML = '';
        state.habits.forEach(habit => {
            const el = document.createElement('div');
            el.className = 'list-item';
            el.innerHTML = `
                <div class="item-left">
                    <input type="checkbox" class="item-checkbox" data-id="${habit.id}" ${habit.completed ? 'checked' : ''}>
                    <span class="item-text">${habit.text}</span>
                </div>
                <div class="item-left">
                    ${habit.streak > 0 ? `<span class="streak-badge">🔥 ${habit.streak}</span>` : ''}
                    <button class="delete-btn" data-id="${habit.id}">×</button>
                </div>
            `;
            list.appendChild(el);
        });
    };

    document.getElementById('add-habit-btn').addEventListener('click', () => {
        const input = document.getElementById('new-habit-input');
        const text = input.value.trim();
        if (text) {
            state.habits.push({
                id: Date.now().toString(),
                text: text,
                completed: false,
                streak: 0,
                lastCompletedDate: null
            });
            input.value = '';
            saveState();
        }
    });

    document.getElementById('habits-list').addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        if (!id) return;

        if (e.target.classList.contains('item-checkbox')) {
            const habit = state.habits.find(h => h.id === id);
            habit.completed = e.target.checked;
            
            if (habit.completed) {
                habit.streak++;
                habit.lastCompletedDate = new Date().toDateString();
            } else {
                habit.streak = Math.max(0, habit.streak - 1);
            }
            saveState();
        } else if (e.target.classList.contains('delete-btn')) {
            state.habits = state.habits.filter(h => h.id !== id);
            saveState();
        }
    });

    // --- Tasks Logic ---
    let currentTaskFilter = 'all';

    const renderTasks = () => {
        const list = document.getElementById('tasks-list');
        list.innerHTML = '';
        
        const filteredTasks = state.tasks.filter(task => {
            if (currentTaskFilter === 'all') return true;
            return task.priority === currentTaskFilter;
        });

        // Sort: incomplete first, then by priority (high > medium > low)
        const priorityWeight = { high: 3, medium: 2, low: 1 };
        filteredTasks.sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return priorityWeight[b.priority] - priorityWeight[a.priority];
        });

        filteredTasks.forEach(task => {
            const el = document.createElement('div');
            el.className = 'list-item';
            el.innerHTML = `
                <div class="item-left">
                    <input type="checkbox" class="item-checkbox" data-id="${task.id}" ${task.completed ? 'checked' : ''}>
                    <div class="priority-indicator priority-${task.priority}"></div>
                    <span class="item-text">${task.text}</span>
                </div>
                <button class="delete-btn" data-id="${task.id}">×</button>
            `;
            list.appendChild(el);
        });
    };

    document.getElementById('add-task-btn').addEventListener('click', () => {
        const input = document.getElementById('new-task-input');
        const priority = document.getElementById('new-task-priority').value;
        const text = input.value.trim();
        if (text) {
            state.tasks.push({
                id: Date.now().toString(),
                text: text,
                priority: priority,
                completed: false
            });
            input.value = '';
            saveState();
        }
    });

    document.getElementById('tasks-list').addEventListener('click', (e) => {
        const id = e.target.getAttribute('data-id');
        if (!id) return;

        if (e.target.classList.contains('item-checkbox')) {
            const task = state.tasks.find(t => t.id === id);
            task.completed = e.target.checked;
            saveState();
        } else if (e.target.classList.contains('delete-btn')) {
            state.tasks = state.tasks.filter(t => t.id !== id);
            saveState();
        }
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            currentTaskFilter = e.target.getAttribute('data-priority');
            renderTasks();
        });
    });

    // --- Analytics & Charts ---
    let chartInstance = null;

    const renderChart = () => {
        const ctx = document.getElementById('habitsChart').getContext('2d');
        
        const completedHabits = state.habits.filter(h => h.completed).length;
        const totalHabits = state.habits.length;
        const uncompletedHabits = Math.max(0, totalHabits - completedHabits);

        const data = totalHabits === 0 ? [0, 1] : [completedHabits, uncompletedHabits];
        const bgColors = totalHabits === 0 ? ['#3b82f6', '#1e293b'] : ['#3b82f6', '#1e293b'];

        if (chartInstance) {
            chartInstance.data.datasets[0].data = data;
            chartInstance.data.datasets[0].backgroundColor = bgColors;
            chartInstance.update();
        } else {
            chartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Выполнено', 'Осталось (или нет привычек)'],
                    datasets: [{
                        data: data,
                        backgroundColor: bgColors,
                        borderWidth: 0,
                        hoverOffset: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: { enabled: totalHabits > 0 }
                    },
                    cutout: '75%'
                }
            });
        }
    };

    const updateAIAdvice = () => {
        const adviceEl = document.getElementById('ai-advice-text');
        const totalTasks = state.tasks.length;
        const completedTasks = state.tasks.filter(t => t.completed).length;
        const highPriorityPending = state.tasks.filter(t => !t.completed && t.priority === 'high').length;
        
        const totalHabits = state.habits.length;
        const completedHabits = state.habits.filter(h => h.completed).length;

        let advice = "Добавьте задачи и привычки, чтобы я мог дать совет!";

        if (totalTasks > 0 || totalHabits > 0) {
            if (highPriorityPending > 0) {
                advice = `У вас ${highPriorityPending} невыполненных важных задач. Сфокусируйтесь на них прямо сейчас! 🔥`;
            } else if (totalHabits > 0 && completedHabits < totalHabits / 2) {
                advice = "Время заняться привычками! Выполнение рутины создает фундамент для больших достижений. 🌱";
            } else if (completedTasks === totalTasks && totalTasks > 0) {
                advice = "Отличная работа! Все задачи выполнены. Время для отдыха или планирования завтрашнего дня. 🏆";
            } else {
                advice = "Вы в хорошем темпе. Продолжайте в том же духе, двигаясь от сложного к простому. ⚡";
            }
        }
        
        adviceEl.textContent = advice;
    };

    // --- Sync / Backup Modal ---
    const modal = document.getElementById('settings-modal');
    const textarea = document.getElementById('sync-data-textarea');
    const statusMsg = document.getElementById('sync-status-msg');

    document.getElementById('settings-btn').addEventListener('click', () => {
        textarea.value = '';
        statusMsg.textContent = '';
        statusMsg.style.color = '';
        modal.classList.remove('hidden');
    });

    document.getElementById('close-modal').addEventListener('click', () => {
        modal.classList.add('hidden');
    });

    document.getElementById('export-btn').addEventListener('click', () => {
        const dataStr = btoa(encodeURIComponent(JSON.stringify(state)));
        textarea.value = dataStr;
        textarea.select();
        document.execCommand('copy');
        statusMsg.textContent = 'Скопировано в буфер обмена!';
        statusMsg.style.color = 'var(--priority-low)';
    });

    document.getElementById('import-btn').addEventListener('click', () => {
        try {
            const decoded = decodeURIComponent(atob(textarea.value.trim()));
            const parsedState = JSON.parse(decoded);
            if (parsedState && parsedState.habits && parsedState.tasks) {
                state = parsedState;
                saveState();
                statusMsg.textContent = 'Данные успешно восстановлены!';
                statusMsg.style.color = 'var(--priority-low)';
                setTimeout(() => modal.classList.add('hidden'), 1500);
            } else {
                throw new Error("Invalid format");
            }
        } catch (e) {
            statusMsg.textContent = 'Ошибка импорта. Неверный код.';
            statusMsg.style.color = 'var(--priority-high)';
        }
    });

    // --- Initialization ---
    const updateUI = () => {
        renderHabits();
        renderTasks();
        renderChart();
        updateAIAdvice();
    };

    loadState();
    updateUI(); // First render
});
