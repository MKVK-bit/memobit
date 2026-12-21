
const micButton = document.getElementById("micButton");
const statusText = document.getElementById("status");
const transcriptText = document.getElementById("transcript");
const resultText = document.getElementById("result");
const reminderList = document.getElementById("reminderList");

const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition;
let listening = false;

let reminders = JSON.parse(
    localStorage.getItem("memobitReminders") || "[]"
);

function saveReminders() {
    localStorage.setItem(
        "memobitReminders",
        JSON.stringify(reminders)
    );
}

function showReminders() {
    reminderList.innerHTML = "";

    if (reminders.length === 0) {
        reminderList.innerHTML =
            '<p class="empty">No reminders saved yet.</p>';
        return;
    }

    reminders.forEach((reminder) => {
        const card = document.createElement("div");
        card.className = "reminder-card";

        const task = document.createElement("p");
        task.textContent = reminder.task;

        const time = document.createElement("p");
        time.className = "reminder-time";
        time.textContent = new Date(reminder.time).toLocaleString();

        const button = document.createElement("button");
        button.className = "delete-button";
        button.textContent = "Delete";

        button.addEventListener("click", () => {
            reminders = reminders.filter(
                item => item.id !== reminder.id
            );
            saveReminders();
            showReminders();
        });

        card.append(task, time, button);
        reminderList.appendChild(card);
    });
}

// Recognises simple English date and time expressions.
function extractReminder(text) {
    let remaining = text.toLowerCase().trim();
    const now = new Date();

    // The user must clearly express reminder intent.
    const intent = /\b(remind me|reminder|remind)\b/i.test(remaining);

    if (!intent) {
        return {
            error: "I could not find a reminder request. Try saying 'Remind me to...'"
        };
    }

    // Find the time, for example: 6 PM, 6:30 PM, or 18:30.
    const timeMatch = remaining.match(
        /\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i
    );

    if (!timeMatch) {
        return {
            error: "Please say a time, such as 'at 6 PM' or 'at 18:30'."
        };
    }

    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || 0);
    const meridiem = (timeMatch[3] || "").toLowerCase();

    if (minute > 59 || hour > 23 || hour < 0) {
        return { error: "That time does not look valid." };
    }

    if (meridiem) {
        if (hour < 1 || hour > 12) {
            return { error: "Please check the AM/PM time." };
        }

        if (meridiem === "pm" && hour !== 12) hour += 12;
        if (meridiem === "am" && hour === 12) hour = 0;
    } else if (hour > 12) {
        // 24-hour time is accepted, such as 18:30.
    } else {
        return {
            error: "Please include AM or PM. For example, say 'at 6 PM'."
        };
    }

    // Work out the reminder date.
    let reminderDate = new Date(now);
    let dateFound = false;

    const relativeMatch = remaining.match(
        /\bin\s+(\d+)\s+(minutes?|mins?|hours?|hrs?|days?)\b/
    );

    if (relativeMatch) {
        const amount = Number(relativeMatch[1]);
        const unit = relativeMatch[2];

        if (/^min/.test(unit)) {
            reminderDate = new Date(now.getTime() + amount * 60000);
        } else if (/^h/.test(unit)) {
            reminderDate = new Date(now.getTime() + amount * 3600000);
        } else {
            reminderDate.setDate(reminderDate.getDate() + amount);
        }

        dateFound = true;
    } else if (/\btomorrow\b/.test(remaining)) {
        reminderDate.setDate(reminderDate.getDate() + 1);
        dateFound = true;
    } else if (/\btoday\b/.test(remaining)) {
        dateFound = true;
    } else {
        const weekdays = [
            "sunday", "monday", "tuesday", "wednesday",
            "thursday", "friday", "saturday"
        ];

        const dayMatch = remaining.match(
            /\b(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/
        );

        if (dayMatch) {
            const targetDay = weekdays.indexOf(dayMatch[1]);
            let daysAhead =
                (targetDay - now.getDay() + 7) % 7;

            if (daysAhead === 0 || /\bnext\b/.test(remaining)) {
                daysAhead += 7;
            }

            reminderDate.setDate(reminderDate.getDate() + daysAhead);
            dateFound = true;
        }
    }

    // If no date was spoken, use today if the time is still ahead;
    // otherwise schedule it for tomorrow.
    reminderDate.setHours(hour, minute, 0, 0);

    if (!dateFound && reminderDate <= now) {
        reminderDate.setDate(reminderDate.getDate() + 1);
    }

    // For relative minutes/hours, the duration already gave us
    // the exact time. Do not overwrite it with the clock time.
    if (relativeMatch && !/\bat\s+\d/.test(remaining)) {
        // Keep the relative date and time as calculated.
    } else if (relativeMatch && !timeMatch) {
        // A relative duration does not need a separate clock time.
    }

    // Remove command words and date/time phrases to get the task.
    let task = remaining
        .replace(/\bremind me to\b/g, "")
        .replace(/\bremind me\b/g, "")
        .replace(/\breminder to\b/g, "")
        .replace(/\breminder\b/g, "")
        .replace(/\bremind\b/g, "")
        .replace(timeMatch[0], "")
        .replace(/\btomorrow\b|\btoday\b/g, "")
        .replace(/\b(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/g, "")
        .replace(relativeMatch ? relativeMatch[0] : "", "")
        .replace(/[.,!?]/g, " ")
        .replace(/\s+/g, " ")
        .trim();

    if (!task) {
        return { error: "I recognised the time, but not the reminder task." };
    }

    if (reminderDate <= now) {
        return { error: "That reminder time has already passed." };
    }

    return {
        task: task,
        time: reminderDate
    };
}

function addReminder(text) {
    const parsed = extractReminder(text);

    if (parsed.error) {
        resultText.textContent = parsed.error;
        return;
    }

    const reminder = {
        id: Date.now().toString(),
        task: parsed.task,
        time: parsed.time.toISOString(),
        notified: false
    };

    reminders.push(reminder);
    saveReminders();
    showReminders();

    resultText.textContent =
        "Reminder saved for " + parsed.time.toLocaleString();
}

function startRecognition() {
    if (!SpeechRecognition) {
        statusText.textContent =
            "Speech recognition is not supported in this browser. Try Chrome.";
        return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
        listening = true;
        micButton.textContent = "Listening...";
        statusText.textContent = "Speak your reminder now.";
    };

    recognition.onresult = (event) => {
        const spokenText = event.results[0][0].transcript;

        transcriptText.textContent = spokenText;
        addReminder(spokenText);
    };

    recognition.onerror = (event) => {
        statusText.textContent =
            "Microphone error: " + event.error;
    };

    recognition.onend = () => {
        listening = false;
        micButton.textContent = "Start Speaking";
        statusText.textContent = "Press the button to speak again.";
    };

    recognition.start();
}

micButton.addEventListener("click", () => {
    if (!listening) {
        resultText.textContent = "";
        startRecognition();
    }
});

// Ask permission for browser notifications.
if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
}

// Check saved reminders regularly.
function checkReminders() {
    const now = Date.now();
    let changed = false;

    reminders.forEach((reminder) => {
        if (!reminder.notified &&
            new Date(reminder.time).getTime() <= now) {

            if ("Notification" in window &&
                Notification.permission === "granted") {
                new Notification("MEMOBIT Reminder", {
                    body: reminder.task
                });
            } else {
                alert("MEMOBIT Reminder: " + reminder.task);
            }

            reminder.notified = true;
            changed = true;
        }
    });

    if (changed) {
        saveReminders();
    }
}

showReminders();
checkReminders();
setInterval(checkReminders, 1000);
