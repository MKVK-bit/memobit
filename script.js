
const recordBtn = document.getElementById("recordBtn");
const buttonText = document.getElementById("buttonText");
const micIcon = document.getElementById("micIcon");
const statusText = document.getElementById("status");
const liveTranscript = document.getElementById("liveTranscript");
const memoriesDiv = document.getElementById("memories");
const memoryCount = document.getElementById("memoryCount");

// Load saved memories
let memories = JSON.parse(
    localStorage.getItem("memobitMemories") || "[]"
);

let recognition;
let isRecording = false;
let currentMessage = "";

// Browser speech recognition
const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition) {

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = function() {
        isRecording = true;
        currentMessage = "";

        buttonText.textContent = "Stop Speaking";
        micIcon.textContent = "🔴";

        statusText.textContent = "Listening... Speak now!";
        liveTranscript.textContent = "";
    };

    recognition.onresult = function(event) {
        let finalText = "";
        let temporaryText = "";

        for (let i = 0; i < event.results.length; i++) {
            if (event.results[i].isFinal) {
                finalText += event.results[i][0].transcript + " ";
            } else {
                temporaryText += event.results[i][0].transcript;
            }
        }

        currentMessage = finalText.trim();

        liveTranscript.textContent =
            finalText + temporaryText;
    };

    recognition.onend = function() {
        isRecording = false;

        buttonText.textContent = "Start Speaking";
        micIcon.textContent = "🎙️";

        // Automatically save the completed message
        if (currentMessage.trim()) {

            const memory = {
                text: currentMessage.trim(),
                date: new Date().toLocaleString()
            };

            memories.unshift(memory);

            localStorage.setItem(
                "memobitMemories",
                JSON.stringify(memories)
            );

            statusText.textContent =
                "Memory saved automatically! 🎉";

            liveTranscript.textContent =
                "Your message has been saved.";

            displayMemories();

        } else {
            statusText.textContent =
                "No speech detected. Try again.";
        }
    };

    recognition.onerror = function(event) {
        isRecording = false;

        buttonText.textContent = "Start Speaking";
        micIcon.textContent = "🎙️";

        statusText.textContent =
            "Recording error: " + event.error;
    };

    // Main button
    recordBtn.addEventListener("click", function() {

        if (isRecording) {
            recognition.stop();
            statusText.textContent = "Processing your message...";
        } else {
            currentMessage = "";

            try {
                recognition.start();
            } catch (error) {
                statusText.textContent =
                    "Please wait and try again.";
            }
        }
    });

} else {
    recordBtn.disabled = true;

    statusText.textContent =
        "Please use a browser that supports speech recognition.";
}

// Display saved memories
function displayMemories() {

    memoriesDiv.innerHTML = "";

    memoryCount.textContent =
        memories.length + (
            memories.length === 1 ? " memory" : " memories"
        );

    if (memories.length === 0) {
        memoriesDiv.innerHTML = `
            <div class="empty">
                <span>💭</span>
                <p>Your saved memories will appear here.</p>
            </div>
        `;
        return;
    }

    memories.forEach(function(memory, index) {

        const card = document.createElement("div");
        card.className = "memory-card";

        const date = document.createElement("div");
        date.className = "memory-date";
        date.textContent = memory.date;

        const message = document.createElement("p");
        message.textContent = memory.text;

        const deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-btn";
        deleteBtn.textContent = "Delete Memory";

        deleteBtn.onclick = function() {

            memories.splice(index, 1);

            localStorage.setItem(
                "memobitMemories",
                JSON.stringify(memories)
            );

            displayMemories();
        };

        card.append(date, message, deleteBtn);

        memoriesDiv.appendChild(card);
    });
}

// Load memories when website opens
displayMemories();
