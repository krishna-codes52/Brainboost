// =================================
// BRAINBOOST - DAILY GK QUIZ
// =================================

const TOTAL_QUESTIONS = 35;

// Today's date
const now = new Date();
const today =
    now.getFullYear() + "-" +
    String(now.getMonth() + 1).padStart(2, "0") + "-" +
    String(now.getDate()).padStart(2, "0");

const STORAGE_KEY = "brainboost_" + today;

const main = document.querySelector("main");

let quizQuestions = [];
let quizData = null;

try {
    quizData = JSON.parse(localStorage.getItem(STORAGE_KEY));
} catch (error) {
    quizData = null;
}

// Safe text display
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

// Select today's questions
function getDailyQuestions() {
    const bank = window.questionBank;

    if (!Array.isArray(bank) || bank.length < TOTAL_QUESTIONS) {
        alert("Question bank must contain at least 35 questions.");
        return [];
    }

    let seed = Number(today.replaceAll("-", ""));
    let shuffled = [...bank];

    for (let i = shuffled.length - 1; i > 0; i--) {
        seed = (seed * 9301 + 49297) % 233280;

        const j = Math.floor((seed / 233280) * (i + 1));

        [shuffled[i], shuffled[j]] =
        [shuffled[j], shuffled[i]];
    }

    return shuffled.slice(0, TOTAL_QUESTIONS);
}

// Save progress
function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(quizData));
}

// Start quiz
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

// Show one question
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
                <div style="
                    background:#2563eb;
                    width:${((index + 1) / TOTAL_QUESTIONS) * 100}%;
                    height:8px;
                    border-radius:10px;">
                </div>
            </div>

            <h3 style="margin-top:25px;font-size:20px;">
                ${escapeHTML(q.en)}
            </h3>

            <p style="font-size:17px;">
                ${escapeHTML(q.hi)}
            </p>

            <div id="options"></div>

            <p id="selectionMessage"></p>

            <div style="
                display:flex;
                gap:10px;
                justify-content:center;
                margin-top:20px;">

                <button id="skipBtn" onclick="skipQuestion()">
                    Skip
                </button>

                <button id="nextBtn"
                    onclick="nextQuestion()"
                    disabled>
                    Next Question
                </button>

            </div>
        </div>
    `;

    const optionsDiv = document.getElementById("options");

    q.options.forEach((option, i) => {
        const button = document.createElement("button");

        button.type = "button";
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
            <span>
                ${escapeHTML((q.optionsHi || [])[i] || "")}
            </span>
        `;

        button.onclick = () => selectAnswer(i);

        optionsDiv.appendChild(button);
    });

    // Restore previously selected answer
    if (previousAnswer) {
        lockOptions(previousAnswer.selected);

        document.getElementById("nextBtn").disabled = false;
        document.getElementById("skipBtn").disabled = true;

        document.getElementById("selectionMessage").textContent =
            "Answer selected. Continue to the next question.";
    }
}

// Select answer
function selectAnswer(selected) {
    const index = quizData.index;

    if (quizData.answers[index]) return;

    const q = quizQuestions[index];

    quizData.answers[index] = {
        selected: selected,
        correct: selected === Number(q.answer),
        skipped: false
    };

    saveProgress();

    lockOptions(selected);

    document.getElementById("nextBtn").disabled = false;
    document.getElementById("skipBtn").disabled = true;

    document.getElementById("selectionMessage").textContent =
        "Answer selected. Continue to the next question.";
}

// Lock options without revealing correct answer
function lockOptions(selected) {
    const buttons = document.querySelectorAll("#options button");

    buttons.forEach((button, i) => {
        button.disabled = true;

        if (i === selected) {
            button.style.border = "3px solid #ffffff";
            button.style.opacity = "1";
        } else {
            button.style.opacity = "0.65";
        }
    });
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

// Next question
function nextQuestion() {
    if (!quizData.answers[quizData.index]) {
        alert("Please select an answer or skip this question.");
        return;
    }

    quizData.index++;

    if (quizData.index >= TOTAL_QUESTIONS) {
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

// Final result and answer review
function showResult() {
    quizQuestions = getDailyQuestions();

    if (quizQuestions.length === 0) return;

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
        const correctHindi = (q.optionsHi || [])[Number(q.answer)] || "";

        const yourAnswer = a.skipped
            ? "Skipped"
            : q.options[a.selected];

        review += `
            <div style="
                text-align:left;
                padding:12px;
                margin:12px 0;
                border:1px solid #ccc;
                border-radius:8px;">

                <strong>Q${i + 1}. ${escapeHTML(q.en)}</strong>

                <p>${escapeHTML(q.hi)}</p>

                <p>Your answer: ${escapeHTML(yourAnswer)}</p>

                <p>
                    Correct answer:
                    ${escapeHTML(correctAnswer)}
                    <br>
                    ${escapeHTML(correctHindi)}
                </p>

                <p>
                    ${a.correct ? "Correct" : a.skipped ? "Skipped" : "Wrong"}
                </p>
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
