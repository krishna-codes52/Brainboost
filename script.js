// BRAINBOOST - DAILY GK QUIZ

const TOTAL_QUESTIONS = 35;

const today = new Date().toLocaleDateString("en-CA");
const STORAGE_KEY = "brainboost_" + today;

let quizQuestions = [];
let quizData = JSON.parse(localStorage.getItem(STORAGE_KEY));

const main = document.querySelector("main");

// Get questions from questions.js
function getDailyQuestions() {
    const bank = window.questionBank;

    if (!bank || bank.length < TOTAL_QUESTIONS) {
        alert("Question bank not found or contains fewer than 35 questions!");
        return [];
    }

    let seed = Number(today.replaceAll("-", ""));
    let shuffled = [...bank];

    for (let i = shuffled.length - 1; i > 0; i--) {
        seed = (seed * 9301 + 49297) % 233280;
        const j = Math.floor((seed / 233280) * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, TOTAL_QUESTIONS);
}

// Save quiz progress
function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quizData));
}

// Start quiz or resume previous attempt
function startQuiz() {
    quizQuestions = getDailyQuestions();

    if (quizQuestions.length === 0) return;

    if (quizData && quizData.completed) {
        showResult();
        return;
    }

    if (!quizData) {
        quizData = {
            index: 0,
            answers: [],
            completed: false
        };

        saveProgress();
    }

    showQuestion();
}

// Display current question
function showQuestion() {
    const index = quizData.index;
    const q = quizQuestions[index];

    if (!q) {
        finishQuiz();
        return;
    }

    const previousAnswer = quizData.answers[index];

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Daily GK Challenge</h2>

            <p>Question ${index + 1} of ${TOTAL_QUESTIONS}</p>

            <div style="background:#ddd;height:8px;border-radius:10px;">
                <div style="background:#2563eb;width:${((index + 1) / TOTAL_QUESTIONS) * 100}%;height:8px;border-radius:10px;"></div>
            </div>

            <h3 style="margin-top:25px;">${escapeHTML(q.en)}</h3>
            <p>${escapeHTML(q.hi)}</p>

            <div id="options"></div>

            <p id="feedback"></p>

            <div style="display:flex;gap:10px;justify-content:center;margin-top:20px;">
                <button id="skipBtn" onclick="skipQuestion()">Skip</button>
                <button id="nextBtn" onclick="nextQuestion()" disabled>Next Question</button>
            </div>
        </div>
    `;

    const optionsDiv = document.getElementById("options");

    q.options.forEach((option, i) => {
        const button = document.createElement("button");

        button.style.display = "block";
        button.style.width = "100%";
        button.style.margin = "10px 0";
        button.style.padding = "12px";
        button.style.textAlign = "left";
        button.style.whiteSpace = "normal";

        button.innerHTML = `
            <strong>${String.fromCharCode(65 + i)}.</strong>
            ${escapeHTML(option)}
            <br>
            <span>${escapeHTML(q.optionsHi[i] || "")}</span>
        `;

        button.onclick = () => selectAnswer(i);
        optionsDiv.appendChild(button);
    });

    if (previousAnswer) {
        lockOptions(previousAnswer.selected);

        document.getElementById("nextBtn").disabled = false;
        document.getElementById("skipBtn").disabled = true;

        showFeedback(previousAnswer);
    }
}

// Protect text displayed on the page
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Select an answer
function selectAnswer(selected) {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    const q = quizQuestions[index];

    // Answer is a zero-based option index
    const correct = selected === Number(q.answer);

    const record = {
        selected: selected,
        correct: correct,
        skipped: false
    };

    quizData.answers[index] = record;
    saveProgress();

    lockOptions(selected);
    showFeedback(record);

    document.getElementById("nextBtn").disabled = false;
    document.getElementById("skipBtn").disabled = true;
}

// Lock options after selection
function lockOptions(selected) {
    const buttons = document.querySelectorAll("#options button");

    buttons.forEach((button, i) => {
        button.disabled = true;

        if (i === selected) {
            button.style.border = "2px solid #2563eb";
        }
    });
}

// Show answer feedback
function showFeedback(record) {
    const feedback = document.getElementById("feedback");

    if (record.skipped) {
        feedback.textContent = "Question skipped. 0 points.";
    } else if (record.correct) {
        feedback.textContent = "Correct! +1 point";
    } else {
        feedback.textContent = "Incorrect! -1 point";
    }
}

// Skip question
function skipQuestion() {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    quizData.answers[index] = {
        selected: null,
        correct: false,
        skipped: true
    };

    saveProgress();
    nextQuestion();
}

// Move to next question
function nextQuestion() {
    if (!quizData.answers[quizData.index]) {
        alert("Please select an answer or skip this question.");
        return;
    }

    quizData.index++;

    if (quizData.index >= quizQuestions.length) {
        finishQuiz();
    } else {
        saveProgress();
        showQuestion();
    }
}

// Finish quiz
function finishQuiz() {
    quizData.completed = true;
    saveProgress();
    showResult();
}

// Show final result and answer review
function showResult() {
    const answers = quizData.answers;

    const correct = answers.filter(a => a && a.correct).length;
    const skipped = answers.filter(a => a && a.skipped).length;
    const wrong = answers.filter(a => a && !a.correct && !a.skipped).length;

    const score = correct - wrong;

    let review = "";

    quizQuestions.forEach((q, i) => {
        const a = answers[i];

        if (!a) return;

        const correctAnswer = q.options[Number(q.answer)];

        review += `
            <div style="text-align:left;padding:12px;margin:12px 0;border:1px solid #ccc;border-radius:8px;">
                <strong>Q${i + 1}. ${escapeHTML(q.en)}</strong>
                <p>${escapeHTML(q.hi)}</p>

                <p>Your answer:
                    ${a.skipped ? "Skipped" : escapeHTML(q.options[a.selected])}
                </p>

                <p>Correct answer: ${escapeHTML(correctAnswer)}</p>

                <p>${a.correct ? "Correct" : a.skipped ? "Skipped" : "Wrong"}</p>
            </div>
        `;
    });

    main.innerHTML = `
        <div class="quiz-card">
            <h2>Quiz Completed!</h2>

            <h1>${score} / ${TOTAL_QUESTIONS}</h1>

            <p>Correct Answers: ${correct}</p>
            <p>Wrong Answers: ${wrong}</p>
            <p>Skipped Questions: ${skipped}</p>

            <h3>Answer Review</h3>

            ${review}

            <p>Come back tomorrow for your next Daily Challenge!</p>
        </div>
    `;
}
